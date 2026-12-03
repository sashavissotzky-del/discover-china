// Home page: hero and experience cards at 390/1280, light/dark, he/en; horizontal overflow
const { chromium } = require('playwright');
const tag = process.argv[2] || 'now';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const [w, dark, lang] of [[1280, 0, 'he'], [390, 0, 'he'], [1280, 1, 'en'], [390, 1, 'he']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
    await p.goto(`http://localhost:4321/${lang}/`, { waitUntil: 'networkidle' });
    await p.$$eval('img', (a) => a.forEach((i) => (i.loading = 'eager'))); await p.waitForTimeout(800);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await (await p.$('.hero')).screenshot({ path: `/tmp/shots/home_hero_${tag}_${w}_${dark}_${lang}.png` });
    await (await p.$('.exp')).screenshot({ path: `/tmp/shots/home_exp_${tag}_${w}_${dark}_${lang}.png` });
    console.log(w, dark, lang, 'overflow', ov, 'walk link', await p.$$eval('.ewalk', (a) => a.map((x) => x.getAttribute('href'))));
    await p.close();
  }
  await b.close();
})();
