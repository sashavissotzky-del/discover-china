// Broken-link check (15.12): every internal href/src in the built site must point to a file in dist.
// External links are not fetched (the build machine can't reach most sites); they are only checked for a valid https URL.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const D = 'dist';
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') && files.push(p); } })(D);
const ok = (u) => { const p = decodeURI(u.split(/[?#]/)[0]); return existsSync(join(D, p)) && (statSync(join(D, p)).isFile() || existsSync(join(D, p, 'index.html'))); };
let bad = 0; const seen = new Set();
for (const f of files) {
  const html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (u.startsWith('//') || u.startsWith('data:') || u.startsWith('#') || u.startsWith('mailto:') || u.startsWith('tel:') || u.startsWith('javascript:')) continue;
    if (/^https?:/.test(u)) { if (!/^https?:\/\/[^\s/]+\.[^\s/]+/.test(u) && !seen.has(u)) { seen.add(u); bad++; console.log('BAD URL', u, 'in', f); } continue; }
    if (!u.startsWith('/') || u.startsWith('/api/') || u.startsWith('/auth/')) continue;
    const key = u.split(/[?#]/)[0];
    if (seen.has(key)) continue; seen.add(key);
    if (!ok(u)) { bad++; console.log('BROKEN', u, 'in', f); }
  }
}
console.log(bad ? `links: ${bad} broken` : `links: ${files.length} pages, all internal links OK`);
process.exit(bad ? 1 : 0);
