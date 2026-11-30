// Look up coordinates for places and day-plan stops, the nearest metro station to each hotel,
// and the city's airports, from OpenStreetMap (Nominatim + Overpass; free, no key).
// Writes src/data/geo.json: { city: { places: {name: [lat, lng, query]}, hotels: {name: {metro, m}}, airports: {...} } }.
// Coordinates are WGS-84 (what the site's map uses). Run by .github/workflows/geocode.yml.
// Usage: node tools/geo/geocode.mjs bj [gz ...]   (keeps other cities already in geo.json)
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
const D = (f) => new URL(`../../src/data/${f}`, import.meta.url);
const places = JSON.parse(readFileSync(D('places.json'), 'utf8'));
const plans = JSON.parse(readFileSync(D('dayplans.json'), 'utf8'));
const hotels = JSON.parse(readFileSync(D('hotels.json'), 'utf8'));
const cities = JSON.parse(readFileSync(D('cities.json'), 'utf8'));
const OUT = D('geo.json');
const geo = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const UA = { 'user-agent': 'DiscoverChinaGeo/1.0 (https://github.com/sashavissotzky-del/discover-china)', 'accept-language': 'en' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AIRPORTS = { bj: ['Beijing Capital International Airport', 'Beijing Daxing International Airport'], sh: ['Shanghai Pudong International Airport', 'Shanghai Hongqiao International Airport'],
  gz: ['Guangzhou Baiyun International Airport'], gl: ['Guilin Liangjiang International Airport'], ckg: ['Chongqing Jiangbei International Airport'],
  zjj: ['Zhangjiajie Hehua International Airport'], ys: [] };

async function nominatim(q) {
  await sleep(1200); // Nominatim usage policy: at most 1 request per second
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '1', countrycodes: 'cn' })}`, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`Nominatim HTTP ${r.status}`);
  const [hit] = await r.json();
  return hit ? [+(+hit.lat).toFixed(6), +(+hit.lon).toFixed(6), q] : null;
}
async function firstHit(qs) { for (const q of qs.filter(Boolean)) { const h = await nominatim(q); if (h) return h; } return null; }
const dist = (a, b) => { const R = 6371e3, r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r; return Math.round(Math.hypot(x, y) * R); };

const report = [];
for (const c of process.argv.slice(2)) {
  const cityName = cities[c].name, zhCity = cities[c].zh;
  const out = { places: {}, hotels: {}, airports: {} };
  const want = new Map(); // name -> queries
  for (const p of places[c] || []) want.set(p.name, [p.zh && `${p.zh.split(/[·・]/)[0].trim()} ${zhCity}`, `${p.name.split('·')[0].trim()}, ${cityName}`]);
  for (const d of plans[c]?.days || []) for (const s of d.stops) if (!s.hotel && typeof s.n === 'string' && !want.has(s.n)) want.set(s.n, [s.g, s.z && `${s.z} ${zhCity}`, `${s.n}, ${cityName}`]);
  for (const [name, qs] of want) { const h = await firstHit(qs); if (h) out.places[name] = h; else report.push(`${c}: not found: ${name}`); }
  for (const a of AIRPORTS[c] || []) { const h = await firstHit([a]); if (h) out.airports[a] = h.slice(0, 2); else report.push(`${c}: airport not found: ${a}`); }
  // Nearest metro station for each hotel: one Overpass query for the area around all the city's hotels
  // (several public servers, with retries: they are often busy), then the nearest station is found here.
  const hs = Object.values(hotels[c] || {}).flat().filter((h) => h.ll).map((h) => ({ name: h.name, ll: h.ll.split(',').map(Number) }));
  if (hs.length && !process.env.SKIP_METRO) { // metro data from OSM proved inaccurate (see geo.ts); off by default in the workflow
    const lat = hs.map((h) => h.ll[0]), lng = hs.map((h) => h.ll[1]);
    const bb = [Math.min(...lat) - 0.02, Math.min(...lng) - 0.02, Math.max(...lat) + 0.02, Math.max(...lng) + 0.02].map((v) => v.toFixed(4)).join(',');
    const q = `[out:json][timeout:60];(node(${bb})[railway=station][station=subway];node(${bb})[public_transport=station][subway=yes];node(${bb})[railway=station][station=light_rail];);out;`;
    let stations = null;
    for (const ep of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
      await sleep(3000);
      const r = await fetch(ep, { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(90000) }).catch((e) => ({ ok: false, status: e.cause?.code || e.name }));
      if (r.ok) { stations = ((await r.json()).elements || []).filter((e) => e.tags?.name); break; }
      report.push(`${c}: Overpass ${new URL(ep).host}: ${r.status} (trying next)`);
    }
    if (!stations) report.push(`${c}: no metro data (all Overpass servers failed)`);
    else for (const h of hs) {
      const best = stations.map((e) => ({ metro: e.tags['name:en'] || e.tags.name, zh: e.tags.name, m: dist(h.ll, [e.lat, e.lon]) })).sort((a, b) => a.m - b.m)[0];
      out.hotels[h.name] = best && best.m <= 2000 ? best : { metro: null, m: null };
    }
  }
  if (process.env.SKIP_METRO && geo[c]?.hotels) out.hotels = geo[c].hotels;
  geo[c] = out;
  console.log(`${c}: ${Object.keys(out.places).length}/${want.size} places, ${Object.keys(out.airports).length} airports, ${Object.values(out.hotels).filter((h) => h.metro).length} hotels with a metro station`);
}
writeFileSync(OUT, JSON.stringify(geo, null, 1) + '\n');
report.forEach((l) => console.log('  ' + l));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `problems=${report.length}\n`);
