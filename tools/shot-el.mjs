// One element, enlarged: node tools/shot-el.mjs /path/ selector out.png [light|dark] [width]
import { chromium } from 'playwright';
const [path, sel, out, scheme = 'light', width = '1200'] = process.argv.slice(2);
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage({ viewport: { width: +width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2, timezoneId: process.env.TZID || 'America/Chicago', locale: 'en-US' });
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto((process.env.BASE || 'http://127.0.0.1:8377') + path, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.locator(sel).first().screenshot({ path: out });
await b.close();
