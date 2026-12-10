// /lab/scale/: the converter, jumping, zooming and the age marker.
export default async function ({ open, ok }) {
  const p = await open('/lab/scale/');
  const range = async () => ({ lo: Number(await p.locator('#sc-svg').getAttribute('data-lo')), hi: Number(await p.locator('#sc-svg').getAttribute('data-hi')) });
  await p.locator('#cv-in').fill('86.4 s');
  ok('scale: 86.4 s converts to 1 md', (await p.locator('#cv-md').innerText()) === '1 md', await p.locator('#cv-md').innerText());
  ok('scale: 86.4 s is written 1.00md as an EMT duration', (await p.locator('#cv-emt').innerText()).includes('1.00md'), await p.locator('#cv-emt').innerText());
  await p.locator('#cv-in').fill('1 d');
  ok('scale: 1 d converts to 86,400 s', (await p.locator('#cv-s').innerText()) === '86,400 s', await p.locator('#cv-s').innerText());
  await p.locator('#cv-in').fill('250md');
  ok('scale: an EMT duration 250md is a quarter day', (await p.locator('#cv-d').innerText()) === '0.25 d', await p.locator('#cv-d').innerText());
  await p.locator('#cv-in').fill('3 parsecs');
  ok('scale: an unknown unit is refused politely', await p.locator('#cv-in').getAttribute('aria-invalid') === 'true' && await p.locator('#cv-err').isVisible());
  await p.locator('#cv-in').fill('86.4 s');
  await p.locator('[data-jump="md"]').click();
  let r = await range();
  const md = Math.log10(86.4);
  ok('scale: jumping to the milliday puts it in view', r.lo < md && md < r.hi && r.hi - r.lo <= 4.01, JSON.stringify(r));
  ok('scale: the milliday landmark is drawn inside the frame', await p.locator('#sc-svg g[data-id="md"] text').count() >= 1);
  await p.locator('#sc-all').click();
  const before = await range();
  await p.locator('#sc-in').click();
  r = await range();
  ok('scale: zoom in narrows the range', r.hi - r.lo < before.hi - before.lo - 0.5, `${before.hi - before.lo} -> ${r.hi - r.lo}`);
  await p.locator('#sc-frame').focus();
  const k0 = await range();
  await p.keyboard.press('ArrowRight');
  const k1 = await range();
  await p.keyboard.press('-');
  const k2 = await range();
  ok('scale: arrow keys pan and minus zooms out', k1.lo > k0.lo && k2.hi - k2.lo > k1.hi - k1.lo, JSON.stringify([k0, k1, k2]));
  await p.locator('#sc-all').click();
  await p.locator('#age-in').fill('34');
  ok('scale: an age places a marker', await p.locator('#sc-svg g[data-id="age"] circle').count() === 1);
  ok('scale: 34 years is 12.42 kilodays', (await p.locator('#age-kd').innerText()) === '12.42 kd', await p.locator('#age-kd').innerText());
  await p.close();
}
