// Coordinates for places, hotels and airports (geo.json, hotels.json), and the location line for hotels and areas.
import geo from '../data/geo.json';
import hotels from '../data/hotels.json';

import { km, walkMin, taxiMin, airportMin, type LL } from './distance';
export { km, walkMin, taxiMin, airportMin, type LL };
const G = geo as Record<string, { places: Record<string, [number, number, string]>; airports: Record<string, LL> }>;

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
