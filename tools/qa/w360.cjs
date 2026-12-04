// Every page at 360 px (small phones), he and en, with and without a saved trip: no horizontal overflow, header fits
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pages = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push('/' + path.relative('dist', path.dirname(p)) + '/'); } })('dist/he');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const trip of [false, true]) for (const lang of ['he', 'en']) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    if (trip) await ctx.addInitScript(() => localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })));
    const p = await ctx.newPage();
    for (const pg of pages) {
      const u = pg.replace(/^\/he\//, `/${lang}/`);
      await p.goto('http://localhost:4321' + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(150);
      const r = await p.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const tb = document.querySelector('.topbar'); const kids = tb ? [...tb.children].map((e) => e.getBoundingClientRect()) : [];
        const out = kids.some((k) => k.left < -1 || k.right > innerWidth + 1);
        const wide = [...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.rtabs, .cmpwrap, .hscroll, [data-scroll], .grow, .chips, .cchips, .tabs, .dtabs, .stabs, .gal, .pills, .seg, table') && getComputedStyle(e).position !== 'fixed'; }).slice(0, 2).map((e) => e.className || e.tagName);
        return { sw, out, wide };
      });
      if (r.sw > 361 || r.out) { bad++; console.log('BAD', trip ? 'trip' : 'clean', u, 'width', r.sw, 'header out', r.out, r.wide.join(',')); }
    }
    await ctx.close();
  }
  console.log(`${pages.length} pages × 2 langs × 2 states at 360px:`, bad ? `FAILED ${bad}` : 'w360 OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
