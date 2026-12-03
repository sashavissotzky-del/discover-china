const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const [dev, vw, mob] of [['pc', 1280, false], ['ph', 390, true], ['wide', 1440, false]]) for (const lang of ['he', 'en']) {
    const ctx = await b.newContext({ viewport: { width: vw, height: 1000 }, isMobile: mob, deviceScaleFactor: mob ? 2 : 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:4321/${lang}/destinations/sh/`, { waitUntil: 'networkidle' });
    // rows: group visible cards by top, report height spread
    const r = await p.evaluate(() => {
      const rows = {}; document.querySelectorAll('.pcard').forEach((c) => { const b = c.getBoundingClientRect(); if (!b.height) return; const k = Math.round(b.top + scrollY); (rows[k] ||= []).push(Math.round(b.height)); });
      const bad = Object.values(rows).filter((h) => Math.max(...h) - Math.min(...h) > 1).length;
      const acts = {}; document.querySelectorAll('.pcard').forEach((c) => { const t = Math.round(c.getBoundingClientRect().top + scrollY); const a = c.querySelector('.acts').getBoundingClientRect(); (acts[t] ||= new Set()).add(Math.round(a.bottom - c.getBoundingClientRect().bottom)); });
      return { rows: Object.keys(rows).length, uneven: bad, actsOff: Object.values(acts).filter((s) => s.size > 1).length };
    });
    const card = p.locator('.pcard').nth(12); await card.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `/tmp/shots/grid_${dev}_${lang}.png` });
    const d = card.locator('.desc'); const h0 = await d.evaluate((e) => e.clientHeight); await d.click(); const h1 = await d.evaluate((e) => e.clientHeight);
    console.log(dev, lang, r, 'desc', h0, '->', h1, errs, 'ov', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await ctx.close();
  }
  await b.close();
})();
