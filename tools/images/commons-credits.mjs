// Fill in photographer and licence for Wikimedia Commons images whose credit is only a file name.
// Reads src/data/images.json (from the dashboard) and src/data/images-site.json (site overrides),
// asks the Commons API for each file's Artist and LicenseShortName, and writes
// src/data/images-credits.json: { id: "File_name.jpg|Artist, Licence" }. content.ts merges it.
// Run by .github/workflows/commons-credits.yml (Commons is not reachable from every machine).
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';

const D = (f) => new URL(`../../src/data/${f}`, import.meta.url);
const images = JSON.parse(readFileSync(D('images.json'), 'utf8'));
const site = JSON.parse(readFileSync(D('images-site.json'), 'utf8'));
// Extra credits (images used only inside other sections) have the same "file|who" format
for (const [id, credit] of Object.entries(JSON.parse(readFileSync(D('images-extra-credits.json'), 'utf8')))) images[id] ??= { credit };
const OUT = D('images-credits.json');
const done = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};

// Images that still show only "Wikimedia Commons": a Commons file name with no photographer
const todo = Object.entries(images)
  .filter(([id, v]) => !site[id] && v.credit && !v.credit.startsWith('@|') && !(v.credit.split('|')[1] || '').trim())
  .map(([id, v]) => ({ id, file: v.credit.split('|')[0] }));
console.log(`${todo.length} images without a photographer`);

const clean = (html = '') => html
  .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').replace(/\s*\(talk\)\s*/i, ' ').trim();

const out = { ...done }, problems = [];
for (let i = 0; i < todo.length; i += 40) {
  const batch = todo.slice(i, i + 40);
  const q = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName|Credit', titles: batch.map((b) => `File:${b.file.replace(/_/g, ' ')}`).join('|'),
  });
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, {
    headers: { 'user-agent': 'DiscoverChinaCredits/1.0 (https://github.com/sashavissotzky-del/discover-china)' },
  });
  if (!r.ok) throw new Error(`Commons API: HTTP ${r.status}`);
  const d = await r.json();
  // Map the API's normalised titles back to our file names
  const norm = Object.fromEntries((d.query.normalized || []).map((n) => [n.to, n.from]));
  const byTitle = {};
  for (const p of d.query.pages) byTitle[norm[p.title] || p.title] = p;
  for (const b of batch) {
    const p = byTitle[`File:${b.file.replace(/_/g, ' ')}`];
    const m = p?.imageinfo?.[0]?.extmetadata;
    if (!p || p.missing || !m) { problems.push(`${b.id}: file not found on Commons (${b.file})`); continue; }
    let who = clean(m.Artist?.value) || clean(m.Credit?.value);
    const lic = clean(m.LicenseShortName?.value);
    if (who.length > 70) who = who.slice(0, 67).replace(/\s+\S*$/, '') + '…';
    if (!who || !lic) { problems.push(`${b.id}: missing ${!who ? 'author' : 'licence'} (${b.file})`); }
    out[b.id] = `${b.file}|${[who || 'Wikimedia Commons', lic].filter(Boolean).join(', ')}`;
  }
}

writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(out).sort()), null, 1) + '\n');
const filled = Object.keys(out).length - Object.keys(done).length;
const summary = `${filled} credits filled, ${problems.length} need a look`;
console.log(summary); problems.forEach((p) => console.log('  ' + p));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `summary=${summary}\nchanged=${filled > 0}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, [summary, ...problems.map((p) => `- ${p}`)].join('\n') + '\n');
