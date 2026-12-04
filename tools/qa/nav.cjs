// Navigation on the day plans, all 7 cities:
// 1) "whole day in Google Maps" links: no place repeated back to back, origin never equals destination, single place opens the place
// 2) the open day is kept in the address (refresh / shared link opens the same day)
// 3) the day map shows a stop list with map links when the map can't load (tiles blocked)
// 4) a booked hotel becomes the route's starting point
const { chromium } = require('playwright');
const CITIES = ['bj', 'gz', 'gl', 'ys', 'ckg', 'zjj', 'sh'];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const lang of ['he', 'en']) for (const c of CITIES) {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    await p.goto(`http://localhost:4321/${lang}/trip/${c}/`, { waitUntil: 'networkidle' });
    const links = await p.$$eval('a.dayroute', (a) => a.map((x) => ({ t: x.textContent.trim(), h: x.href })));
    for (const l of links) {
      const u = new URL(l.h), q = u.searchParams;
      const pts = [q.get('origin'), ...(q.get('waypoints') || '').split('|').filter(Boolean), q.get('destination')].filter(Boolean);
      const rep = pts.some((x, i) => i && x === pts[i - 1]);
      const same = q.get('origin') && q.get('origin') === q.get('destination');
      if (rep || same) { bad++; console.log('BAD', lang, c, l.t, l.h); }
      if (lang === 'he') console.log(c, '|', l.t, '|', u.pathname.split('/').pop(), pts.join(' > ') || q.get('query'));
    }
    await p.close();
  }
  // 2) day kept in the address
  {
    const p = await b.newPage({ viewport: { width: 390, height: 900 } });
    await p.goto('http://localhost:4321/he/trip/bj/', { waitUntil: 'networkidle' });
    await p.click('[role=tab][data-day="d1"]');
    await p.reload({ waitUntil: 'networkidle' });
    const sel = await p.$eval('[role=tab][aria-selected=true]', (e) => e.dataset.day);
    console.log('hash after click', p.url().split('#')[1], '| open after reload', sel); if (sel !== 'd1') bad++;
    await p.close();
  }
  // 2b) switching language keeps the open day
  {
    const p = await b.newPage({ viewport: { width: 390, height: 900 } });
    await p.goto('http://localhost:4321/he/trip/ys/', { waitUntil: 'networkidle' });
    await p.click('[role=tab][data-day="d2"]');
    await p.click('.lang-switch a[data-lang="en"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
    const sel = await p.$eval('[role=tab][aria-selected=true]', (e) => e.dataset.day);
    console.log('after switching to English:', p.url().replace('http://localhost:4321', ''), '| open', sel); if (sel !== 'd2') bad++;
    await p.close();
  }
  // 3) map fallback with the tiles blocked, phone
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, deviceScaleFactor: 2 });
    await ctx.route(/openfreemap\.org/, (r) => r.abort());
    const p = await ctx.newPage();
    await p.goto('http://localhost:4321/he/trip/bj/#d1', { waitUntil: 'networkidle' });
    const vis = await p.$$eval('.dmbtn', (a) => a.findIndex((x) => x.offsetParent));
    await (await p.$$('.dmbtn'))[vis].click();
    await p.waitForSelector('.dmf', { timeout: 15000 }).catch(() => null);
    const n = await p.$$eval('.dmf li', (a) => a.length);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log('fallback list items', n, 'overflow', ov); if (!n || ov) bad++;
    const box = await p.$('.dmap[data-fallback]'); if (box) await box.screenshot({ path: '/tmp/shots/nav_fallback_390.png' });
    await ctx.close();
  }
  // 4) booked hotel = start of the route
  {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    await p.addInitScript(() => { localStorage.setItem('dc-trip', JSON.stringify({ route: 'B', start: '2027-08-20' })); });
    await p.goto('http://localhost:4321/he/trip/bj/#d1', { waitUntil: 'networkidle' });
    await p.locator('.hbk:visible').first().click(); await p.waitForTimeout(300);
    const o = await p.$$eval('a.dayroute[data-from]', (a) => a.map((x) => new URL(x.href).searchParams.get('origin')));
    console.log('origins with a booked hotel', o.slice(0, 3)); if (!o[0]) bad++;
    await p.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'nav OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
