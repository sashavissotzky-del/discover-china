// Expert pass on every page (he, phone 390): accessibility basics, text size, tap targets, contrast of small text,
// images without alt, buttons/links without a name, heading order, page weight and requests, stop photos missing.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pages = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push('/' + path.relative('dist', path.dirname(p)) + '/'); } })('dist/he');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })));
  await ctx.route(/^(?!http:\/\/localhost)/, (r) => r.abort());
  const res = [];
  for (const pg of pages) {
    const p = await ctx.newPage();
    let bytes = 0, reqs = 0, img = 0;
    p.on('response', async (r) => { reqs++; try { const l = Number(r.headers()['content-length'] || (await r.body()).length); bytes += l; if (/image/.test(r.headers()['content-type'] || '')) img += l; } catch {} });
    const t0 = Date.now();
    await p.goto('http://localhost:4321' + pg, { waitUntil: 'networkidle' });
    const load = Date.now() - t0;
    const r = await p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g); if (!m) return 1; const [r, g, b] = m.slice(0, 3).map(Number).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const bgOf = (e) => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; e = e.parentElement; } return 'rgb(255,255,255)'; };
      const out = { small: 0, smallEx: [], lowc: 0, lowcEx: [], tap: 0, tapEx: [], noalt: 0, noname: 0, nonameEx: [], h: [], skip: 0, emptyImg: 0 };
      document.querySelectorAll('main *').forEach((e) => {
        if (!vis(e) || !e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
        const cs = getComputedStyle(e), fz = parseFloat(cs.fontSize);
        if (fz < 12) { out.small++; if (out.smallEx.length < 4) out.smallEx.push(fz + 'px "' + e.textContent.trim().slice(0, 30) + '"'); }
        const L1 = lum(cs.color), L2 = lum(bgOf(e)); const cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        if (cr < 4.5 && !(fz >= 18.6 || (fz >= 14 && +cs.fontWeight >= 700))) { out.lowc++; if (out.lowcEx.length < 4) out.lowcEx.push(cr.toFixed(1) + ' "' + e.textContent.trim().slice(0, 30) + '"'); }
      });
      document.querySelectorAll('main a, main button, main summary, main input, main select').forEach((e) => {
        if (!vis(e)) return; const r = e.getBoundingClientRect();
        const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.closest('p, li');
        if (!inline && (r.height < 32 || r.width < 32)) { out.tap++; if (out.tapEx.length < 4) out.tapEx.push(Math.round(r.width) + '×' + Math.round(r.height) + ' ' + e.tagName + ' "' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 24) + '"'); }
        if ((e.tagName === 'A' || e.tagName === 'BUTTON') && !(e.innerText.trim() || e.getAttribute('aria-label') || e.title || e.querySelector('img[alt]:not([alt=""])'))) { out.noname++; if (out.nonameEx.length < 3) out.nonameEx.push(e.outerHTML.slice(0, 80)); }
      });
      document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) out.noalt++; });
      out.h = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).map((h) => +h.tagName[1]);
      for (let i = 1; i < out.h.length; i++) if (out.h[i] > out.h[i - 1] + 1) out.skip++;
      out.h1 = out.h.filter((x) => x === 1).length;
      out.emptyImg = [...document.querySelectorAll('main .sim, main .stop .ph, main [class*="ph"]:empty, main .simg:empty')].filter(vis).length;
      out.lang = document.documentElement.lang + '/' + document.documentElement.dir;
      out.title = document.title; out.desc = document.querySelector('meta[name=description]')?.content?.length || 0;
      return out;
    });
    res.push({ pg, load, kb: Math.round(bytes / 1024), imgKb: Math.round(img / 1024), reqs, ...r, h: undefined });
    await p.close();
  }
  fs.writeFileSync('/tmp/audit/expert.json', JSON.stringify(res, null, 1));
  for (const r of res) console.log(r.pg.padEnd(28), `${r.kb}KB img${r.imgKb} req${r.reqs}`, `small${r.small} lowC${r.lowc} tap${r.tap} noName${r.noname} noAlt${r.noalt} h1:${r.h1} skip${r.skip} desc${r.desc}`);
  await b.close();
})();
