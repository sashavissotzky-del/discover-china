const { chromium } = require('playwright');
const [name, city] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  for (const [dev, vw, mob] of [['ph', 390, true], ['pc', 1280, false]]) {
    const ctx = await b.newContext({ viewport: { width: vw, height: 900 }, isMobile: mob, deviceScaleFactor: mob ? 2 : 1, colorScheme: dev === 'ph' ? 'dark' : 'light' });
    const p = await ctx.newPage();
    await p.goto(`http://localhost:4321/he/destinations/${city}/`, { waitUntil: 'networkidle' });
    const c = p.locator('.pcard').filter({ has: p.getByText(name, { exact: true }) }).first();
    await c.scrollIntoViewIfNeeded(); await c.locator('img').first().evaluate((i) => (i.loading = 'eager'), null, {timeout: 1000}).catch(() => {}); await p.waitForTimeout(800);
    await c.screenshot({ path: `/tmp/shots/card_${dev}.png` });
    console.log(dev, await c.locator('.credit, .cr, figcaption').first().innerText().catch(() => '-'), 'ov', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await ctx.close();
  }
  await b.close();
})();
