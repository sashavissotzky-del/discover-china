// Discover China server: Google sign-in, sessions and the per-user trip state in D1.
// Everything that is not /api/* is the static site, served from ./dist (wrangler.jsonc: run_worker_first).
//
// Settings (Cloudflare dashboard → the Worker → Settings → Variables and Secrets):
//   GOOGLE_CLIENT_ID      plain variable, from Google Cloud → Credentials → OAuth client
//   GOOGLE_CLIENT_SECRET  secret, from the same place (never in the code or in chat)
//   RESEND_API_KEY        secret, from resend.com → API Keys (sends the contact-form emails)
//   CONTACT_TO            secret, the address the contact-form messages go to (Alex's email; kept out of the public code)
// Local testing only (.dev.vars, never in production): DEV_LOGIN=1 enables /api/dev-login.

export interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB: D1Database;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DEV_LOGIN?: string;
  RESEND_API_KEY?: string;
  CONTACT_TO?: string;
}

// The browser keys that follow the user between devices (see src/scripts/sync.ts)
const SYNC_KEYS = new Set(['dc-trip', 'dc-len', 'dc-book', 'dc-cost', 'dc-prep', 'dc-bk-order', 'dc-ext', 'dc-hol-home', 'dc-mine']);
const MAX_VALUE = 100_000; // characters per key
const SESSION_DAYS = 180;
const COOKIE = 'dc_sid';
const OAUTH_COOKIE = 'dc_oauth';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT, name TEXT, picture TEXT, created INTEGER, last_login INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER, expires INTEGER)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS state (user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT, t INTEGER NOT NULL, PRIMARY KEY (user_id, key))`,
  // Contact form: every message is kept here too, so nothing is lost if the email fails
  `CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER, name TEXT, email TEXT, question TEXT, dates TEXT, cities TEXT, lang TEXT, page TEXT, user_id TEXT, ip_hash TEXT, emailed INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS messages_ip ON messages(ip_hash, created)`,
];
let schemaReady = false;
async function ensureSchema(db: D1Database) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  schemaReady = true;
}

// ---------- small helpers ----------
const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

function cookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setCookie(name: string, value: string, maxAge: number, secure: boolean) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Only same-site paths are allowed as a return address after sign-in
function safeReturn(p: string | null) {
  return p && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') ? p : '/';
}

// Changing requests must come from this site (protects against cross-site forms)
function sameOrigin(req: Request, url: URL) {
  const o = req.headers.get('origin');
  return req.headers.get('x-dc') === '1' && (!o || o === url.origin);
}

async function currentUser(req: Request, env: Env) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?`,
  ).bind(await sha256(token), Date.now()).first<{ id: string; email: string; name: string; picture: string }>();
  return row || null;
}

async function startSession(env: Env, userId: string, secure: boolean) {
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, created, expires) VALUES (?, ?, ?, ?)`)
    .bind(await sha256(token), userId, now, now + SESSION_DAYS * 86400_000).run();
  return setCookie(COOKIE, token, SESSION_DAYS * 86400, secure);
}

async function upsertUser(env: Env, u: { id: string; email: string; name: string; picture: string }) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, picture, created, last_login) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, last_login = excluded.last_login`,
  ).bind(u.id, u.email, u.name, u.picture, now, now).run();
}

// ---------- Google sign-in ----------
function googleStart(req: Request, url: URL, env: Env) {
  if (!env.GOOGLE_CLIENT_ID) return json({ error: 'sign-in is not set up yet' }, 503);
  const state = randomToken(16);
  const ret = safeReturn(url.searchParams.get('return'));
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return new Response(null, {
    status: 302,
    headers: {
      location: `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
      'set-cookie': setCookie(OAUTH_COOKIE, `${state}|${ret}`, 600, url.protocol === 'https:'),
    },
  });
}

function decodeJwtPayload(jwt: string) {
  const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}

async function googleCallback(req: Request, url: URL, env: Env) {
  const secure = url.protocol === 'https:';
  const [state, ret] = (cookies(req)[OAUTH_COOKIE] || '').split('|');
  const back = (q: string) => new Response(null, { status: 302, headers: { location: `${safeReturn(ret)}${q}`, 'set-cookie': setCookie(OAUTH_COOKIE, '', 0, secure) } });
  // The reason after "#signin-failed-" says which check failed (also logged), so a failure can be diagnosed
  const fail = (why: string) => { console.log('sign-in failed:', why); return back(`#signin-failed-${why}`); };
  if (!state || state !== url.searchParams.get('state')) return fail('state');
  const code = url.searchParams.get('code');
  if (!code) return fail('nocode');
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail('nosecret');

  // The ID token comes straight from Google over TLS in exchange for our secret, so its contents can be trusted
  // (OpenID Connect Core 3.1.3.7); we still check who it is for, who issued it and that it has not expired.
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/api/auth/callback`, grant_type: 'authorization_code' }),
  });
  if (!r.ok) {
    const e = ((await r.json().catch(() => ({}))) as { error?: string }).error || '';
    return fail(`token-${r.status}-${e}`.replace(/[^a-z0-9_-]/gi, ''));
  }
  const tok = (await r.json()) as { id_token?: string };
  if (!tok.id_token) return fail('noidtoken');
  const c = decodeJwtPayload(tok.id_token);
  const okIss = c.iss === 'https://accounts.google.com' || c.iss === 'accounts.google.com';
  if (!okIss || c.aud !== env.GOOGLE_CLIENT_ID || !c.sub || c.exp * 1000 < Date.now()) return fail('claims');

  await ensureSchema(env.DB);
  await upsertUser(env, { id: `g:${c.sub}`, email: c.email || '', name: c.name || c.email || '', picture: c.picture || '' });
  const sid = await startSession(env, `g:${c.sub}`, secure);
  const h = new Headers({ location: `${safeReturn(ret)}#signed-in` });
  h.append('set-cookie', sid);
  h.append('set-cookie', setCookie(OAUTH_COOKIE, '', 0, secure));
  return new Response(null, { status: 302, headers: h });
}

// ---------- contact form ----------
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const CITY_IDS = new Set(['bj', 'sh', 'gz', 'gl', 'ys', 'zjj', 'ckg']);

async function contact(req: Request, url: URL, env: Env): Promise<Response> {
  if (!sameOrigin(req, url)) return json({ error: 'forbidden' }, 403);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  // Spam traps: a hidden field people never fill in, and a form sent less than 3 seconds after the page opened
  if (clip(b.website, 200) || !(Number(b.t) > 0 && Date.now() - Number(b.t) > 3000)) return json({ ok: true });
  const name = clip(b.name, 80), email = clip(b.email, 120), question = clip(b.question, 3000);
  const dates = clip(b.dates, 80), lang = b.lang === 'en' ? 'en' : 'he', page = clip(b.page, 200);
  const cities = (Array.isArray(b.cities) ? b.cities : []).filter((c): c is string => typeof c === 'string' && CITY_IDS.has(c)).join(',');
  if (!name || !EMAIL_RE.test(email) || question.length < 5) return json({ error: 'invalid' }, 400);

  const ip = req.headers.get('cf-connecting-ip') || '';
  const ipHash = ip ? (await sha256('contact:' + ip)).slice(0, 32) : '';
  const now = Date.now();
  if (ipHash) {
    const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM messages WHERE ip_hash = ? AND created > ?`).bind(ipHash, now - 3600_000).first<{ n: number }>();
    if ((r?.n ?? 0) >= 5) return json({ error: 'too many' }, 429);
  }
  const user = await currentUser(req, env);
  const ins = await env.DB.prepare(
    `INSERT INTO messages (created, name, email, question, dates, cities, lang, page, user_id, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(now, name, email, question, dates, cities, lang, page, user?.id ?? null, ipHash).run();

  let emailed = false;
  if (env.RESEND_API_KEY && env.CONTACT_TO) {
    const CN: Record<string, string> = { bj: 'בייג׳ינג Beijing', sh: 'שנגחאי Shanghai', gz: 'גואנגג׳ואו Guangzhou', gl: 'גווילין Guilin', ys: 'יאנגשואו Yangshuo', zjj: 'ג׳אנגג׳יאג׳יה Zhangjiajie', ckg: 'צ׳ונגצ׳ינג Chongqing' };
    const cityNames = cities ? cities.split(',').map((c) => CN[c] || c).join(', ') : '';
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const rows: [string, string][] = [['שם', name], ['אימייל', email], ...(dates ? [['תאריכים', dates]] as [string, string][] : []),
      ...(cityNames ? [['ערים', cityNames]] as [string, string][] : []), ['שפה', lang === 'he' ? 'עברית' : 'English'],
      ...(page ? [['נשלח מהעמוד', `${url.origin}${page}`]] as [string, string][] : [])];
    const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${question}\n\n—\nאפשר פשוט להשיב למייל הזה, והתשובה תגיע ישירות לשולח.`;
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1F2A24">
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:2px 0 2px 12px;color:#5b6b62;white-space:nowrap"><b>${k}</b></td><td style="padding:2px 0"><bdi>${esc(v)}</bdi></td></tr>`).join('')}</table>
<div style="margin:16px 0;padding:12px 14px;background:#EEF2EF;border-radius:10px;white-space:pre-wrap">${esc(question)}</div>
<div style="color:#5b6b62;font-size:13px">אפשר פשוט להשיב למייל הזה, והתשובה תגיע ישירות לשולח.</div></div>`;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: 'Discover China <onboarding@resend.dev>', to: [env.CONTACT_TO], reply_to: email,
          subject: `\u2067שאלה חדשה באתר מ־\u2068${name}\u2069\u2069 · Discover China`, text, html,
        }),
      });
      emailed = r.ok;
      if (!r.ok) console.error('resend', r.status, await r.text());
    } catch (e) { console.error('resend', e); }
    if (emailed) await env.DB.prepare(`UPDATE messages SET emailed = 1 WHERE id = ?`).bind(ins.meta.last_row_id).run();
  }
  return json({ ok: true });
}

// ---------- API ----------
async function api(req: Request, url: URL, env: Env): Promise<Response> {
  const path = url.pathname;
  const secure = url.protocol === 'https:';

  if (path === '/api/auth/google' && req.method === 'GET') return googleStart(req, url, env);
  if (path === '/api/auth/callback' && req.method === 'GET') return googleCallback(req, url, env);

  await ensureSchema(env.DB);

  // Local testing only: sign in as a made-up user without Google
  if (path === '/api/dev-login' && env.DEV_LOGIN === '1') {
    const id = `dev:${url.searchParams.get('u') || 'tester'}`;
    await upsertUser(env, { id, email: `${id.slice(4)}@example.test`, name: `Test ${id.slice(4)}`, picture: '' });
    const h = new Headers({ location: `${safeReturn(url.searchParams.get('return'))}#signed-in` });
    h.append('set-cookie', await startSession(env, id, secure));
    return new Response(null, { status: 302, headers: h });
  }

  if (path === '/api/me' && req.method === 'GET') {
    const u = await currentUser(req, env);
    return json({ user: u ? { name: u.name, email: u.email, picture: u.picture } : null, signInReady: !!env.GOOGLE_CLIENT_ID });
  }

  if (path === '/api/contact' && req.method === 'POST') return contact(req, url, env);

  if (path === '/api/logout' && req.method === 'POST') {
    if (!sameOrigin(req, url)) return json({ error: 'forbidden' }, 403);
    const token = cookies(req)[COOKIE];
    if (token) await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': setCookie(COOKIE, '', 0, secure) });
  }

  const user = await currentUser(req, env);
  if (!user) return json({ error: 'signed out' }, 401);

  if (path === '/api/state' && req.method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT key, value, t FROM state WHERE user_id = ?`).bind(user.id).all<{ key: string; value: string; t: number }>();
    return json({ data: Object.fromEntries(results.map((r) => [r.key, { v: r.value, t: r.t }])) });
  }

  if (path === '/api/state' && req.method === 'PUT') {
    if (!sameOrigin(req, url)) return json({ error: 'forbidden' }, 403);
    let body: { data?: Record<string, { v: string | null; t: number }> };
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    const entries = Object.entries(body.data || {}).filter(([k, e]) =>
      SYNC_KEYS.has(k) && e && Number.isFinite(e.t) && e.t > 0 && e.t <= Date.now() + 86400_000 && (e.v === null || (typeof e.v === 'string' && e.v.length <= MAX_VALUE)));
    if (!entries.length) return json({ ok: true, saved: 0 });
    // Newer wins: an older write from a slow device never overwrites a newer one
    await env.DB.batch(entries.map(([k, e]) => env.DB.prepare(
      `INSERT INTO state (user_id, key, value, t) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, t = excluded.t WHERE excluded.t > state.t`,
    ).bind(user.id, k, e.v, Math.floor(e.t))));
    return json({ ok: true, saved: entries.length });
  }

  if (path === '/api/account' && req.method === 'DELETE') {
    if (!sameOrigin(req, url)) return json({ error: 'forbidden' }, 403);
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM state WHERE user_id = ?`).bind(user.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
      env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(user.id),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': setCookie(COOKIE, '', 0, secure) });
  }

  return json({ error: 'not found' }, 404);
}

const OLD_HOST = 'discover-china.sashavissotzky.workers.dev';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // The old public address forwards to the domain, so visits and Google see one site.
    // Only this exact host: Cloudflare preview links (<version>-discover-china…workers.dev) still work.
    if (url.hostname === OLD_HOST) {
      return Response.redirect(`https://discoverchinatravel.com${url.pathname}${url.search}`, 301);
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, url, env); }
      catch (e) { console.error(e); return json({ error: 'server error' }, 500); }
    }
    return env.ASSETS.fetch(req);
  },
};
