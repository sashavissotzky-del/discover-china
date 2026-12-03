// Bookings tab, deadline view: in progress first, then late / next 60 days, then one folded group per month, booked last
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const [w, lang, start] of [[1280, 'he', '2027-08-20'], [390, 'he', '2027-02-10'], [390, 'en', '2027-08-20']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.addInitScript((s) => { localStorage.setItem('dc-trip', JSON.stringify({ route: 'A', len: 14, start: s })); }, start);
    await p.goto(`http://localhost:4321/${lang}/trip/#book`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    // mark the last item "in progress" and reload: it must move to the top group
    const id = await p.$$eval('.bgrp .br', (a) => a[a.length - 1].dataset.id);
    await p.evaluate((id) => { const st = JSON.parse(localStorage.getItem('dc-book') || '{}'); st[id] = { s: 1 }; localStorage.setItem('dc-book', JSON.stringify(st)); }, id);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    const first = await p.$eval('.bgrp .br', (e) => e.dataset.id); if (first !== id) bad++;
    const g = await p.$$eval('.bgrp', (a) => a.map((d) => (d.open ? '▾ ' : '▸ ') + d.querySelector('summary').textContent.trim()));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const total = await p.$$eval('.bgrp .br', (a) => a.length);
    console.log(w, lang, start, 'items', total, 'ov', ov, '\n  ' + g.join('\n  '));
    if (ov || !g.length) bad++;
    await p.screenshot({ path: `/tmp/shots/bk_${w}_${lang}.png` });
    await p.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'bkgroups OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
