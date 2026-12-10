// Browser checks for /lab/calendar/ (run by tools/check-lab.mjs).
export default async function ({ open, ok }) {
  const p = await open('/lab/calendar/');
  const text = (sel) => p.locator(sel).innerText();
  const preset = async (key) => { await p.locator(`#presets [data-preset="${key}"]`).click(); };

  await preset('gregorian');
  ok('calendar: Gregorian averages 365.2425 days', await text('#mean') === '365.2425', await text('#mean'));
  await preset('julian');
  ok('calendar: Julian averages 365.25 days', await text('#mean') === '365.25', await text('#mean'));
  await preset('iso');
  ok('calendar: ISO week-year (from emt.js) averages 365.2425 days', await text('#mean') === '365.2425', await text('#mean'));
  ok('calendar: preset buttons report their state', await p.locator('#presets [data-preset="iso"]').getAttribute('aria-pressed') === 'true');

  // A custom rule: every 4th year, then every 5th.
  await p.locator('#m').fill('0');
  await p.locator('#k').fill('0');
  await p.locator('#n').fill('4');
  const mean4 = await text('#mean'), drift4 = await p.locator('#drift-end').getAttribute('data-value');
  await p.locator('#n').fill('5');
  const mean5 = await text('#mean'), drift5 = await p.locator('#drift-end').getAttribute('data-value');
  ok('calendar: custom N 4 → 5 changes the mean year and the drift', mean4 === '365.25' && mean5 === '365.2' && drift4 !== drift5, `${mean4} ${mean5} ${drift4} ${drift5}`);
  ok('calendar: editing the rule marks it custom', await p.locator('#presets [aria-pressed="true"]').count() === 0);

  // The span slider moves the end of the line.
  await preset('julian');
  const cx0 = await p.locator('#end-dot').getAttribute('cy');
  const d0 = await p.locator('#drift-end').getAttribute('data-value');
  await p.locator('#span').focus();
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  const d1 = await p.locator('#drift-end').getAttribute('data-value');
  ok('calendar: changing the span changes where the drift line ends', d0 !== d1 && (await text('#span-out')) === '2,000 years', `${d0} ${d1} ${cx0}`);

  // The leap week's swing.
  await preset('iso');
  const swing = Number(await p.locator('#iso-swing').getAttribute('data-spread'));
  ok('calendar: the ISO year start swings by more than 0 and at most 7 days', swing > 0 && swing <= 7, String(swing));
  const eq = Number(await p.locator('#wobble').getAttribute('data-spread'));
  const greg = await (async () => { await preset('gregorian'); return Number(await p.locator('#wobble').getAttribute('data-spread')); })();
  ok('calendar: the equinox wanders over more days in the week-year than in the Gregorian', eq > greg && greg <= 3, `${eq} vs ${greg}`);

  // The model reproduces the bull's "approximately ten days since the Nicene Council".
  await p.locator('button[data-try*="\\"start\\":325"]').click();
  const nicaea = Number(await p.locator('#drift-end').getAttribute('data-value'));
  ok('calendar: Julian drift from 325 to 1582 is about ten days', nicaea > 9 && nicaea < 11, String(nicaea));
  ok('calendar: the year strip shows 25 years', await p.locator('#years li').count() === 25);
  await p.close();
}
