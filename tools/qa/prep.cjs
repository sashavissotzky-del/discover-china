// Preparations page in time order: checks before the trip, forms (before the flight, after landing), apps. 390/1280, he/en
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const [w, lang, dark] of [[1280, 'he', 0], [390, 'he', 1], [390, 'en', 0]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
    await p.goto(`http://localhost:4321/${lang}/prep/`, { waitUntil: 'networkidle' });
    const order = await p.$$eval('main h2', (a) => a.map((h) => h.textContent.trim()));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await p.screenshot({ path: `/tmp/shots/prep_${w}_${lang}.png` });
    console.log(w, lang, 'ov', ov, '|', order.join(' → '));
    await p.close();
  }
  await b.close();
})();
