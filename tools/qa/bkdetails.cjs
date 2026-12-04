// Booking details: once an item is booked, a confirmation number and "free cancellation until" can be typed;
// they show on the row, go into the calendar file, and a free-cancel date within 3 weeks shows on the home page. Phone, he/en
const { chromium } = require('playwright');
const fs = require('fs');
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const lang of ['he', 'en']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
    await ctx.addInitScript((s) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', start: s })); } }, day(40));
    const p = await ctx.newPage();
    await p.goto(`http://localhost:4321/${lang}/trip/#book`, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    await p.click('[data-f="all"]'); await p.waitForTimeout(200);
    const id = await p.$$eval('.br[data-id^="ht_"]', (a) => a[0].dataset.id);
    const row = p.locator(`details.br[data-id="${id}"]`);
    await row.locator('summary').click();
    await row.locator('button[data-set][data-s="2"]').click(); await p.waitForTimeout(200);
    const r2 = p.locator(`details.br[data-id="${id}"]`);
    await r2.locator('input[data-conf]').fill('HX-55821');
    await r2.locator('input[data-fc]').fill(day(5)); await r2.locator('input[data-fc]').dispatchEvent('change'); await p.waitForTimeout(300);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    await p.click('[data-f="all"]'); await p.waitForTimeout(200);
    const sum = await p.$eval(`details.br[data-id="${id}"] summary`, (s) => s.textContent.replace(/\s+/g, " "));
    const ok1 = /HX-55821/.test(sum) && /\d+\.\d+/.test(sum);
    await p.$eval(`details.br[data-id="${id}"]`, (d) => { d.closest('details.bgrp').open = true; d.open = true; d.scrollIntoView({ block: 'center' }); });
    await p.screenshot({ path: `/tmp/shots/bkdet_${lang}.png` });
    // calendar
    await p.click('[data-tab="route"]'); await p.evaluate(() => { document.getElementById('calX').open = true; });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#icsBtn')]);
    const ics = fs.readFileSync(await dl.path(), 'utf8');
    const ok2 = /UID:fc-/.test(ics) && /HX-55821/.test(ics);
    // home
    await p.goto(`http://localhost:4321/${lang}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
    const home = await p.$eval('#myTrip', (e) => e.innerText.replace(/\s+/g, ' '));
    const ok3 = /ביטול חינם|Free cancellation/.test(home);
    if (lang === 'he') await (await p.$('#myTrip')).screenshot({ path: '/tmp/shots/bkdet_home.png' });
    console.log(lang, '| row:', sum.slice(0, 120), '| ics fc+conf:', ok2, '| home 🔓:', ok3);
    if (!ok1 || !ok2 || !ok3) bad++;
    await ctx.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'bkdetails OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
