// Browser checks for /lab/dateline/ (run by tools/check-lab.mjs).
export default async function ({ open, ok }) {
  const p = await open('/lab/dateline/');
  const setRange = async (sel, v) => {
    await p.locator(sel).evaluate((el, val) => { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  };
  await p.locator('#dl-date').fill('2026-12-10');
  await p.locator('#dl-date').dispatchEvent('change');

  // 1. Three dates on the world's clocks from 10:00 to 12:00 UTC; two at 13:00.
  await setRange('#dl-time', 660);
  const at11 = await p.locator('#dl-count').innerText();
  const list11 = await p.locator('#dl-real li').allInnerTexts();
  ok('dateline: at 11:00 UTC three calendar dates are in use', at11 === '3' && /Friday 11 December 2026/.test(list11[0]) && /Wednesday 9 December 2026/.test(list11[2]), `${at11} ${list11.join(' / ')}`);
  await setRange('#dl-time', 780);
  ok('dateline: at 13:00 UTC only two', await p.locator('#dl-count').innerText() === '2');

  // 2. The plane from 179°E to 179°W: date back one day, EMT stamp unchanged.
  await p.locator('#dl-start').selectOption('london');
  await setRange('#dl-lon', 179);
  const d1 = await p.locator('#dl-p-date').innerText(), e1 = await p.locator('#dl-p-emt code').innerText(), c1 = await p.locator('#dl-p-clock').innerText();
  await p.locator('.dl-plane').focus();
  await p.keyboard.press('ArrowRight'); // 180°
  await p.keyboard.press('ArrowRight'); // 179°W
  const pos = await p.locator('#dl-p-pos').innerText();
  const d2 = await p.locator('#dl-p-date').innerText(), e2 = await p.locator('#dl-p-emt code').innerText(), c2 = await p.locator('#dl-p-clock').innerText();
  ok('dateline: crossing from 179°E to 179°W turns the plane’s date back a day, same clock, same EMT stamp',
    pos === '179° W' && d1 === 'Friday 11 December 2026' && d2 === 'Thursday 10 December 2026' && c1 === c2 && e1 === e2 && e1 === '2026@346.541',
    `${pos}: ${d1} ${c1} ${e1} -> ${d2} ${c2} ${e2}`);
  ok('dateline: the ledger counts the crossing', /date line crossed 1 time/.test(await p.locator('#dl-ledger').innerText()));

  // 3. At 00:00 UTC the new UTC date covers zone 0 and everything east of it to the line: 187.5° of 360.
  await setRange('#dl-time', 0);
  const first = p.locator('#dl-legend li').first();
  ok('dateline: at 00:00 UTC the new date covers 52.1% of the Earth (zones 0 to +12)',
    await first.getAttribute('data-share') === '52.1' && /Thursday 10 December 2026/.test(await first.innerText()), await first.innerText());
  // The Sun follows the time: dragging is the same as arrow keys on it.
  await p.locator('.dl-sun').focus();
  await p.keyboard.press('ArrowRight');
  ok('dateline: arrow key on the Sun advances the time 15 minutes', await p.locator('#dl-time-out').innerText() === '00:15 UTC');

  // 4. Flying moves the plane.
  await setRange('#dl-lon', 0);
  const before = await p.locator('.dl-plane').getAttribute('transform');
  await p.locator('[data-fly="1"]').click();
  await p.waitForTimeout(500);
  await p.locator('[data-fly="1"]').click(); // stop
  const after = await p.locator('.dl-plane').getAttribute('transform');
  ok('dateline: "Fly east" moves the plane east', before !== after && /° E$/.test(await p.locator('#dl-p-pos').innerText()), `${before} -> ${after}`);

  // A story sets the scene: Samoa's missing Friday.
  await p.locator('[data-story="samoa"]').click();
  await p.locator('.dl-sun').focus();
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight'); // 10:00 UTC on 29 Dec 2011
  const samoa = await p.locator('#dl-compare').innerText();
  ok('dateline: Samoa jumps from Thursday 29 to Saturday 31 December 2011', /Sat,? 31 Dec 2011/.test(samoa) && /Apia/.test(samoa), samoa.replace(/\s+/g, ' '));
  await p.close();
}
