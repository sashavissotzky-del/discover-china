// After the build: fail if any page shows "[object Object]" (a two-language field printed as text).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const bad = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.html') && readFileSync(p, 'utf8').includes('[object Object]')) bad.push(p); } };
walk('dist');
if (bad.length) { console.error('[object Object] on:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('check-dist: no [object Object]');
