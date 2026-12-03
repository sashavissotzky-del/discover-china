// Yangshuo day 2 (raft): the booking line links to Trip.com; Bookings tab says the same and is due 3 days before
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const [w, lang] of [[1280, 'he'], [390, 'he'], [390, 'en']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.addInitScript(() => localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })));
    await p.goto(`http://localhost:4321/${lang}/trip/ys/#d2`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    const a = await p.$$eval('a.blink', (x) => x.filter((e) => e.offsetParent).map((e) => e.textContent.trim().slice(0, 60) + ' -> ' + e.href.slice(0, 60)));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await p.screenshot({ path: `/tmp/shots/raft_day_${w}_${lang}.png`, fullPage: false });
    await p.goto(`http://localhost:4321/${lang}/trip/#book`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    const row = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && /Yulong/.test(e.innerText)).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).sort((x, y) => x.length - y.length).filter((t) => t.length > 40)[0]);
    console.log(w, lang, 'ov', ov, '\n links', a, '\n bookings', row);
    await p.close();
  }
  await b.close();
})();
