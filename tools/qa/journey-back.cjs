// Returning visitor, desktop 1280: saved trip (route C, 12 nights, winter dates), some bookings marked, a note, a booked hotel.
// Comes back to the home page, continues, opens a day on the road, switches language, checks bookings and calendar.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  await ctx.addInitScript(() => { if (sessionStorage.getItem('x')) return; sessionStorage.setItem('x', '1');
    localStorage.setItem('dc-trip', JSON.stringify({ route: 'C', len: 12, start: '2027-01-15' }));
    localStorage.setItem('dc-book', JSON.stringify({ fl_intl: { s: 2, note: 'אל על LY81, אישור 7XK2' }, visa: { s: 1 } })); });
  await ctx.route(/^(?!http:\/\/localhost)/, (r) => r.abort());
  const p = await ctx.newPage();
  const log = [];
  const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/audit/back_${n}.png` }); log.push(n + ' ' + p.url().replace('http://localhost:4321', '')); };
  await p.goto('http://localhost:4321/he/', { waitUntil: 'networkidle' }); await shot('01_home');
  const cont = p.locator('a', { hasText: /להמשיך|המשך/ }).first(); log.push('continue link: ' + (await cont.count() ? await cont.innerText() : 'none'));
  await p.goto('http://localhost:4321/he/trip/', { waitUntil: 'networkidle' }); await shot('02_trip');
  await p.evaluate(() => scrollBy(0, 800)); await shot('03_trip_scroll');
  await p.goto('http://localhost:4321/he/trip/#book', { waitUntil: 'networkidle' }); await shot('04_book');
  await p.goto('http://localhost:4321/he/trip/ys/#d2', { waitUntil: 'networkidle' }); await shot('05_ys_d2');
  await p.evaluate(() => scrollBy(0, 800)); await shot('06_ys_d2_scroll');
  await p.evaluate(() => scrollBy(0, 800)); await shot('07_ys_d2_scroll2');
  // mark the hotel here as booked
  const hb = p.locator('.hbk:visible').first(); if (await hb.count()) { await hb.scrollIntoViewIfNeeded(); await hb.click(); await shot('08_hotel_booked'); }
  await p.goto('http://localhost:4321/he/trip/ys/#d1', { waitUntil: 'networkidle' }); await shot('09_ys_d1_with_hotel');
  await p.click('.lang-switch a[data-lang="en"]'); await p.waitForLoadState('networkidle'); await shot('10_en_same_day');
  await p.goto('http://localhost:4321/he/trip/gl/', { waitUntil: 'networkidle' }); await shot('11_gl');
  await p.goto('http://localhost:4321/he/trip/sh/#d1', { waitUntil: 'networkidle' }); await shot('12_sh_d1');
  await p.evaluate(() => scrollBy(0, 800)); await shot('13_sh_d1_scroll');
  // calendar
  await p.goto('http://localhost:4321/he/trip/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { const d = document.getElementById('calX'); d.open = true; d.scrollIntoView(); }); await shot('14_calendar');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#icsBtn')]);
  const fs = require('fs'); const ics = fs.readFileSync(await dl.path(), 'utf8');
  log.push('ics events: ' + (ics.match(/BEGIN:VEVENT/g) || []).length + ' | ✓ titles: ' + (ics.match(/SUMMARY:✓[^\r\n]*/g) || []).join(' ; '));
  console.log(log.join('\n'));
  await b.close();
})();
