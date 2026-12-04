// Helpers for reading the content in src/data/.
import images from '../data/images.json';
import extraCredits from '../data/images-extra-credits.json';
import siteImages from '../data/images-site.json';
import commonsCredits from '../data/images-credits.json';
import type { Lang } from '../i18n/ui';
import { existsSync } from 'node:fs';
import sizeOf from './imgsize';
import contentEn from '../i18n/content-en.json';

// English translations of content texts, keyed by the Hebrew text (see tools/i18n/README.md).
// Kept apart from src/data so re-extracting the dashboard never wipes them.
const EN = contentEn as Record<string, string>;

/** A content text: plain (names in English/Chinese) or translatable {he, en}. */
export type Text = string | { he: string; en: string | null } | null | undefined;

/** English for a translatable text: its own `en`, else the translations file, else null. */
export function enOf(v: { he: string; en: string | null }): string | null {
  return v.en ?? EN[v.he.trim()] ?? null;
}

/** Text in the page language. Until the English translation exists, English pages fall back to Hebrew. */
export function tx(v: Text, lang: Lang): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return (lang === 'en' ? enOf(v) : v.he) ?? v.he;
}

/** Does any content text still lack English? Drives the "translation in progress" note on English pages. */
const DATA = import.meta.glob('../data/*.json', { eager: true, import: 'default' });
function anyMissing(o: unknown): boolean {
  if (Array.isArray(o)) return o.some(anyMissing);
  if (o && typeof o === 'object') {
    const v = o as Record<string, unknown>;
    if (Object.keys(v).length === 2 && 'he' in v && 'en' in v) return typeof v.he === 'string' && enOf(v as { he: string; en: string | null }) == null;
    return Object.values(v).some(anyMissing);
  }
  return false;
}
export const translationPending = Object.values(DATA).some(anyMissing);

/** Is this text still waiting for an English translation? */
export function needsTranslation(v: Text): boolean {
  return typeof v === 'object' && v !== null && enOf(v) == null;
}

type ImgEntry = { file: string; credit?: string; more?: string[] };
const all: Record<string, ImgEntry> = {
  ...(images as Record<string, ImgEntry>),
  ...Object.fromEntries(Object.entries(extraCredits as Record<string, string>).map(([k, c]) => [k, { file: `img/${k}.webp`, credit: c }])),
  // Photographer and licence fetched from Wikimedia Commons (tools/images/commons-credits.mjs)
  ...Object.fromEntries(Object.entries(commonsCredits as Record<string, string>).map(([k, c]) => [k, { file: (images as Record<string, ImgEntry>)[k]?.file ?? `img/${k}.webp`, credit: c }])),
  // Images chosen for the site (known author and licence) replace dashboard images with the same id
  ...Object.fromEntries(Object.entries(siteImages as Record<string, unknown>).filter(([k]) => !k.startsWith('_')) as [string, ImgEntry][]),
};

/** A place's photos: the main one, then any extra ones listed under `more` in images-site.json. */
export function gallery(id: string): string[] {
  if (!all[id]) return [];
  return [id, ...(all[id].more ?? []).filter((k) => all[k])];
}

/** Image address; `thumb` gives the small 320px version. */
export function img(id: string, thumb = false): string {
  const e = all[id];
  if (!e) return '';
  const f = '/' + e.file;
  return thumb ? f.replace(/\.webp$/, '_t.webp') : f;
}

/**
 * All sizes of a photo for `srcset` (small 320px, medium 800px, full), so phones with sharp
 * screens get a sharp picture and small cards don't download the big file.
 */
export function imgSet(id: string): string {
  const full = img(id);
  if (!full) return '';
  const parts: string[] = [];
  for (const [suffix] of [['_t'], ['_m'], ['']]) {
    const f = full.replace(/\.webp$/, `${suffix}.webp`);
    const w = sizeOf('public' + f);
    if (existsSync('public' + f) && w) parts.push(`${f} ${w}w`);
  }
  return parts.join(', ');
}

/** Photo credit: author + licence, with a link to the original on Wikimedia Commons when there is one. */
export function credit(id: string, lang: Lang = 'he'): { text: string; href?: string } | null {
  const c = all[id]?.credit;
  if (!c) return null;
  const [file, rawWho = ''] = c.split('|');
  // Photos taken by the site's own team are credited to the site, not to a person (Alex, 30.11.2026)
  const raw = rawWho.replace(/^\s*אלכס/, 'Discover China');
  // A credit written in Hebrew uses the translations file on English pages
  const who = lang === 'en' ? EN[raw.trim()] ?? raw : raw;
  if (file === '@') return who.trim() ? { text: who } : null; // own photo or a non-Commons source
  return { text: who.trim() || 'Wikimedia Commons', href: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` };
}

/** Remove a leading emoji (the dashboard data starts some texts with one; the site uses line icons). */
export function noEmoji(s: string): string {
  return s.replace(LEAD_EMO, '');
}
/** Leading emoji, including pairs like "🚶 / 🚕" or "🛵 או 🚕" */
const LEAD_EMO = /^(?:(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*(?:(?:\/|או|or)\s*)?)+/u;
export function leadEmoji(s: string): string {
  const m = s.match(LEAD_EMO); return m ? m[0].replace(/\s+/g, ' ').trim() : '';
}
