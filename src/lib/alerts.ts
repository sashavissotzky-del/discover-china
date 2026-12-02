// Official updates (src/data/alerts.json): closures and suspended service, approved before they are added.
// Pages render them with data-from / data-to; a small script hides the ones that have ended (pages are static).
import data from '../data/alerts.json';
import type { Lang } from '../i18n/ui';

export type Alert = {
  id: string; city: string; places: string[]; from: string; to: string | null;
  short: { he: string; en: string }; text: { he: string; en: string }; source: string; checked: string;
};
const ALL = (data as { alerts: Alert[] }).alerts;

export const alertsFor = (city: string, place?: string) =>
  ALL.filter((a) => a.city === city && (!place || a.places.includes(place)));

// 2026-12-07 → 7.12.2026
export const dmy = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d}.${m}.${y}`; };
export const host = (u: string) => new URL(u).hostname.replace(/^(www|m)\./, '');
export const attrs = (a: Alert) => ({ 'data-alert-from': a.from, 'data-alert-to': a.to ?? '' });
export const pick = (v: { he: string; en: string }, lang: Lang) => v[lang] || v.he;
