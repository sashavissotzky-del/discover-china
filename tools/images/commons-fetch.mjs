// Download photos from Wikimedia Commons into public/img and register them with their credit (Alex, 17.12).
// Run by .github/workflows/commons-fetch.yml, because the work session cannot reach Commons.
// Input (ITEMS): "key=File_name.jpg; key2=Other_file.jpg". Each photo becomes public/img/<key>.webp (1600 wide),
// <key>_m.webp (800) and <key>_t.webp (320), and src/data/images.json gets { file, credit: "File|Artist, Licence" }.
// Only free licences are accepted (CC0, public domain, CC BY, CC BY-SA); anything else is skipped and reported.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const items = (process.env.ITEMS || process.argv.slice(2).join(' ')).split(/[;\n]/).map((s) => s.trim()).filter(Boolean)
  .map((s) => { const [key, ...f] = s.split('='); return { key: key.trim(), file: f.join('=').trim().replace(/^File:/, '').replace(/ /g, '_') }; });
if (!items.length) throw new Error('ITEMS is empty. Format: key=File_name.jpg; key2=Other.jpg');
for (const it of items) if (!/^[a-z0-9_]+$/.test(it.key)) throw new Error(`Bad key "${it.key}": lowercase letters, digits and _ only`);

const UA = { 'user-agent': 'DiscoverChinaImages/1.0 (https://github.com/sashavissotzky-del/discover-china)' };
const clean = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/\s*\(talk\)\s*/i, ' ').trim();
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)? \d(\.\d)?)/i;

const imagesPath = 'src/data/images.json';
const images = JSON.parse(readFileSync(imagesPath, 'utf8'));
mkdirSync('tmp-commons', { recursive: true });
const done = [], skipped = [];
for (const it of items) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', titles: `File:${it.file}`,
    iiprop: 'url|size|extmetadata', iiurlwidth: '1600', iiextmetadatafilter: 'Artist|LicenseShortName' });
  const d = await (await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: UA })).json();
  const p = d.query?.pages?.[0], info = p?.imageinfo?.[0];
  if (!info) { skipped.push(`${it.key}: not found (${it.file})`); continue; }
  const lic = clean(info.extmetadata?.LicenseShortName?.value), artist = clean(info.extmetadata?.Artist?.value) || 'Unknown';
  if (!FREE.test(lic)) { skipped.push(`${it.key}: licence "${lic}" is not on the free list`); continue; }
  const src = info.thumburl || info.url;
  const buf = Buffer.from(await (await fetch(src, { headers: UA })).arrayBuffer());
  const raw = `tmp-commons/${it.key}`;
  writeFileSync(raw, buf);
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
for suf, w in (('', 1600), ('_m', 800), ('_t', 320)):
    c = im.copy()
    if c.width > w: c.thumbnail((w, w * c.height // c.width), Image.LANCZOS)
    c.save(f'public/img/{sys.argv[2]}{suf}.webp', 'WEBP', quality=80, method=6)
`, raw, it.key]);
  images[it.key] = { file: `img/${it.key}.webp`, credit: `${it.file}|${artist}, ${lic}` };
  done.push(`${it.key}: ${it.file} · ${artist}, ${lic}`);
}
writeFileSync(imagesPath, JSON.stringify(images, null, 1) + '\n');
console.log(['Added:', ...done, '', 'Skipped:', ...(skipped.length ? skipped : ['none'])].join('\n'));
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `added=${done.length}\nsummary=${done.map((x) => x.split(':')[0]).join(', ')}\n`, { flag: 'a' });
