// Bookings status button: at least 44×44 to tap, and "Undo" restores the previous status. Phone, he/en
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const lang of ['he', 'en']) {
    const p = await b.newPage({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })); localStorage.removeItem('dc-book'); });
    await p.goto(`http://localhost:4321/${lang}/trip/#book`, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    const btn = p.locator('.brc').first();
    const box = await btn.boundingBox();
    const id = await btn.getAttribute('data-cyc');
    await btn.tap(); await p.waitForTimeout(200);
    const after = await p.evaluate((id) => JSON.parse(localStorage.getItem('dc-book'))[id]?.s, id);
    const t = await p.$eval('#bkToast', (e) => (e.hidden ? '' : e.innerText.replace(/\s+/g, ' ')));
    await p.screenshot({ path: `/tmp/shots/bktap_${lang}.png` });
    await p.tap('#bkToastU'); await p.waitForTimeout(200);
    const back = await p.evaluate((id) => JSON.parse(localStorage.getItem('dc-book') || '{}')[id]?.s || 0, id);
    console.log(lang, 'button', Math.round(box.width) + '×' + Math.round(box.height), '| after tap', after, '| toast:', t, '| after undo', back);
    if (box.width < 44 || box.height < 44 || after !== 1 || !t || back !== 0) bad++;
    await p.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'bktap OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
