// The visitor's own trip, kept in this browser (localStorage) until user accounts exist.
// route: chosen route id (null = viewing only) · start: landing date "YYYY-MM-DD" (null = not set)
// len: trip length in nights ("12" | "14"), shared with the routes page.

import EXT from '../data/extensions.json';

export type Trip = { route: string | null; start: string | null };
const KEY = 'dc-trip';

export function getTrip(): Trip {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { route: typeof v.route === 'string' ? v.route : null, start: typeof v.start === 'string' ? v.start : null };
  } catch {
    return { route: null, start: null };
  }
}

export function setTrip(patch: Partial<Trip>): Trip {
  const t = { ...getTrip(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {}
  return t;
}

export function getLen(): '12' | '14' {
  try { return localStorage.getItem('dc-len') === '12' ? '12' : '14'; } catch { return '14'; }
}

export function setLen(len: '12' | '14') {
  try { localStorage.setItem('dc-len', len); } catch {}
}

// Extra days the traveller added to their own route ("Have more days?"): city ids, kept in this browser.
// They add nights to those cities (extensions.json → add); free days then offer the city's extra-day plans.
export function getExt(): string[] {
  try { const v = JSON.parse(localStorage.getItem('dc-ext') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
export function setExt(ext: string[]) {
  try { localStorage.setItem('dc-ext', JSON.stringify([...new Set(ext)])); } catch {}
}
/** Add-ons that fit a route: its cities that still have room (fewer nights than max in the 14-night version), in priority order. */
export function extFor(r: { s14: [string, number][] }): string[] {
  const X = EXT as any, n14 = Object.fromEntries(r.s14);
  return (X.order as string[]).filter((c) => c in n14 && n14[c] < X[c].max);
}
/** Nights per city for a route and length; the traveller's add-ons apply only to their own saved route. */
export function routeStops(r: { id: string; s12: [string, number][]; s14: [string, number][] }, len: '12' | '14' = getLen()): [string, number][] {
  const base = len === '12' ? r.s12 : r.s14;
  if (r.id !== getTrip().route) return base;
  const ext = getExt(), ok = extFor(r), X = EXT as any;
  return base.map(([c, n]) => [c, ext.includes(c) && ok.includes(c) ? n + X[c].add : n] as [string, number]);
}
