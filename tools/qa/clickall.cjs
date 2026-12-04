// Click everything: every page (he/en) at phone and desktop size, with and without a saved trip.
// Opens every <details>, presses every button (that isn't a reset/delete), follows every internal link once.
// Reports: JS errors, internal links that 404, buttons that change nothing, horizontal overflow, empty links.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = 'http://localhost:4321';
const pages = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push('/' + path.relative('dist', path.dirname(p)) + '/'); } })('dist/he');
const out = { errors: [], dead: [], broken: [], overflow: [], emptyLinks: [], counts: { pages: 0, buttons: 0, details: 0, links: 0 } };
const linkSeen = new Map();
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const trip of [false, true]) for (const [w, h] of [[390, 844], [1280, 900]]) for (const lang of ['he', 'en']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    if (trip) await ctx.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })); } });
    await ctx.route(/^(?!http:\/\/localhost)/, (r) => r.abort());   // no outside network (tiles, weather, fonts from elsewhere)
    const p = await ctx.newPage();
    p.on('pageerror', (e) => out.errors.push(`${lang} ${w} ${trip ? 'trip' : 'clean'} ${p.url().replace(BASE, '')}: ${e.message}`));
    p.on('dialog', (d) => d.dismiss());
    for (const pg of pages) {
      const u = pg.replace(/^\/he\//, `/${lang}/`);
      await p.goto(BASE + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(150);
      out.counts.pages++;
      // links
      const links = await p.$$eval('a[href]', (a) => a.map((x) => ({ h: x.href, t: (x.innerText || x.getAttribute('aria-label') || x.title || '').trim(), vis: !!x.offsetParent || !!x.getClientRects().length })));
      for (const l of links) {
        if (!l.t && l.vis && !/^javascript/.test(l.h)) out.emptyLinks.push(`${u} → ${l.h}`);
        if (l.h.startsWith(BASE)) { const k = l.h.split('#')[0]; if (!linkSeen.has(k)) linkSeen.set(k, u); }
      }
      out.counts.links += links.length;
      // details
      const nd = await p.$$eval('details', (d) => { d.forEach((x) => (x.open = true)); return d.length; });
      out.counts.details += nd;
      // buttons: click each visible one, see if anything changes
      const n = await p.$$eval('button', (a) => a.length);
      for (let i = 0; i < n; i++) {
        const info = await p.evaluate((i) => { const bt = document.querySelectorAll('button')[i]; if (!bt) return null; const r = bt.getBoundingClientRect(); return { t: (bt.innerText || bt.getAttribute('aria-label') || '').trim().slice(0, 40), vis: !!(r.width && r.height) && getComputedStyle(bt).visibility !== 'hidden' && !bt.closest('[hidden]'), skip: /איפוס|reset|מחיק|delete|log ?out|התנתק|יציאה|Sign out|ביטלתי|Cancelled/i.test(bt.innerText || '') || bt.type === 'submit' }; }, i);
        if (!info || !info.vis || info.skip) continue;
        const before = await p.evaluate(() => document.body.innerHTML.length + '|' + location.href + '|' + JSON.stringify(localStorage) + '|' + [...document.querySelectorAll('[aria-pressed],[aria-selected],[aria-expanded],details')].map((e) => e.getAttribute('aria-pressed') + e.getAttribute('aria-selected') + e.getAttribute('aria-expanded') + e.open).join(''));
        try { await p.evaluate((i) => document.querySelectorAll('button')[i].click(), i); } catch {}
        await p.waitForTimeout(120);
        if (!p.url().startsWith(BASE + u.split('#')[0])) { await p.goto(BASE + u, { waitUntil: 'networkidle' }); continue; }
        const after = await p.evaluate(() => document.body.innerHTML.length + '|' + location.href + '|' + JSON.stringify(localStorage) + '|' + [...document.querySelectorAll('[aria-pressed],[aria-selected],[aria-expanded],details')].map((e) => e.getAttribute('aria-pressed') + e.getAttribute('aria-selected') + e.getAttribute('aria-expanded') + e.open).join(''));
        out.counts.buttons++;
        if (before === after) out.dead.push(`${lang} ${w} ${trip ? 'trip' : 'clean'} ${u} button "${info.t}"`);
      }
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (ov > 1) out.overflow.push(`${lang} ${w} ${trip ? 'trip' : 'clean'} ${u} +${ov}px (after clicking)`);
    }
    await ctx.close();
  }
  // follow every internal link once
  const lp = await (await b.newContext()).newPage();
  for (const [k, from] of linkSeen) {
    const r = await lp.goto(k, { waitUntil: 'domcontentloaded' }).catch(() => null);
    if (!r || r.status() >= 400) out.broken.push(`${k.replace(BASE, '')} (from ${from}) → ${r ? r.status() : 'fail'}`);
  }
  out.counts.internalLinks = linkSeen.size;
  fs.writeFileSync('/tmp/audit/clickall.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.counts), '\nerrors', out.errors.length, 'dead', out.dead.length, 'broken', out.broken.length, 'overflow', out.overflow.length, 'emptyLinks', out.emptyLinks.length);
  await b.close();
})();
