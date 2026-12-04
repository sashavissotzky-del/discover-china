// Home page "your trip" card for a returning visitor, phone 390, he/en:
// no trip (no card) · route without date · upcoming trip (countdown, next booking, a changed booking, an official update) · during the trip (today's plan) · after the trip
const { chromium } = require('playwright');
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const cases = [
  ['none', null, null],
  ['nodate', { route: 'A', start: null }, null],
  ['soon', { route: 'C', start: day(6) }, 'chg'],
  ['during', { route: 'A', start: day(-3) }, null],
  ['after', { route: 'A', start: day(-40) }, null],
];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let bad = 0;
  for (const lang of ['he', 'en']) for (const [name, trip, extra] of cases) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await p.addInitScript(([trip, extra]) => {
      localStorage.clear();
      if (trip) localStorage.setItem('dc-trip', JSON.stringify(trip));
      if (extra === 'chg') localStorage.setItem('dc-book', JSON.stringify({ ht_bj: { s: 2, w: '1-2', r: 'C', t: 'מלון' } }));
    }, [trip, extra]);
    await p.goto(`http://localhost:4321/${lang}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const b = document.getElementById('myTrip'); return b.hidden ? null : b.innerText.replace(/\n+/g, ' | '); });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    console.log(lang, name.padEnd(7), r);
    if ((name === 'none') !== (r === null)) bad++;
    if (name === 'soon' && (!/⚠/.test(r || '') || !/📢/.test(r || ''))) bad++;
    if (name === 'during' && !/📍/.test(r || '')) bad++;
    if (lang === 'he' && name !== 'none') await (await p.$('#myTrip')).screenshot({ path: `/tmp/shots/hometrip_${name}.png` });
    await p.close();
  }
  console.log(bad ? `FAILED ${bad}` : 'hometrip OK');
  await b.close(); process.exit(bad ? 1 : 0);
})();
