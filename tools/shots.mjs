// Screenshots of every page at phone and desktop widths in both themes, into .screenshots/.
//   npm run serve   (in another shell)   then   node tools/shots.mjs [filter]
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:8377';
const PAGES = { home: '/', convert: '/convert/', day: '/your-day/', calendar: '/calendar/', read: '/read/', get: '/get/', objections: '/objections/', study: '/study/', how: '/how-it-works/', spec: '/spec/', time: '/time/' };
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const filter = process.argv[2];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errors = [];
for (const [size, viewport] of Object.entries(SIZES)) for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: size === 'phone' ? 2 : 1, timezoneId: 'America/Chicago', locale: 'en-US' });
  for (const [name, path] of Object.entries(PAGES)) {
    if (filter && !`${name}-${size}-${scheme}`.includes(filter)) continue;
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`${name}: failed ${r.url()}`));
    page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) errors.push(`${name}: external request ${r.url()}`); });
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `.screenshots/${name}-${size}-${scheme}.png`, fullPage: process.env.FOLD ? false : true });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no console errors, failed requests or external requests');
