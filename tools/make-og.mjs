// Draws the social preview (assets/og.png, 1200x630) and the raster icons from the dial itself,
// frozen at the specification's example instant, 2026@346.534.
//   npm run serve   (in another shell)   then   node tools/make-og.mjs
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:8377';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' });
await page.goto(BASE + '/404.html', { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  document.documentElement.dataset.theme = 'dark';
  document.body.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 560px;align-items:center;height:630px;padding:0 20px 0 70px;gap:20px">
      <div>
        <p class="eyebrow" style="font-size:20px;margin:0 0 26px">Earth Metric Time</p>
        <div class="face" style="font-size:210px;margin:0"><span class="dot">.</span><span class="d">5</span><span class="d">3</span><span class="d">4</span></div>
        <p style="font-family:var(--mono);font-size:34px;margin:34px 0 14px">2026@346.534</p>
        <p style="font-size:27px;line-height:1.3;margin:0;color:var(--muted)">One clock and one calendar<br>for the whole Earth.</p>
      </div>
      <svg id="og-dial"></svg>
    </div>`;
  const { createDial, solarDeclination } = await import('/assets/dial.js');
  const dial = createDial(document.getElementById('og-dial'));
  dial.update({ frac: 0.534, decl: solarDeclination(new Date(Date.UTC(2026, 11, 10, 12, 48))), day: 346, yearLength: 371 });
  await document.fonts.ready;
});
await page.waitForTimeout(600);
await page.screenshot({ path: 'assets/og.png' });
for (const size of [180, 512, 48]) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.goto(BASE + '/assets/icon.svg');
  await p.evaluate(() => { const s = document.documentElement; s.setAttribute('width', '100%'); s.setAttribute('height', '100%'); });
  await p.screenshot({ path: `assets/icon-${size}.png`, omitBackground: true });
  await p.close();
}
await browser.close();
console.log('wrote assets/og.png and assets/icon-{48,180,512}.png');
