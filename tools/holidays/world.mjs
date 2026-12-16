// Build src/data/holidays-world.json: national public holidays of a few countries, for the "show holidays of…" choice
// in My trip's calendar. China (official notices) and Israel (Hebrew calendar) stay in calendar-holidays.json.
// Source: the date-holidays package (open data, offline). Only type "public", national level (UK = England).
// Run: node tools/holidays/world.mjs
import Holidays from 'date-holidays';
import { writeFileSync } from 'node:fs';
const YEARS = [2026, 2027, 2028, 2029];
const C = { us: ['US'], gb: ['GB', 'ENG'], ca: ['CA'], au: ['AU'], de: ['DE'], fr: ['FR'] };
const out = { _about: `National public holidays from the date-holidays package (built ${new Date().toISOString().slice(0, 10)}). UK = England. Years ${YEARS.join(', ')}.`, days: {} };
for (const [k, args] of Object.entries(C)) {
  const h = new Holidays(...args), days = {};
  for (const y of YEARS) for (const x of h.getHolidays(y, 'en')) if (x.type === 'public') (days[x.date.slice(0, 10)] ||= []).push(x.name.replace(/’/g, "'"));
  out.days[k] = days;
}
writeFileSync(new URL('../../src/data/holidays-world.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(Object.fromEntries(Object.entries(out.days).map(([k, v]) => [k, Object.keys(v).length])));
