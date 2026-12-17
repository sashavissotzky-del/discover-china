// "Add to a day" (Alex, 17.12): places a traveller adds from a city guide to one of that city's planned days.
// Our stops are never changed: the additions are a separate "Your additions" list in that day, kept in this browser.
// localStorage "dc-mine": { [city]: { [dayId]: [{ n: name, z: Chinese name, p: its pinyin }] } }
export type Mine = Record<string, Record<string, { n: string; z?: string; p?: string }[]>>;
const KEY = 'dc-mine';
export function getMine(): Mine {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export function setMine(m: Mine) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} }
export function mineFor(city: string, day: string) { return getMine()[city]?.[day] || []; }
export function toggleMine(city: string, day: string, p: { n: string; z?: string; p?: string }): boolean {
  const m = getMine(), c = (m[city] ||= {}), l = (c[day] ||= []);
  const i = l.findIndex((x) => x.n === p.n);
  if (i >= 0) l.splice(i, 1); else l.push(p);
  if (!l.length) delete c[day];
  setMine(m);
  return i < 0;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** The "Your additions" box for one day (empty string when there are none) */
export function mineHtml(city: string, day: string, txt: { t: string; rm: string }) {
  const l = mineFor(city, day);
  if (!l.length) return '';
  return `<div class="mine"><b>${esc(txt.t)}</b><ul>${l.map((x) => `<li><span><bdi>${esc(x.n)}</bdi>${x.z ? ` <span class="zh nopy" lang="zh">${esc(x.z)}</span>${x.p ? ` <small class="py" lang="zh-Latn" dir="ltr">${esc(x.p)}</small>` : ''}` : ''}</span><button type="button" class="minerm" data-mrm="${esc(city)}|${esc(day)}|${esc(x.n)}" aria-label="${esc(txt.rm)}">✕</button></li>`).join('')}</ul></div>`;
}
