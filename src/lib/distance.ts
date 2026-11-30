// Distance estimates from coordinates (WGS-84): straight-line distance × a detour factor, then a speed.
// Good enough to tell "walk" from "taxi"; exact routes come from Amap / Google Maps. No data imports, so pages' scripts can use it.
export type LL = [number, number];
export function km(a: LL, b: LL): number {
  const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r;
  return Math.hypot(x, y) * 6371;
}
const round5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);
export const walkMin = (d: number) => round5((d * 1.25) / 4.5 * 60); // 4.5 km/h on streets ~1.25× the straight line
export const taxiMin = (d: number) => round5(5 + (d * 1.3) / 25 * 60); // city traffic ~25 km/h, plus getting a taxi
export const airportMin = (d: number) => { const road = d * 1.25; return round5((road / (road > 40 ? 60 : 40)) * 60); };
