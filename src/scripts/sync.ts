// Keeps the visitor's trip (everything saved in this browser under "dc-*") in their account, so it follows
// them between devices. Without an account nothing changes: the site keeps working from the browser alone.
//
// How it works:
// - Every write to a synced key is timestamped (dc-sync-meta) and sent to the server shortly after.
// - On page load (and when the tab comes back into view) the account copy is fetched; for each key the newer
//   copy wins. If the account had newer data, the page reloads once to show it.
// - Offline writes wait in dc-sync-pending and are sent on the next chance.

export const SYNC_KEYS = ['dc-trip', 'dc-len', 'dc-book', 'dc-cost', 'dc-prep', 'dc-bk-order', 'dc-ext', 'dc-hol-home', 'dc-mine'] as const;
type Entry = { v: string | null; t: number };
export type User = { name: string; email: string; picture: string };
export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline';

const META = 'dc-sync-meta';
const PENDING = 'dc-sync-pending';
const OWNER = 'dc-sync-user'; // which account this browser last synced with
const isSynced = (k: string) => (SYNC_KEYS as readonly string[]).includes(k);

const ls = window.localStorage;
const rawSet = ls.setItem.bind(ls);
const rawRemove = ls.removeItem.bind(ls);
const readJSON = <T>(k: string, d: T): T => { try { return JSON.parse(ls.getItem(k) || '') ?? d; } catch { return d; } };

let user: User | null = null;
let status: SyncStatus = 'off';
let pushTimer: number | undefined;
let lastPull = 0;
const listeners = new Set<(s: SyncStatus, u: User | null) => void>();
const emit = () => listeners.forEach((f) => f(status, user));
export const onSync = (f: (s: SyncStatus, u: User | null) => void) => { listeners.add(f); f(status, user); };
const setStatus = (s: SyncStatus) => { status = s; emit(); };

function stamp(k: string, v: string | null) {
  const t = Date.now();
  const meta = readJSON<Record<string, number>>(META, {}); meta[k] = t; rawSet(META, JSON.stringify(meta));
  const pend = readJSON<Record<string, Entry>>(PENDING, {}); pend[k] = { v, t }; rawSet(PENDING, JSON.stringify(pend));
  if (user) { clearTimeout(pushTimer); pushTimer = window.setTimeout(push, 800); }
}

// Watch writes made anywhere on the site (trip, bookings, cost, prep…) without changing that code
ls.setItem = (k: string, v: string) => { const before = ls.getItem(k); rawSet(k, v); if (isSynced(k) && before !== v) stamp(k, v); };
ls.removeItem = (k: string) => { const had = ls.getItem(k) !== null; rawRemove(k); if (isSynced(k) && had) stamp(k, null); };

const send = (method: string, path: string, body?: unknown) =>
  fetch(path, { method, credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-dc': '1' }, body: body ? JSON.stringify(body) : undefined });

async function push() {
  const pend = readJSON<Record<string, Entry>>(PENDING, {});
  if (!user || !Object.keys(pend).length) return;
  setStatus('syncing');
  try {
    const r = await send('PUT', '/api/state', { data: pend });
    if (r.status === 401) { user = null; setStatus('off'); return; }
    if (!r.ok) throw new Error(String(r.status));
    // Clear only what was sent; anything written meanwhile stays pending
    const now = readJSON<Record<string, Entry>>(PENDING, {});
    for (const [k, e] of Object.entries(pend)) if (now[k] && now[k].t === e.t) delete now[k];
    rawSet(PENDING, JSON.stringify(now));
    setStatus('synced');
  } catch { setStatus('offline'); }
}

async function pull() {
  if (!user) return;
  lastPull = Date.now();
  setStatus('syncing');
  let server: Record<string, Entry>;
  try {
    const r = await fetch('/api/state', { credentials: 'same-origin' });
    if (r.status === 401) { user = null; setStatus('off'); return; }
    if (!r.ok) throw new Error(String(r.status));
    server = ((await r.json()) as { data: Record<string, Entry> }).data || {};
  } catch { setStatus('offline'); return; }

  const meta = readJSON<Record<string, number>>(META, {});
  const pend = readJSON<Record<string, Entry>>(PENDING, {});
  // First sync of this browser with this account: what the account already has wins,
  // even if this browser changed it more recently (e.g. browsing before signing in).
  const firstTime = ls.getItem(OWNER) !== user.email;
  let changed = false;
  for (const k of SYNC_KEYS) {
    const s = server[k];
    const lt = meta[k] || 0;
    const lv = ls.getItem(k);
    if (s && (s.t > lt || firstTime)) {
      // The account copy is newer: take it
      if (s.v !== lv) { if (s.v === null) rawRemove(k); else rawSet(k, s.v); changed = true; }
      meta[k] = s.t; delete pend[k];
    } else if (!pend[k] && lv !== null && (!s || lt > s.t)) {
      // This browser has data the account does not (e.g. the first sign-in): send it
      pend[k] = { v: lv, t: lt || Date.now() }; meta[k] = pend[k].t;
    }
  }
  rawSet(META, JSON.stringify(meta)); rawSet(PENDING, JSON.stringify(pend)); rawSet(OWNER, user.email);
  await push();
  if (status === 'syncing') setStatus('synced');
  // Show the newer data: reload once (guarded so it can never loop)
  if (changed && sessionStorage.getItem('dc-sync-reloaded') !== '1') {
    sessionStorage.setItem('dc-sync-reloaded', '1');
    location.reload();
    return;
  }
  sessionStorage.removeItem('dc-sync-reloaded');
}

/** Ask the server who is signed in. Returns null when the server part is not available (e.g. local preview). */
export async function start(): Promise<{ user: User | null; ready: boolean } | null> {
  let me: { user: User | null; signInReady: boolean };
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null;
    me = await r.json();
  } catch { return null; }
  user = me.user;
  if (user) {
    await pull();
    addEventListener('online', () => push());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastPull > 30_000) pull(); });
  }
  emit();
  return { user, ready: me.signInReady };
}

export const signInUrl = () => `/api/auth/google?return=${encodeURIComponent(location.pathname + location.search)}`;

export async function signOut() {
  await push();
  await send('POST', '/api/logout');
  user = null; setStatus('off');
}

export async function deleteAccount() {
  const r = await send('DELETE', '/api/account');
  if (r.ok) { user = null; rawRemove(META); rawRemove(PENDING); rawRemove(OWNER); setStatus('off'); }
  return r.ok;
}
