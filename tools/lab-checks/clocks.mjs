// /lab/clocks/: one instant, many clocks; changing one updates the others.
export default async function ({ open, ok }) {
  const p = await open('/lab/clocks/');
  const v = (id) => p.locator(`#${id}`).inputValue();
  const t = (id) => p.locator(`#${id}`).innerText();

  await p.locator('#emt-in').fill('500emt');
  ok('clocks: 500emt sets UTC to 12:00:00', await v('utc') === '12:00:00', await v('utc'));
  ok('clocks: 500emt sets Swatch to @541', await t('beat-read') === '@541', await t('beat-read'));
  ok('clocks: 500emt is 13:00 in Paris in winter', (await v('local24')).startsWith('13:00'), await v('local24'));

  await p.locator('#place').selectOption('greenwich');
  await p.locator('#utc').fill('06:00:00');
  ok('clocks: 06:00 UTC at longitude 0 is decimal 2 h 50 min 00 s', await t('fr-read') === '2 h 50 min 00 s', await t('fr-read'));
  ok('clocks: 06:00 UTC is 250emt', await v('emt-in') === '250emt', await v('emt-in'));

  await p.locator('#fr-h').fill('7');
  ok('clocks: decimal 7 h 50 min at Greenwich sets UTC 18:00:00', await v('utc') === '18:00:00', await v('utc'));

  await p.locator('#unix-in').fill('0');
  ok('clocks: Unix 0 shows JD 2440587.5', (await v('jd-in')).startsWith('2440587.5'), await v('jd-in'));
  ok('clocks: Unix 0 shows MJD 40587', (await v('mjd-in')).startsWith('40587.0'), await v('mjd-in'));
  ok('clocks: Unix 0 is the EMT stamp of 1 January 1970', /^1970@003\.00000$/.test(await t('emt-stamp')), await t('emt-stamp'));

  const before = await v('local24');
  await p.locator('#emt-dial .hand').focus();
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  const after = await v('local24');
  ok('clocks: arrow keys on the EMT hand change the 24-hour reading', before !== after, `${before} -> ${after}`);
  ok('clocks: two arrow steps are two millidays (172.8 s)', await v('emt-in') === '002emt', await v('emt-in'));

  // Seasonal hours follow the Sun: sunset in Venice starts Italian hour 0.
  await p.locator('#place').selectOption('venice');
  await p.locator('#date').fill('2026-06-21');
  await p.locator('#seas-slider').fill('12');
  ok('clocks: start of the first night hour is 0:00 Italian time', (await t('ital-read')) === '0:00', await t('ital-read'));
  ok('clocks: a midsummer day hour in Venice is longer than an hour', /day hour lasts (7\d|8\d) min/.test(await t('seas-len')), await t('seas-len'));

  await p.locator('#place').selectOption('tromso');
  await p.locator('#date').fill('2026-12-15');
  ok('clocks: polar night disables seasonal hours', /Polar night/.test(await t('seas-read')) && await p.locator('#seas-slider').isDisabled(), await t('seas-read'));

  await p.locator('#place').selectOption('xian');
  await p.locator('#shi-buttons button').nth(6).click();
  ok('clocks: the 7th double-hour (wǔ) starts at 11:00 local mean time, ke 45.83 of 100', (await t('ke100')).startsWith('45.83'), await t('ke100'));

  await p.locator('#emt-in').fill('5x');
  ok('clocks: a malformed EMT time is refused politely', await p.locator('#emt-in').getAttribute('aria-invalid') === 'true' && (await t('emt-err')).length > 10);
  await p.close();
}
