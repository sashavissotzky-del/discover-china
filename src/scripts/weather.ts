// Weather line for a city, matched to the visitor's dates:
//  - trip dates in that city within the next ~2 weeks: the real forecast for those days (Open-Meteo)
//  - trip dates further away: the monthly average (climate.json)
//  - no trip dates: the weather today (Open-Meteo), or this month's average if that fails
// Elements: <span data-wx="bj" data-wx-form="short|long">; filled on load.
import climate from '../data/climate.json';
import routes from '../data/routes.json';
import cities from '../data/cities.json';
import { getTrip, getLen } from './trip-store';

type Lang = 'he' | 'en';
const DAY = 86400000;
const C = climate as unknown as Record<string, [number, number, number, number][]>;
const LL = Object.fromEntries(Object.entries(cities as Record<string, { ll: [number, number] }>).map(([k, v]) => [k, v.ll]));
const MON: Record<Lang, string[]> = {
  he: ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'],
  en: ['in January', 'in February', 'in March', 'in April', 'in May', 'in June', 'in July', 'in August', 'in September', 'in October', 'in November', 'in December'],
};
const T = {
  he: { wx: 'מזג האוויר', today: 'היום', now: 'עכשיו', avg: 'ממוצע חודשי {m}', fc: 'תחזית', yourDates: 'בתאריכים שלכם', cold: 'קר', cool: 'קריר', mild: 'נעים', warm: 'חם', hot: 'חם מאוד', wet: 'עם הרבה ימי גשם', vwet: 'עם ממטרים ברוב הימים', dry: 'ויבש', norain: 'בלי גשם', rainy: 'גשם ב־{n} מתוך {m} ימים' },
  en: { wx: 'Weather', today: 'today', now: 'now', avg: 'monthly average {m}', fc: 'forecast', yourDates: 'on your dates', cold: 'cold', cool: 'cool', mild: 'pleasant', warm: 'warm', hot: 'hot', wet: 'with many rainy days', vwet: 'with showers most days', dry: 'and dry', norain: 'no rain', rainy: 'rain on {n} of {m} days' },
};
const feel = (hi: number, L: Lang) => { const t = T[L]; return hi <= 8 ? t.cold : hi <= 16 ? t.cool : hi <= 25 ? t.mild : hi <= 31 ? t.warm : t.hot; };
const rainW = (wet: number, L: Lang) => { const t = T[L]; return wet >= 18 ? t.vwet : wet >= 12 ? t.wet : wet <= 4 ? t.dry : ''; };
const deg = (a: number, b: number) => (a < 0 ? `<bdi dir="ltr">${a}° – ${b}°</bdi>` : `<bdi dir="ltr">${a}–${b}°</bdi>`);
const sd = (t: number) => { const d = new Date(t); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}`; };
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const todayUTC = () => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); };
const CODE: Record<Lang, [number, string][]> = {
  he: [[0, 'בהיר'], [2, 'מעונן חלקית'], [3, 'מעונן'], [48, 'ערפל'], [57, 'טפטוף'], [67, 'גשם'], [77, 'שלג'], [82, 'ממטרים'], [86, 'שלג'], [99, 'סופות רעמים']],
  en: [[0, 'clear'], [2, 'partly cloudy'], [3, 'cloudy'], [48, 'fog'], [57, 'drizzle'], [67, 'rain'], [77, 'snow'], [82, 'showers'], [86, 'snow'], [99, 'thunderstorms']],
};
const codeTxt = (c: number, L: Lang) => (CODE[L].find(([k]) => c <= k) || CODE[L][CODE[L].length - 1])[1];

// The visitor's days in this city: [from, to) in UTC ms, or the trip's start if the city is not on the route, or null
export function cityDates(city: string): { from: number; to: number; off?: boolean } | null {
  const tr = getTrip();
  if (!tr.start) return null;
  const start = parse(tr.start);
  const r = (routes as any[]).find((x) => x.id === tr.route);
  const st: [string, number][] = r ? (getLen() === '12' ? r.s12 : r.s14) : [];
  let off = 0;
  for (const [c, n] of st) { if (c === city) return { from: start + off * DAY, to: start + (off + n) * DAY }; off += n; }
  const total = st.reduce((a, [, n]) => a + n, 0) || 14;
  return { from: start, to: start + total * DAY, off: true };
}

async function forecast(city: string) {
  const [la, lo] = LL[city];
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&forecast_days=16&timezone=Asia%2FShanghai`;
  const r = await fetch(u, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('wx ' + r.status);
  return r.json();
}

function monthly(city: string, t: number, L: Lang, form: string, label: string) {
  const [lo, hi, wet] = C[city][new Date(t).getUTCMonth()];
  const words = [feel(hi, L), rainW(wet, L)].filter(Boolean).join(' ');
  return form === 'short' ? `${deg(lo, hi)} ${label}` : `${label} · ${deg(lo, hi)} · ${words} <small class="wxsrc">(${T[L].avg.replace('{m}', MON[L][new Date(t).getUTCMonth()])})</small>`;
}

const rg = (r: { from: number; to: number; off?: boolean }) => r.off ? MON[L0][new Date(r.from).getUTCMonth()] : `· <bdi dir="ltr">${sd(r.from)}–${sd(r.to)}</bdi>`;
const dl = (form: string, r: { from: number; to: number; off?: boolean }, L: Lang) => (form === 'trip' ? T[L].wx : r.off ? MON[L][new Date(r.from).getUTCMonth()] : `${T[L].yourDates} · <bdi dir="ltr">${sd(r.from)}–${sd(r.to)}</bdi>`);

let L0: Lang = 'he';
export async function fillWeather(L: Lang) {
  L0 = L;
  const els = [...document.querySelectorAll<HTMLElement>('[data-wx]')];
  for (const el of els) {
    const city = el.dataset.wx!, form = el.dataset.wxForm || 'long';
    if (!C[city]) continue;
    const rng = cityDates(city);
    const today = todayUTC();
    try {
      if (!rng) {
        // No dates: the weather now
        el.innerHTML = monthly(city, today, L, form, MON[L][new Date(today).getUTCMonth()]);
        const j = await forecast(city);
        const now = Math.round(j.current.temperature_2m), lo = Math.round(j.daily.temperature_2m_min[0]), hi = Math.round(j.daily.temperature_2m_max[0]);
        el.innerHTML = form === 'short' ? `<bdi dir="ltr">${now}°</bdi> ${T[L].now}` : `${T[L].today} · <bdi dir="ltr">${now}°</bdi> ${T[L].now} (${deg(lo, hi)}) · ${codeTxt(j.current.weather_code, L)}`;
      } else if (rng.from - today <= 14 * DAY && rng.to > today) {
        // Dates within the forecast window: the real forecast for those days
        el.innerHTML = monthly(city, rng.from, L, form, form === 'short' ? rg(rng) : dl(form, rng, L));
        const j = await forecast(city);
        const ix = (j.daily.time as string[]).map((s, i) => [parse(s), i] as const).filter(([t]) => t >= rng.from && t < rng.to).map(([, i]) => i);
        if (!ix.length) continue;
        const lo = Math.round(Math.min(...ix.map((i) => j.daily.temperature_2m_min[i]))), hi = Math.round(Math.max(...ix.map((i) => j.daily.temperature_2m_max[i])));
        const wet = ix.filter((i) => (j.daily.precipitation_sum[i] || 0) >= 1).length;
        const rain = wet ? T[L].rainy.replace('{n}', String(wet)).replace('{m}', String(ix.length)) : T[L].norain;
        el.innerHTML = form === 'short' ? `${deg(lo, hi)} ${rg(rng)}` : `${dl(form, rng, L)} · ${deg(lo, hi)} · ${rain} <small class="wxsrc">(${T[L].fc})</small>`;
      } else {
        // Further away: the average for the month of the stay (its middle day)
        const mid = rng.from + Math.floor((rng.to - rng.from) / DAY / 2) * DAY;
        el.innerHTML = monthly(city, mid, L, form, form === 'short' ? rg(rng) : dl(form, rng, L));
      }
    } catch { /* keep the monthly average already shown */ }
  }
}
