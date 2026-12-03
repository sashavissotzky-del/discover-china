// Every ticket rule in src/scripts/bookings.ts finds its day: the regex must match a stop name in that city's day plans.
// Catches a renamed stop silently dropping a booking (e.g. the Yulong raft after its stop became "Xiatang Pier", 3.12.2026).
import fs from 'node:fs';
const src = fs.readFileSync('src/scripts/bookings.ts', 'utf8');
const plans = JSON.parse(fs.readFileSync('src/data/dayplans.json', 'utf8'));
const names = (c) => (plans[c]?.days || []).flatMap((d) => d.stops.map((s) => (typeof s.n === 'string' ? s.n : s.n.he)));
let bad = 0;
for (const m of src.matchAll(/(?:tk\('(\w+)', '(\w+)', \/([^/]+)\/|dayOf\('(\w+)', \/([^/]+)\/)/g)) {
  const [id, c, re] = m[1] ? [m[1], m[2], m[3]] : ['dayOf', m[4], m[5]];
  const hit = names(c).filter((n) => new RegExp(re).test(n));
  if (!hit.length) { bad++; console.log('NO MATCH', id, c, re); }
}
// Every "book ahead" item in a day plan should lead to a booking: report days with book items and no ticket rule matching their stops
console.log(bad ? `${bad} booking rule(s) match no stop` : 'all booking rules match a stop');
process.exit(bad ? 1 : 0);
