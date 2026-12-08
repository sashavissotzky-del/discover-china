// "Day by day" on My trip, and that every place shows the same dates: change the landing date (input, ±week) and the length,
// then check the day strip, the city cards, the calendar, the home countdown, the city page and the routes page agree.
// Also: a booking marked in the Bookings tab shows inside its day. Phone 390 and desktop 1280, he and en.
const { chromium } = require('playwright');
const B = 'http://localhost:4321';
const DAY = 86400000;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const dm = (t) => { const d = new Date(t); return `${d.getUTCDate()}.${d.getUTCMonth() + 1}`; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0; const fail = (m) => { bad++; console.log('  ✗', m); };
  for (const lang of ['he', 'en']) for (const w of [390, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${B}/${lang}/trip/`, { waitUntil: 'networkidle' });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('dc-trip', JSON.stringify({ route: 'C', start: '2027-08-20' })); localStorage.setItem('dc-len', '12'); });
    await p.reload({ waitUntil: 'networkidle' });
    const check = async (start, len, tag) => {
      const nights = await p.evaluate(() => [...document.querySelectorAll('#cityRow .nn')].reduce((a, e) => a + Number(e.textContent), 0));
      const pills = await p.$$eval('#dbdPills .dp b', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ')));
      if (nights !== Number(len)) fail(`${tag}: city row nights ${nights} ≠ ${len}`);
      if (pills.length !== Number(len) + 1) fail(`${tag}: ${pills.length} day pills for ${len} nights`);
      if (!pills[0].includes(dm(parse(start)))) fail(`${tag}: day 1 pill "${pills[0]}" ≠ ${dm(parse(start))}`);
      const last = dm(parse(start) + Number(len) * DAY);
      if (!pills[pills.length - 1].includes(last)) fail(`${tag}: last pill "${pills[pills.length - 1]}" ≠ ${last}`);
      const tl = await p.$eval('#timeline', (e) => e.innerText);
      if (!tl.includes(dm(parse(start)))) fail(`${tag}: city cards don't show ${dm(parse(start))}`);
      const cal = await p.$eval('#calRange', (e) => e.textContent);
      if (!cal) fail(`${tag}: calendar range empty`);
      // each city card's dates = the day pills of that city
      const cards = await p.$$eval('#timeline li', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ')));
      const pillCity = await p.$$eval('#dbdPills .dp', (x) => x.map((e) => [e.querySelector('b').textContent, e.querySelector('span').textContent]));
      let off = 0;
      const stops = await p.evaluate(() => { const r = JSON.parse(document.getElementById('tripData').textContent).routes.find((x) => x.id === 'C'); return localStorage.getItem('dc-len') === '14' ? r.s14 : r.s12; });
      stops.forEach(([c, n], i) => {
        const a = dm(parse(start) + off * DAY), z = dm(parse(start) + (off + n) * DAY);
        if (!cards[i] || !cards[i].includes(a) || !cards[i].includes(z)) fail(`${tag}: city card ${i + 1} "${(cards[i] || '').slice(0, 60)}" ≠ ${a}–${z}`);
        if (!pillCity[off][0].includes(a)) fail(`${tag}: pill ${off + 1} "${pillCity[off][0]}" should start city ${c} on ${a}`);
        off += n;
      });
    };
    await check('2027-08-20', '12', `${lang}/${w} start`);
    // with a date set the settings are one line: check it, then open them
    const line = await p.$eval('#setLine', (e) => (e.hidden ? '' : e.innerText));
    if (!line.includes('20.8') || !line.includes('1.9') || !line.includes('12')) fail(`${lang}/${w}: settings line "${line}"`);
    await p.click('#setCh'); await p.waitForTimeout(100);
    await p.click('.wk[data-wk="7"]'); await p.waitForTimeout(150);
    await check('2027-08-27', '12', `${lang}/${w} +week`);
    await p.click('.settings .seg button[data-len="14"]'); await p.waitForTimeout(150);
    await check('2027-08-27', '14', `${lang}/${w} 14 nights`);
    await p.fill('#startIn', '2027-09-03'); await p.dispatchEvent('#startIn', 'change'); await p.waitForTimeout(150);
    await check('2027-09-03', '14', `${lang}/${w} typed date`);
    // a booking marked in the Bookings tab shows in its day
    await p.click('.mtabs [data-tab="book"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('dc-book') || '{}'); st.fl_intl = { s: 2, conf: 'TEST123' }; localStorage.setItem('dc-book', JSON.stringify(st)); });
    await p.click('.mtabs [data-tab="route"]'); await p.waitForTimeout(200);
    await p.click('#dbdPills [data-dbd="0"]');
    const d1 = await p.$eval('#dbdBody', (e) => e.innerText);
    if (!d1.includes('TEST123')) fail(`${lang}/${w}: booking confirmation not shown on day 1`);
    // every day renders
    const n = await p.$$eval('#dbdPills .dp', (x) => x.length);
    for (let i = 0; i < n; i++) {
      await p.click(`#dbdPills [data-dbd="${i}"]`);
      const t = await p.$eval('#dbdBody', (e) => ({ h: e.querySelector('h3')?.textContent || '', rows: e.querySelectorAll('.st,.free').length, over: e.scrollWidth > e.clientWidth + 1 }));
      if (!t.h || !t.rows) fail(`${lang}/${w}: day ${i + 1} empty`);
      if (t.over) fail(`${lang}/${w}: day ${i + 1} overflows`);
    }
    const pageOver = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    if (pageOver) fail(`${lang}/${w}: page scrolls sideways`);
    // other pages agree: home countdown, city page first day, routes page return date
    await p.goto(`${B}/${lang}/`, { waitUntil: 'networkidle' });
    const ring = await p.$eval('#hxRing', (e) => (e.hidden ? '' : e.querySelector('b').textContent));
    const t0 = new Date(); const today = Date.UTC(t0.getFullYear(), t0.getMonth(), t0.getDate());
    const want = String(Math.round((parse('2027-09-03') - today) / DAY));
    if (ring !== want) fail(`${lang}: home countdown ${ring} ≠ ${want}`);
    await p.goto(`${B}/${lang}/trip/bj/`, { waitUntil: 'networkidle' });
    const bjd = await p.$eval('.dtab[aria-selected="true"], .dtab', (e) => e.innerText);
    if (!bjd.includes(dm(parse('2027-09-03')))) fail(`${lang}: Beijing day 1 tab "${bjd.replace(/\s+/g, ' ')}" ≠ 3.9`);
    await p.goto(`${B}/${lang}/routes/#C`, { waitUntil: 'networkidle' });
    await p.click('.seg button[data-len="12"]');
    const ask = await p.$eval('.lenask p', (e) => e.textContent);
    if (!ask.includes(dm(parse('2027-09-03') + 14 * DAY)) || !ask.includes(dm(parse('2027-09-03') + 12 * DAY))) fail(`${lang}: routes return dates "${ask}"`);
    if (errs.length) fail(`${lang}/${w}: ${errs.join(' | ')}`);
    console.log(lang, w, 'checked');
    await p.close();
  }
  await b.close();
  console.log(bad ? `dbd: ${bad} FAILED` : 'dbd: all synced');
  process.exit(bad ? 1 : 0);
})();
