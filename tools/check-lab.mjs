// Browser checks for the time lab (/lab/ and every experiment in src/lab/pages.mjs).
// Run by tools/check.mjs, or alone while working on one experiment:
//   node tools/check-lab.mjs [slug ...]      (needs the site served; BASE as in check.mjs)
// Each experiment's own assertions live in tools/lab-checks/<slug>.mjs, which exports
//   default async function ({ open, ok, browser, BASE, phone }) { ... }
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAB } from '../src/lab/pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const LAB_PATHS = ['/lab/', ...LAB.map((t) => `/lab/${t.slug}/`)];

/** Run the lab checks with the helpers check.mjs already has. */
export default async function labChecks({ browser, open, ok, BASE, only = [] }) {
  const slugs = LAB.map((t) => t.slug).filter((s) => !only.length || only.includes(s));
  // Every page: one h1, a "how this works" and sources, and something readable without scripts.
  for (const path of only.length ? slugs.map((s) => `/lab/${s}/`) : LAB_PATHS) {
    const p = await open(path);
    ok(`${path} has one h1 and no mailto links`, await p.locator('h1').count() === 1 && await p.locator('a[href^="mailto:"]').count() === 0);
    if (path !== '/lab/') ok(`${path} explains itself and lists sources`, await p.locator('#how').count() === 1 && await p.locator('.lab-sources li').count() >= 1);
    // Every control the page offers can be reached with Tab, and has a name.
    const unnamed = await p.evaluate(() => [...document.querySelectorAll('main input, main select, main button, main [tabindex="0"]')]
      .filter((el) => !el.closest('[hidden]') && !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.labels?.length || el.textContent.trim() || el.title))
      .map((el) => el.id || el.outerHTML.slice(0, 60)));
    ok(`${path} every control has an accessible name`, unnamed.length === 0, unnamed.join(', '));
    await p.close();
  }
  // Without JavaScript the page still says what it is.
  const bare = await browser.newContext({ javaScriptEnabled: false });
  for (const path of only.length ? slugs.map((s) => `/lab/${s}/`) : LAB_PATHS) {
    const p = await bare.newPage();
    await p.goto(BASE + path, { waitUntil: 'load' });
    const words = (await p.locator('main').innerText()).split(/\s+/).length;
    ok(`${path} reads without JavaScript (${words} words)`, words > 150);
    await p.close();
  }
  await bare.close();
  for (const slug of slugs) {
    const f = join(HERE, 'lab-checks', `${slug}.mjs`);
    if (!existsSync(f)) { ok(`/lab/${slug}/ has its own checks`, false, `missing tools/lab-checks/${slug}.mjs`); continue; }
    try { await (await import(f)).default({ browser, open, ok, BASE }); } catch (e) { ok(`/lab/${slug}/ checks ran`, false, e.message); }
  }
}

// Standalone: node tools/check-lab.mjs [slug ...]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { chromium } = await import('playwright');
  const BASE = process.env.BASE || 'http://localhost:8377';
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Chicago', locale: 'en-US' });
  const results = [], errors = [];
  const ok = (name, cond, extra = '') => results.push([!!cond, name, extra]);
  const open = async (path, context = ctx) => {
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`${path}: ${m.text()}`); });
    await p.goto(BASE + path, { waitUntil: 'networkidle' });
    return p;
  };
  await labChecks({ browser, open, ok, BASE, only: process.argv.slice(2) });
  await browser.close();
  ok('no console or page errors', errors.length === 0, errors.join(' | '));
  for (const [pass, name, extra] of results) console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass || !extra ? '' : `  [${extra}]`}`);
  const failed = results.filter((r) => !r[0]).length;
  console.log(`${results.length - failed} of ${results.length} lab checks passed`);
  process.exit(failed ? 1 : 0);
}
