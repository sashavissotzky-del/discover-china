// The list of pages for search engines, with the Hebrew and English version of each page linked to each other.
// Built from the pages themselves, so a new city or walk appears here without editing this file.
import type { APIRoute } from 'astro';

// Pages that are personal (empty until a visitor saves a trip) or have nothing to find in a search
const SKIP = new Set(['trip/']);

export const GET: APIRoute = ({ site }) => {
  const base = (site?.origin ?? '').replace(/\/$/, '');
  return new Response(build(base), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};

import cities from '../data/cities.json';
import walks from '../data/walks.json';

function paths(): string[] {
  const ids = Object.keys(cities as Record<string, unknown>);
  const w = Object.keys(walks).filter((k) => !k.startsWith('_'));
  return [
    '', 'destinations/', 'routes/', 'prep/', 'about/', 'contact/', 'privacy/', 'terms/',
    ...ids.map((id) => `destinations/${id}/`),
    ...ids.map((id) => `trip/${id}/`),
    ...w.map((id) => `walks/${id}/`),
  ].filter((p) => !SKIP.has(p));
}

function build(base: string): string {
  const urls = paths().map((p) => {
    const alt = ['he', 'en'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}/${l}/${p}"/>`).join('')
      + `<xhtml:link rel="alternate" hreflang="x-default" href="${base}/${p ? `en/${p}` : ''}"/>`;
    return ['he', 'en'].map((l) => `<url><loc>${base}/${l}/${p}</loc>${alt}</url>`).join('\n');
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}
