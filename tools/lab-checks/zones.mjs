// /lab/zones/: moving a city's clock moves its sunrise on the clock; EMT shows the UTC fraction.
import { sunTimes } from '../../assets/lab/sun.js';

export default async function ({ open, ok }) {
  const p = await open('/lab/zones/');
  const year = new Date().getUTCFullYear();
  const dec21 = Math.round((Date.UTC(year, 11, 21) - Date.UTC(year, 0, 1)) / 86400000);
  await p.locator('#zn-day').fill(String(dec21));
  const madrid = p.locator('#zn-madrid');
  ok('zones: eight city charts drawn', await p.locator('.zn-city svg.zn-year').count() === 8 && await p.locator('#zn-map .zn-dot').count() === 8);
  const rs0 = await madrid.locator('[data-k="rs"]').innerText();
  const dm0 = Number(await madrid.locator('[data-k="dm"]').getAttribute('data-n'));
  ok('zones: Madrid on 21 December rises at 08:3x on its clock', /^08:3\d – 17:5\d$/.test(rs0), rs0);
  await madrid.locator('[data-k="minus"]').click();
  await madrid.locator('[data-k="minus"]').click();
  await madrid.locator('[data-k="minus"]').click();
  await madrid.locator('[data-k="minus"]').click();
  const rs1 = await madrid.locator('[data-k="rs"]').innerText();
  const dm1 = Number(await madrid.locator('[data-k="dm"]').getAttribute('data-n'));
  ok('zones: Madrid an hour back rises at 07:3x, with fewer dark mornings', /^07:3\d/.test(rs1) && dm1 < dm0, `${rs1} dm ${dm0}->${dm1}`);
  // Keyboard on the map dot moves the clock too.
  await p.locator('#zn-map .zn-dot').first().focus();
  await p.keyboard.press('ArrowUp');
  ok('zones: arrow key on the map dot moves Madrid’s clock by 15 minutes', (await madrid.locator('[data-k="delta"]').innerText()) === '−45 min', await madrid.locator('[data-k="delta"]').innerText());

  // EMT view: sunrise is the UTC fraction of the day.
  await p.locator('#zn-view-emt').click();
  const t = sunTimes(Date.UTC(year, 0, 1 + dec21, 12) + 3.7038 * 240000, 40.4168, -3.7038);
  const frac = (t.rise % 86400000) / 86400000;
  const shown = await madrid.locator('[data-k="rs"]').innerText();
  const m = /^(\d{3})emt/.exec(shown);
  ok('zones: EMT view shows Madrid’s sunrise as the UTC fraction of the day', m && Math.abs(Number(m[1]) / 1000 - frac) <= 0.001, `${shown} vs ${frac.toFixed(4)}`);
  ok('zones: in the EMT view the clock buttons are disabled', await madrid.locator('[data-k="minus"]').isDisabled());

  // A story sets an offset.
  await p.locator('[data-story="portugal"]').click();
  const lis = p.locator('#zn-lisbon');
  ok('zones: the Portugal story puts Lisbon an hour ahead', (await lis.locator('[data-k="delta"]').innerText()) === '+1 h' && /1992/.test(await p.locator('#zn-story').innerText()) && /^08:/.test(await lis.locator('[data-k="rs"]').innerText()),
    await lis.locator('[data-k="rs"]').innerText());
  await p.locator('#zn-reset').click();
  ok('zones: reset puts every clock back', (await lis.locator('[data-k="delta"]').innerText()) === 'as now');
  await p.close();
}
