// Distance estimates from coordinates (WGS-84). Straight-line distance × a detour factor, then a speed:
// good enough to tell "walk" from "taxi" and to compare hotels; exact routes come from Amap / Google Maps.
import geo from '../data/geo.json';
import hotels from '../data/hotels.json';

export type LL = [number, number];
const G = geo as Record<string, { places: Record<string, [number, number, string]>; airports: Record<string, LL> }>;

export function km(a: LL, b: LL): number {
  const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r;
  return Math.hypot(x, y) * 6371;
}
const round5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);
export const walkMin = (d: number) => round5((d * 1.25) / 4.5 * 60); // 4.5 km/h on streets ~1.25× the straight line
export const taxiMin = (d: number) => round5(5 + (d * 1.3) / 25 * 60); // city traffic ~25 km/h, plus getting a taxi
export const airportMin = (d: number) => { const road = d * 1.25; return round5((road / (road > 40 ? 60 : 40)) * 60); };

export function placeLL(city: string, name: string): LL | null {
  const p = G[city]?.places?.[name];
  return p ? [p[0], p[1]] : null;
}
export function hotelLL(city: string, name: string): LL | null {
  for (const list of Object.values((hotels as any)[city] || {}) as any[]) for (const h of list) if (h.name === name && h.ll) return h.ll.split(',').map(Number) as LL;
  return null;
}
/** The nearest must-see places (walking time when it is up to 35 minutes, and taxi time) and the nearest airport */
export function locationFacts(city: string, from: LL, must: string[], count = 1) {
  const sights = must.map((n) => ({ n, ll: placeLL(city, n) })).filter((p) => p.ll)
    .map((p) => ({ name: p.n, d: km(from, p.ll!) })).sort((a, b) => a.d - b.d).slice(0, count)
    .map((p) => ({ name: p.name, walk: walkMin(p.d) <= 35 ? walkMin(p.d) : null, taxi: taxiMin(p.d) }));
  const air = Object.entries(G[city]?.airports || {}).map(([n, ll]) => ({ name: n.replace(/ International Airport$/, ''), d: km(from, ll) })).sort((a, b) => a.d - b.d)[0];
  return { sights, airport: air && { name: air.name, min: airportMin(air.d) } };
}
