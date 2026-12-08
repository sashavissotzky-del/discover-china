// Daily exchange-rate update for the cost estimate (run by .github/workflows/fx.yml).
// Fetches ₪ per $1 and ₪ per ¥1 from Frankfurter (free, no key: blended central-bank reference rates),
// checks they are sane, and writes src/data/fx-live.json, which overrides the dashboard's rates.
// Writes only when a rate moved by at least MIN_CHANGE, so small daily noise does not create updates.
// Run: node tools/fx/update.mjs   (prints what changed; sets "changed=true" for GitHub Actions)
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const FILE = new URL('../../src/data/fx-live.json', import.meta.url);
const SETTINGS = new URL('../../src/data/settings.json', import.meta.url);
const MIN_CHANGE = 0.005; // 0.5%
const SANE = { usd: [2.5, 5], cny: [0.3, 0.8] }; // ₪ per unit; outside this, something is wrong: stop

async function rate(from) {
  const r = await fetch(`https://api.frankfurter.dev/v2/rate/${from}/ILS`);
  if (!r.ok) throw new Error(`${from}/ILS: HTTP ${r.status}`);
  const d = await r.json();
  if (typeof d.rate !== 'number') throw new Error(`${from}/ILS: no rate in ${JSON.stringify(d)}`);
  return { rate: d.rate, date: d.date };
}

const [usd, cny] = await Promise.all([rate('USD'), rate('CNY')]);
const next = { usd: +usd.rate.toFixed(4), cny: +cny.rate.toFixed(4) };
for (const k of ['usd', 'cny']) {
  const [lo, hi] = SANE[k];
  if (!(next[k] >= lo && next[k] <= hi)) throw new Error(`${k} rate ${next[k]} is outside ${lo}–${hi}: not saving`);
}

const live = JSON.parse(readFileSync(FILE, 'utf8'));
const base = live.usd ? live : JSON.parse(readFileSync(SETTINGS, 'utf8')).fx;
const moved = (k) => Math.abs(next[k] - base[k]) / base[k];
const changed = moved('usd') >= MIN_CHANGE || moved('cny') >= MIN_CHANGE;

const iso = (cny.date || usd.date || new Date().toISOString()).slice(0, 10);
const [y, m, d] = iso.split('-');
const line = (k, sym) => `${sym}1 = ₪${base[k]} → ₪${next[k]} (${((next[k] / base[k] - 1) * 100).toFixed(1)}%)`;
const summary = `${line('usd', '$')}, ${line('cny', '¥')}, rates of ${+d}.${+m}.${y}`;
console.log(changed ? `CHANGED: ${summary}` : `no significant change: ${summary}`);

if (changed) writeFileSync(FILE, JSON.stringify({ ...next, date: `${+d}.${+m}.${y}`, source: 'frankfurter' }, null, 1) + '\n');
// Small moves publish on their own (daily); a jump of 3% or more waits for Alex (pull request)
const big = Math.max(moved('usd'), moved('cny')) >= 0.03;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\nbig=${big}\nsummary=${summary}\n`);
