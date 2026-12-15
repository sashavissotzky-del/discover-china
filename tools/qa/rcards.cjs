// Routes page: route cards and the "can't skip" city buttons, 390/1280, light/dark, he/en; compare table; overflow
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const [w, dark, lang] of [[1280, 0, 'he'], [390, 0, 'he'], [1280, 1, 'en'], [390, 1, 'he']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
    await p.goto(`http://localhost:4321/${lang}/routes/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    await p.click('.must-s'); await p.waitForTimeout(150); // the city filter sits in a collapsible (15.12)
    await p.click('.cchips button[data-c="bj"]'); await p.waitForTimeout(200);
    const off = await p.$$eval('.rt.off', (a) => a.map((x) => x.dataset.r).join(''));
    const txt = await p.$eval('#cityFt', (e) => e.textContent);
    await p.click('.cchips button[data-c="gz"]'); await p.waitForTimeout(200);
    const none = await p.$eval('#cityFt', (e) => e.textContent);
    await p.click('#cityFx');
    // Beijing + Yangshuo + Chongqing: the matching routes must be the first two cards, on screen
    for (const c of ['bj', 'ys', 'ckg']) await p.click(`.cchips button[data-c="${c}"]`);
    await p.waitForTimeout(600);
    const firstTwo = await p.$$eval('.rtabs .rt[data-r]', (a) => a.map((x) => ({ r: x.dataset.r, off: x.classList.contains('off'), x: x.getBoundingClientRect() }))
      .sort((m, n) => document.dir === 'rtl' ? n.x.right - m.x.right : m.x.left - n.x.left).slice(0, 2).map((m) => m.r + (m.off ? '(off)' : '') + (m.x.left >= -1 && m.x.right <= innerWidth + 1 ? '' : '(off-screen)')));
    console.log('   first two cards with bj+ys+ckg:', firstTwo.join(' '));
    // On phones a card is 62vw wide (15.12), so only the first card must be fully on screen
    if (firstTwo.some((t) => /off/.test(t)) && w > 800) bad++;
    if (firstTwo[0].includes('off')) bad++;
    await p.click('#cityFx');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (off !== 'A' || ov) bad++;
    await p.click('.cchips button[data-c="bj"]');
    const top = await p.$('.must'); const tabs = await p.$('.rtabs');
    const y0 = (await top.boundingBox()).y - 10, y1 = (await tabs.boundingBox()).y + (await tabs.boundingBox()).height + 40;
    await p.screenshot({ path: `/tmp/shots/rc_${w}_${dark}_${lang}.png`, clip: { x: 0, y: y0, width: w, height: Math.min(y1 - y0, 1400) }, fullPage: true });
    await p.click('.rcmpb'); await p.waitForTimeout(300);
    const t = await p.$('.cmpwrap'); if (t) await t.screenshot({ path: `/tmp/shots/rcmp_${w}_${dark}_${lang}.png` });
    console.log(w, dark, lang, 'dimmed with Beijing:', off, '|', txt, '|', none, '| overflow', ov);
    await p.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'rcards OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
