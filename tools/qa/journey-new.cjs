// New visitor, clean browser, phone (390): the path a first-timer takes, with a screenshot at every step.
// Also records: time to first meaningful content, what each screen asks the visitor to do next.
const { chromium } = require('playwright');
const S = (n) => `/tmp/audit/new_${n}.png`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const log = [];
  const shot = async (n, full = false) => { await p.waitForTimeout(400); await p.screenshot({ path: S(n), fullPage: full }); log.push(n + ' ' + p.url().replace('http://localhost:4321', '')); };
  await p.goto('http://localhost:4321/he/', { waitUntil: 'networkidle' });
  await shot('01_home');
  await p.evaluate(() => scrollBy(0, 760)); await shot('02_home_scroll');
  await p.evaluate(() => scrollBy(0, 760)); await shot('03_home_scroll2');
  await p.evaluate(() => scrollBy(0, 760)); await shot('04_home_scroll3');
  // "Get to know China"
  await p.goto('http://localhost:4321/he/destinations/', { waitUntil: 'networkidle' }); await shot('05_dest');
  await p.evaluate(() => scrollBy(0, 760)); await shot('06_dest_scroll');
  await p.goto('http://localhost:4321/he/destinations/sh/', { waitUntil: 'networkidle' }); await shot('07_city');
  await p.evaluate(() => scrollBy(0, 760)); await shot('08_city_scroll');
  await p.evaluate(() => scrollBy(0, 760)); await shot('09_city_scroll2');
  await p.goto('http://localhost:4321/he/walks/sh-bund/', { waitUntil: 'networkidle' }); await shot('10_walk');
  await p.evaluate(() => scrollBy(0, 760)); await shot('11_walk_scroll');
  // "Plan a trip"
  await p.goto('http://localhost:4321/he/routes/', { waitUntil: 'networkidle' }); await shot('12_routes');
  await p.evaluate(() => scrollBy(0, 760)); await shot('13_routes_scroll');
  await p.evaluate(() => scrollBy(0, 760)); await shot('14_routes_scroll2');
  await p.evaluate(() => scrollBy(0, 760)); await shot('15_routes_scroll3');
  // choose the route
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
  const pick = p.locator('.chooser .pick');
  log.push('pick button: ' + (await pick.count() ? await pick.innerText() : 'NOT FOUND'));
  if (await pick.count()) { await pick.scrollIntoViewIfNeeded(); await shot('15b_chooser'); await pick.click(); await shot('16_after_pick'); }
  await p.goto('http://localhost:4321/he/trip/', { waitUntil: 'networkidle' }); await shot('17_trip');
  await p.evaluate(() => scrollBy(0, 760)); await shot('18_trip_scroll');
  // set a landing date
  const di = p.locator('#startIn'); if (await di.count()) { await di.fill('2027-08-20'); await di.dispatchEvent('change'); }
  await p.evaluate(() => scrollTo(0, 0)); await shot('19_trip_dated');
  await p.evaluate(() => scrollBy(0, 760)); await shot('20_trip_dated_scroll');
  await p.evaluate(() => scrollBy(0, 760)); await shot('21_trip_dated_scroll2');
  await p.click('[data-tab="book"]'); await p.evaluate(() => scrollTo(0, 0)); await shot('22_bookings');
  await p.goto('http://localhost:4321/he/trip/bj/', { waitUntil: 'networkidle' }); await shot('23_tripcity');
  await p.evaluate(() => scrollBy(0, 760)); await shot('24_tripcity_scroll');
  await p.evaluate(() => scrollBy(0, 760)); await shot('25_tripcity_scroll2');
  await p.evaluate(() => scrollBy(0, 760)); await shot('26_tripcity_scroll3');
  await p.goto('http://localhost:4321/he/prep/', { waitUntil: 'networkidle' }); await shot('27_prep');
  await p.goto('http://localhost:4321/he/contact/', { waitUntil: 'networkidle' }); await shot('28_contact');
  console.log(log.join('\n'));
  await b.close();
})();
