// Unusual weather in the next 7 days (src/data/weather-alerts.json), written each morning by the live robot from
// Open-Meteo and published without approval (Alex, 9.12). Pages are static, so a script hides days that have passed.
import data from '../data/weather-alerts.json';

export type Wx = { city: string; date: string; kind: 'rain' | 'wind' | 'heat' | 'cold' | 'snow'; v: number };
export const WX = (data as { items: Wx[] }).items || [];
export const WX_UPDATED = (data as { updated: string | null }).updated;
export const wxFor = (city: string) => WX.filter((w) => w.city === city).sort((a, b) => a.date.localeCompare(b.date));
const TXT = {
  he: { rain: 'גשם כבד, כ־{v} מ״מ', wind: 'רוח חזקה, משבים עד {v} קמ״ש', heat: 'חום קיצוני, עד {v}°', cold: 'קור קיצוני, עד {v}°', snow: 'שלג, כ־{v} ס״מ' },
  en: { rain: 'Heavy rain, about {v} mm', wind: 'Strong wind, gusts up to {v} km/h', heat: 'Extreme heat, up to {v}°', cold: 'Extreme cold, down to {v}°', snow: 'Snow, about {v} cm' },
};
export const wxText = (w: { kind: Wx['kind']; v: number }, lang: 'he' | 'en') => TXT[lang][w.kind].replace('{v}', String(w.v));
// 2026-12-11 → 11.12
export const dm = (iso: string) => { const [, m, d] = iso.split('-').map(Number); return `${d}.${m}`; };
