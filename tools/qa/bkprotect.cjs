// Marked bookings are protected when the plan changes:
// mark a train and a hotel as booked → move the trip a week → both show under "Needs checking" with the old and new dates,
// the calendar asks to download again, and "I updated the booking" clears it → switch route → items not in the new route
// show under "From your previous route"
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const [w, lang] of [[390, 'he'], [1280, 'en']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true });
    const p = await ctx.newPage();
    await p.addInitScript(() => { if (!localStorage.getItem('dc-trip')) localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: '2027-08-20' })); });
    await p.goto(`http://localhost:4321/${lang}/trip/#book`, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const ids = await p.$$eval('.br[data-id]', (a) => a.map((x) => x.dataset.id));
    const train = ids.find((i) => /^lg_/.test(i));
    await p.evaluate(([t]) => { const st = JSON.parse(localStorage.getItem('dc-book') || '{}'); st[t] = { s: 2 }; st.ht_gz = { s: 2, h: 'Test Hotel' }; localStorage.setItem('dc-book', JSON.stringify(st)); localStorage.setItem('dc-ics', 'A|2027-08-20|14'); }, [train]);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(500);   // first render stamps the dates
    await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('dc-trip')); t.start = '2027-08-27'; localStorage.setItem('dc-trip', JSON.stringify(t)); });
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const chk = await p.$$eval('.bgrp', (a) => a.map((g) => g.querySelector('summary').textContent.trim()));
    const msgs = await p.$$eval('.bchg .chgp', (a) => a.map((x) => x.textContent));
    const next = await p.$eval('#nextTxt', (e) => e.textContent);
    console.log(w, lang, 'groups:', chk.slice(0, 3).join(' | '), '\n  ', msgs.join('\n   '), '\n   next:', next);
    if (msgs.length !== 2) bad++;
    await p.screenshot({ path: `/tmp/shots/bkchg_${w}_${lang}.png`, fullPage: false });
    await p.click('[data-tab="route"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { const d = document.getElementById('calX'); if (d) d.open = true; });
    const reload = await p.$eval('#calReload', (e) => !e.hidden); console.log('   calendar asks to download again:', reload); if (!reload) bad++;
    await p.click('[data-tab="book"]'); await p.waitForTimeout(200);
    await p.locator('.chgok[data-ok]').first().click(); await p.waitForTimeout(200);
    const left = await p.$$eval('.bchg:not(.bprev)', (a) => a.length); console.log('   after "I updated" one:', left); if (left !== 1) bad++;
    await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('dc-trip')); t.route = 'E'; localStorage.setItem('dc-trip', JSON.stringify(t)); });
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const prev = await p.$$eval('.bprev .chgp', (a) => a.map((x) => x.textContent));
    console.log('   after switching to E, previous route:', prev);
    if (!prev.length) bad++;
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (ov) bad++;
    await p.screenshot({ path: `/tmp/shots/bkprev_${w}_${lang}.png` });
    await ctx.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'bkprotect OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
