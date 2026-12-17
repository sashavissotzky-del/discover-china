// After the build: every run of Chinese characters on every page gets its pinyin under it (Alex, 17.12: "pinyin is a rule, everywhere").
// Works on the built HTML, so no component can forget it. Text inside <ruby>, <script>, <style>, <title>, <textarea> and <head> is left alone,
// and so is Chinese that already has a pinyin line after it (<small class="py">).
// Agreed exceptions (Alex, 17.12): the "Amap 高德" app name on navigation buttons, and photo credits (any element whose class has "credit").
// An element can opt out with class="nopy". Copy buttons copy from data-cp, so they still copy the Chinese alone.
// Then it checks: any Chinese left without pinyin fails the build.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pinyin } from 'pinyin-pro';

const HAN = /[\u3400-\u9fff]/;
const RUN = /[\u3400-\u9fff](?:\u2060?[\u3400-\u9fff])*/g;
const SKIP_TAG = new Set(['script', 'style', 'title', 'textarea', 'head', 'ruby', 'rt', 'svg', 'noscript', 'template']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const SKIP_CLASS = /(^|\s)(nopy|py)(\s|$)|credit/;
const cache = new Map();
const py = (s) => { if (!cache.has(s)) cache.set(s, pinyin(s, { type: 'string', nonZh: 'consecutive' }).replace(/\s+/g, ' ').trim()); return cache.get(s); };

// Walks the HTML; calls onText(text, start, end, skipped) for each text node
function scan(html, onText) {
  const TAG = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const stack = []; let last = 0, m;
  const skipped = () => stack.some((x) => x.skip);
  while ((m = TAG.exec(html))) {
    if (m.index > last) onText(html.slice(last, m.index), last, m.index, skipped());
    last = TAG.lastIndex;
    if (!m[2]) continue;
    const name = m[2].toLowerCase();
    if (m[1]) { // closing tag: pop to the matching opener
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].name === name) { stack.length = i; break; }
      continue;
    }
    if (VOID.has(name) || /\/\s*$/.test(m[3])) continue;
    const cls = (m[3].match(/\sclass=(?:"([^"]*)"|'([^']*)')/) || [])[1] || '';
    stack.push({ name, skip: SKIP_TAG.has(name) || SKIP_CLASS.test(cls) });
    if (name === 'script' || name === 'style') { // raw text: jump to the closing tag
      const end = html.indexOf(`</${name}`, last);
      if (end > last) { last = end; TAG.lastIndex = end; }
    }
  }
  if (last < html.length) onText(html.slice(last), last, html.length, skipped());
}

// A run is already covered when a pinyin line follows it before any other Chinese
// (the rest of the same name, Latin parts included, and closing tags may stand between them: 兴坪 朝板山<small class="py">…, Plusone咖啡(巨鹿路Landing店))
const hasPyAfter = (html, from) => {
  const tail = html.slice(from, from + 400);
  const m = tail.match(/class="py[\s"]/); if (!m) return false;
  const pre = tail.slice(0, m.index); const lt = pre.lastIndexOf('<');
  return lt >= 0 && /^[^<>]{0,80}(<\/[a-z]+>\s*)*$/.test(pre.slice(0, lt));
};
const isAppName = (text, i) => /Amap\s*$/.test(text.slice(0, i));

// Chinese that the page builds in the browser (My trip, bookings, day maps…) comes from the page's own data and scripts.
// Each page gets a small dictionary of those runs plus a watcher that adds the same ruby to anything drawn later.
const jsRuns = new Set();
const walkJs = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walkJs(p); else if (p.endsWith('.js')) for (const m of readFileSync(p, 'utf8').matchAll(RUN)) jsRuns.add(m[0].replace(/\u2060/g, '')); } };
try { walkJs('dist/_astro'); } catch {}
const CLIENT = `(()=>{const D=window.__PY||{};const R=/[\\u3400-\\u9fff](?:\\u2060?[\\u3400-\\u9fff])*/g,H=/[\\u3400-\\u9fff]/;
const p=r=>D[r]||[...r].map(c=>D[c]||'').filter(Boolean).join(' ');
const fix=root=>{if(!root||root.nodeType!==1||root.closest('ruby,script,style,textarea,.py,.nopy,[class*=credit]'))return;const w=document.createTreeWalker(root,4),ns=[];let n;
while((n=w.nextNode())){if(!H.test(n.nodeValue))continue;const e=n.parentElement;if(!e||e.closest('ruby,script,style,textarea,title,.py,.nopy,[class*=credit]'))continue;
let s=n.nextSibling;while(s&&s.nodeType===3&&!H.test(s.nodeValue)&&s.nodeValue.trim().length<3)s=s.nextSibling;if(s&&s.nodeType===1&&s.matches('.py'))continue;
if(!n.nextSibling&&e.nextElementSibling&&e.nextElementSibling.matches('.py'))continue;ns.push(n)}
for(const n of ns){const t=n.nodeValue,f=document.createDocumentFragment();let last=0,done=0;
for(const m of t.matchAll(R)){if(/Amap\\s*$/.test(t.slice(0,m.index)))continue;const q=m[0].replace(/\\u2060/g,''),y=p(q);if(!y)continue;
f.append(t.slice(last,m.index));const r=document.createElement('ruby');r.className='zr';r.append(q);const rt=document.createElement('rt');rt.textContent=y;r.append(rt);f.append(r);last=m.index+m[0].length;done=1}
if(done){f.append(t.slice(last));n.replaceWith(f)}}};
const go=()=>{fix(document.body);new MutationObserver(ms=>{for(const m of ms)for(const a of m.addedNodes)fix(a.nodeType===1?a:a.parentElement)}).observe(document.body,{childList:true,subtree:true})};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()})();`;
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.html')) files.push(p); } };
walk('dist');
let added = 0; const left = [];
for (const f of files) {
  const html = readFileSync(f, 'utf8');
  const parts = []; let pos = 0;
  scan(html, (text, start, end, skip) => {
    if (skip || !HAN.test(text)) return;
    const out = text.replace(RUN, (run, i) => {
      if (isAppName(text, i) || hasPyAfter(html, start + i + run.length)) return run;
      added++; const plain = run.replace(/\u2060/g, '');
      return `<ruby class="zr">${plain}<rt>${py(plain)}</rt></ruby>`;
    });
    if (out !== text) { parts.push(html.slice(pos, start), out); pos = end; }
  });
  parts.push(html.slice(pos));
  let next = parts.join('');
  // The page's dictionary: runs inside its scripts / JSON data and in the shared JS, with every single character as a fallback
  const runs = new Set(jsRuns);
  for (const sc of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) for (const m of sc[1].matchAll(RUN)) runs.add(m[0].replace(/\u2060/g, ''));
  for (const m of html.matchAll(/data-[\w-]+="([^"]*)"/g)) for (const r of m[1].matchAll(RUN)) runs.add(r[0].replace(/\u2060/g, ''));
  const dict = {};
  for (const r of runs) { dict[r] = py(r); for (const c of r) if (!dict[c]) dict[c] = py(c); }
  if (Object.keys(dict).length) next = next.replace('</body>', `<script>window.__PY=${JSON.stringify(dict)};${CLIENT}</script></body>`);
  writeFileSync(f, next);
  // Check the result: no Chinese outside ruby / a pinyin line / an agreed exception
  scan(next, (text, start, end, skip) => {
    if (skip) return;
    for (const m of text.matchAll(RUN)) if (!isAppName(text, m.index) && !hasPyAfter(next, start + m.index + m[0].length)) left.push(`${f}: ${text.trim().slice(0, 60)}`);
  });
}
if (left.length) { console.error('Chinese without pinyin:\n  ' + left.slice(0, 20).join('\n  ')); process.exit(1); }
console.log(`pinyin-dist: ${added} runs got pinyin in ${files.length} pages`);
