// Monthly watchdog for the practical info (src/data/practical.json): hours, prices, booking.
// For each item it fetches the source page and fingerprints only the lines about prices and hours,
// so it notices when those change without being fooled by ads or dates elsewhere on the page.
// It also flags broken pages and checks older than STALE_DAYS (or with no date).
// State (last fingerprints) lives in watch-state.json on the "bot-state" branch, not in main.
// Run: node tools/practical/watch.mjs <state.json> [report.md]   → writes the report, updates the state file.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const STATE = process.argv[2] || 'watch-state.json';
const REPORT = process.argv[3] || 'report.md';
const STALE_DAYS = 90;
const practical = JSON.parse(readFileSync(new URL('../../src/data/practical.json', import.meta.url), 'utf8'));
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const he = (v) => (v && typeof v === 'object' ? v.he : v) || '';
const today = new Date();

// Latest d.m.yyyy date mentioned in the "checked" text
function lastDate(s) {
  const ds = [...s.matchAll(/(\d{1,2})\.(\d{1,2})\.(20\d\d)/g)].map(([, d, m, y]) => new Date(+y, +m - 1, +d));
  return ds.length ? new Date(Math.max(...ds)) : null;
}

// Keep only sentences that talk about prices, hours or booking (English and Chinese pages)
const KEY = /(¥|￥|CNY|RMB|yuan|元|\b\d{1,2}[:：]\d{2}\b|open|close|ticket|admission|price|fee|book|reserv|开放|闭馆|门票|票价|预约)/i;
function fingerprint(html) {
  const text = html
    .replace(/<(script|style|noscript|svg|header|footer|nav)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, '\n').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&');
  const lines = text.split(/\n|(?<=[.!?。])\s+/).map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 8 && l.length < 400 && KEY.test(l))
    .filter((l) => !/cookie|copyright|©|subscribe|newsletter/i.test(l));
  const uniq = [...new Set(lines)];
  return { hash: createHash('sha256').update(uniq.join('\n')).digest('hex').slice(0, 16), lines: uniq.slice(0, 80) };
}

const rows = { changed: [], broken: [], blocked: [], stale: [], ok: [], manual: [] };
for (const [name, v] of Object.entries(practical)) {
  const src = he(v.source), checked = he(v.checked);
  const d = lastDate(checked);
  const age = d ? Math.round((today - d) / 864e5) : null;
  if (age === null || age > STALE_DAYS) rows.stale.push(`**${name}**: ${age === null ? 'אין תאריך בדיקה' : `נבדק לפני ${age} ימים`} (${checked || '—'})`);
  if (!/^https?:/.test(src) || /amap\.com/.test(src)) { rows.manual.push(`**${name}**: ${/amap/.test(src) ? 'Amap (בודקים באפליקציה)' : 'אין קישור למקור'}`); continue; }
  let res;
  try {
    const r = await fetch(src, { redirect: 'follow', signal: AbortSignal.timeout(25000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; DiscoverChinaWatch/1.0; +https://github.com/sashavissotzky-del/discover-china)', 'accept-language': 'en,zh;q=0.8' } });
    res = r.ok ? { ok: true, ...fingerprint(await r.text()) } : { ok: false, why: `HTTP ${r.status}` };
  } catch (e) { res = { ok: false, why: e.name === 'TimeoutError' ? 'timeout' : String(e.cause?.code || e.message).slice(0, 60) }; }
  const prev = state[name];
  // 401/403/429: the site refuses robots (the page itself is probably fine) → check by hand
  if (!res.ok && /HTTP (401|403|429)/.test(res.why)) { rows.blocked.push(`**${name}**: האתר חוסם רובוטים (${res.why}) · ${src}`); continue; }
  if (!res.ok) { rows.broken.push(`**${name}**: ${res.why} · ${src}`); continue; }
  if (prev?.hash && prev.hash !== res.hash) {
    const added = res.lines.filter((l) => !prev.lines?.includes(l)).slice(0, 4);
    rows.changed.push(`**${name}**: ${src}` + added.map((l) => `\n  - חדש בעמוד: "${l.slice(0, 160)}"`).join(''));
  } else rows.ok.push(name);
  state[name] = { hash: res.hash, lines: res.lines, seen: today.toISOString().slice(0, 10) };
}

writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
const sec = (title, list) => (list.length ? `### ${title} (${list.length})\n${list.map((l) => `- ${l}`).join('\n')}\n\n` : '');
const report = `## בדיקת מידע מעשי · ${today.toISOString().slice(0, 10)}\n\n` +
  sec('עמוד המקור השתנה באזור המחירים או השעות: לבדוק', rows.changed) +
  sec('עמוד המקור לא נפתח: לבדוק או להחליף מקור', rows.broken) +
  sec('האתר לא מאפשר בדיקה אוטומטית: לבדוק ידנית מדי פעם', rows.blocked) +
  sec(`הבדיקה ישנה (יותר מ-${STALE_DAYS} ימים) או בלי תאריך`, rows.stale) +
  sec('בדיקה ידנית בלבד', rows.manual) +
  `תקין: ${rows.ok.length} מקורות בלי שינוי.\n`;
writeFileSync(REPORT, report);
console.log(report);
const needs = rows.changed.length + rows.broken.length + rows.stale.length;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `needs=${needs}\n`);
