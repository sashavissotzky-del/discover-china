// Daily "live updates" robot: reads official pages (tools/live/sources.json) and looks for NEW notices
// about closures, changed hours or suspended service (Chinese and English). It never publishes anything:
// it lists new notices in a GitHub issue; Claude reads them, and Alex approves what goes on the site
// (src/data/alerts.json).
// State (links already seen per source) is kept in live-state.json on the "bot-live" branch.
// Run: node tools/live/watch.mjs <state.json> [report.md]     PROBE=1 also logs every source's status and matches.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';

const STATE = process.argv[2] || 'live-state.json';
const REPORT = process.argv[3] || 'live-report.md';
const PROBE = !!process.env.PROBE;
const { sources } = JSON.parse(readFileSync(new URL('./sources.json', import.meta.url), 'utf8'));
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);
// Holidays: the next year whose official schedule we don't have yet (the State Council publishes it each Nov/Dec)
const CAL = JSON.parse(readFileSync(new URL('../../src/data/calendar-holidays.json', import.meta.url), 'utf8'));
const NEXT_YEAR = Math.max(...CAL._about.cnYears) + 1;
for (const s of sources) if (s.holidays) { s.news = `${NEXT_YEAR}年部分节假日安排`; s.must = `${NEXT_YEAR}年.*节假日`; }

// Notice words: closing, pausing, maintenance, changed hours / routes, weather alerts, reopening
const NOTICE = /(闭馆|闭园|关闭|暂停|停运|停业|停开|检修|维护|调整|临时|恢复|通告|公告|提示|预警|限流|closure|closed|close|suspend|maintenance|reopen|notice|announcement|adjust|change)/i;
const FINANCE = /(股|董事会|股东|证券|财报|营收|基金|上市公司)/;
const decode = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

function links(html, base) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    const title = decode((m[0].match(/title\s*=\s*["']([^"']+)["']/i) || [])[1] || '');
    const t = text.length >= 4 ? text : title;
    if (t.length < 4 || t.length > 140) continue;
    let href; try { href = new URL(m[1], base).href; } catch { continue; }
    out.push({ t, href });
  }
  return out;
}

// Bing News RSS (free, no key; Google News refuses GitHub's servers): recent items for a Chinese query,
// only those from the last NEWS_DAYS days
const NEWS_DAYS = 21;
const newsUrl = (q) => `https://www.bing.com/news/search?${new URLSearchParams({ q, format: 'RSS' })}`;
function newsItems(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = (tag) => decode(((m[1].match(new RegExp(`<${tag}>([\\s\\S]*?)<\/${tag}>`)) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '')).trim();
    const date = new Date(g('pubDate'));
    if (!(Date.now() - date < NEWS_DAYS * 864e5)) continue;
    // Bing wraps the article link in a click-tracking link: keep the article's own address
    let href = g('link'); try { href = new URL(href).searchParams.get('url') || href; } catch {}
    out.push({ t: `${g('title')} (${date.toISOString().slice(0, 10)})`, href, key: g('title') });
  }
  return out;
}

const rows = { fresh: [], broken: [], quiet: [] };
const probe = [];
for (const s of sources) {
  let r;
  const url = s.news ? newsUrl(s.news) : s.url;
  for (let attempt = 0; attempt < 2; attempt++) { // one retry: sites in China often time out once
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30000),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; DiscoverChinaLive/1.0; +https://github.com/sashavissotzky-del/discover-china)', 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' } });
      r = res.ok ? { ok: true, html: await res.text(), final: res.url } : { ok: false, why: `HTTP ${res.status}` };
    } catch (e) { r = { ok: false, why: e.name === 'TimeoutError' ? 'timeout' : String(e.cause?.code || e.message).slice(0, 60) }; }
    if (r.ok || /HTTP 4/.test(r.why)) break;
    await new Promise((ok) => setTimeout(ok, 5000));
  }
  if (!r.ok) { rows.broken.push(`**${s.id}** (${s.places.join(', ')}): ${r.why} · ${url}`); probe.push(`${s.id}: FAIL ${r.why}`); continue; }
  // News items are keyed by title (the same story has several links); page links by link + text
  const all = s.news ? newsItems(r.html) : links(r.html, r.final || s.url).map((l) => ({ ...l, key: l.href + '|' + l.t }));
  // News: the headline must name the site (the search alone is too loose) and not be stock-market news
  // 'must' (weather, holidays): the headline must match it instead
  const relevant = (l) => s.must ? new RegExp(s.must).test(l.t) && !FINANCE.test(l.t)
    : NOTICE.test(l.t) && (!s.news || (l.t.includes(s.news) && !FINANCE.test(l.t)));
  const hits = [...new Map(all.filter(relevant).map((l) => [l.key, l])).values()];
  probe.push(`${s.id}: OK ${r.html.length}b, ${all.length} links, ${hits.length} notice-like` + (s.news && PROBE ? `\n    [head] ${r.html.slice(0, 220).replace(/\s+/g, ' ')}\n    [items] ${(r.html.match(/<item>/g) || []).length}` : '') + hits.slice(0, 12).map((h) => `\n    - ${h.t} → ${h.href}`).join(''));
  const prev = state[s.id];
  const seen = new Set(prev?.seen || []);
  // First successful read of a source: a news search only returns the last NEWS_DAYS days, so report all of it, marked
  // as a first check (17.12: the Taiping cable-car closure, announced 3.12, was swallowed when the source was added on 16.12).
  // A page source has undated links, so its first read is only remembered.
  const first = !prev;
  const fresh = prev ? hits.filter((h) => !seen.has(h.key)) : (s.news ? hits : []);
  if (fresh.length) rows.fresh.push(`**${s.id}** · ${s.places.join(', ')} (${s.city})${first ? ' · בדיקה ראשונה: הודעות מהשבועות האחרונים' : ''}` + fresh.slice(0, 8).map((h) => `\n  - [${h.t}](${h.href})`).join(''));
  else rows.quiet.push(s.id);
  state[s.id] = { seen: [...new Set([...hits.map((h) => h.key), ...seen])].slice(0, 400), ok: today };
}

// ---- Weather: the 7-day forecast for each city (Open-Meteo, free) ----
// Flags days that change plans: heavy rain, strong wind (typhoon), extreme heat or cold. Each city+day+kind is reported once.
const CITIES = JSON.parse(readFileSync(new URL('../../src/data/cities.json', import.meta.url), 'utf8'));
const wx = [];
const wxAll = []; // every extreme day in the next 7 days, published on the site each morning (Alex, 9.12)
const wxSeen = new Set(state._wx?.seen || []);
for (const [id, c] of Object.entries(CITIES)) {
  if (!c.ll) continue;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.ll[0]}&longitude=${c.ll[1]}&daily=precipitation_sum,wind_gusts_10m_max,temperature_2m_max,temperature_2m_min,snowfall_sum&timezone=Asia%2FShanghai&forecast_days=7`;
    const d = (await (await fetch(u, { signal: AbortSignal.timeout(20000) })).json()).daily;
    d.time.forEach((day, i) => {
      const k = [];
      if (d.precipitation_sum[i] >= 50) k.push(['rain', `גשם כבד: כ־${Math.round(d.precipitation_sum[i])} מ״מ`]);
      if (d.wind_gusts_10m_max[i] >= 75) k.push(['wind', `משבי רוח עד ${Math.round(d.wind_gusts_10m_max[i])} קמ״ש (אולי טייפון)`]);
      if (d.temperature_2m_max[i] >= 38) k.push(['heat', `חום קיצוני: ${Math.round(d.temperature_2m_max[i])}°`]);
      if (d.temperature_2m_min[i] <= -12) k.push(['cold', `קור קיצוני: ${Math.round(d.temperature_2m_min[i])}°`]);
      if (d.snowfall_sum[i] >= 5) k.push(['snow', `שלג: כ־${Math.round(d.snowfall_sum[i])} ס״מ`]);
      const val = { rain: d.precipitation_sum[i], wind: d.wind_gusts_10m_max[i], heat: d.temperature_2m_max[i], cold: d.temperature_2m_min[i], snow: d.snowfall_sum[i] };
      for (const [kind] of k) wxAll.push({ city: id, date: day, kind, v: Math.round(val[kind]) });
      for (const [kind, txt] of k) { const key = `${id}|${day}|${kind}`; if (!wxSeen.has(key)) { wx.push(`**${c.name}** · ${day.split('-').reverse().slice(0, 2).map(Number).join('.')} · ${txt}`); wxSeen.add(key); } }
    });
  } catch (e) { rows.broken.push(`**weather ${id}**: ${String(e.message).slice(0, 60)}`); }
}
state._wx = { seen: [...wxSeen].slice(-500), ok: today };
if (process.env.WX_OUT && !rows.broken.some((b) => b.startsWith('**weather'))) writeFileSync(process.env.WX_OUT, JSON.stringify({ _about: 'Unusual weather in the next 7 days (Open-Meteo), written every morning by tools/live/watch.mjs and published without approval. Shown on city pages, in My trip and on the home page.', updated: today, items: wxAll }, null, 1) + '\n');

writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
const sec = (title, list) => (list.length ? `### ${title} (${list.length})\n${list.map((l) => `- ${l}`).join('\n')}\n\n` : '');
const report = `## עדכונים חיים · ${today}\n\n` +
  sec('הודעות חדשות באתרים הרשמיים: Claude יבדוק ויציע מה לפרסם', rows.fresh) +
  sec('תחזית חריגה ב־7 הימים הקרובים (Open-Meteo)', wx) +
  sec('עמוד לא נפתח היום', rows.broken) + `בלי הודעות חדשות: ${rows.quiet.length} מקורות.\n`;
writeFileSync(REPORT, report);
console.log(report);
if (PROBE) console.log('\n--- PROBE ---\n' + probe.join('\n'));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `fresh=${rows.fresh.length + wx.length}\n`);
