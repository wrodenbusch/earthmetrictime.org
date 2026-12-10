// Browser checks for /lab/birthday/: conversions against published fixed points.
//   Dershowitz & Reingold (1990): R.D. 710347 = 12 Nov 1945 = Julian 30 Oct 1945 = ISO 1945-W46-1
//   = Dhu al-Hijja 6, 1364 AH = Kislev 7, 5706 AM. Islamic epoch R.D. 227015 = Fri 16 July 622 (Julian)
//   = 1 Muharram 1 AH. Saved "French Republican calendar" infobox: 10 Dec 2026 = 30 Kislev 5787
//   = 29 Jumada II 1448 (tabular) = Julian 27 Nov 2026 = JDN 2461385 = 2026-W50-4.
export default async function ({ open, ok }) {
  const p = await open('/lab/birthday/');
  const set = async (d, t = '', z = 'UTC') => {
    await p.locator('#bd-zone').selectOption(z);
    await p.locator('#bd-time').fill(t);
    await p.locator('#bd-date').fill(d);
    await p.waitForTimeout(60);
  };
  const txt = (id) => p.locator(`#${id}`).innerText();

  ok('birthday: worked example shows 4 Frimaire an II for 24 Nov 1793', /Quartidi 4 Frimaire an II/.test(await txt('r-french')), await txt('r-french'));

  await set('1582-10-15');
  ok('birthday: 1582-10-15 Gregorian is Julian 5 October 1582', (await txt('r-julian')) === '5 October 1582', await txt('r-julian'));

  await set('1970-01-01', '00:00', 'UTC');
  ok('birthday: Unix time 0 is JD 2440587.5', (await txt('r-unix')) === '0' && (await txt('r-jd')) === '2440587.50000', `${await txt('r-unix')} ${await txt('r-jd')}`);
  ok('birthday: the EMT stamp of the Unix epoch comes from the core', (await txt('r-emt')) === '1970@003.000' && (await txt('r-mjd')) === 'mjd40587.00000', await txt('r-emt'));
  ok('birthday: Swatch beats at midnight UTC are @041', (await txt('r-beats')) === '@041', await txt('r-beats'));

  await set('1945-11-12');
  ok('birthday: D&R 1990 example, Julian 30 October 1945', (await txt('r-julian')) === '30 October 1945', await txt('r-julian'));
  ok('birthday: D&R 1990 example, ISO 1945-W46-1', (await txt('r-iso')) === '1945-W46-1', await txt('r-iso'));
  ok('birthday: D&R 1990 example, Hebrew 7 Kislev 5706', (await txt('r-hebrew')) === '7 Kislev 5706 AM', await txt('r-hebrew'));
  ok('birthday: D&R 1990 example, Islamic 6 Dhu al-Hijja 1364', (await txt('r-islamic')) === '6 Dhu al-Hijja 1364 AH', await txt('r-islamic'));

  await set('2026-12-10');
  ok('birthday: 10 Dec 2026 is Hebrew 30 Kislev 5787', (await txt('r-hebrew')) === '30 Kislev 5787 AM', await txt('r-hebrew'));
  ok('birthday: 10 Dec 2026 is Islamic (tabular) 29 Jumada II 1448', (await txt('r-islamic')) === '29 Jumada II 1448 AH', await txt('r-islamic'));
  ok('birthday: 10 Dec 2026 is Julian 27 November 2026 and JDN 2 461 385', (await txt('r-julian')) === '27 November 2026' && /2\u2009461\u2009385/.test(await txt('x-jd')), await txt('x-jd'));

  await set('0622-07-19');
  ok('birthday: Islamic epoch, Julian 16 July 622 is 1 Muharram 1 AH', (await txt('r-julian')) === '16 July 0622' && (await txt('r-islamic')) === '1 Muharram 1 AH', `${await txt('r-julian')} ${await txt('r-islamic')}`);

  await set('2027-01-01');
  ok('birthday: ISO week date of 2027-01-01 is 2026-W53-5', (await txt('r-iso')) === '2026-W53-5', await txt('r-iso'));

  await set('1990-05-17', '08:30', 'Europe/London');
  ok('birthday: the date goes into this page’s own address', /\?d=1990-05-17&t=08%3A30&z=Europe%2FLondon$/.test(p.url()), p.url());
  ok('birthday: millidays old are counted', /^\d[\d\u2009]*\.\d{3}$/.test(await txt('bd-age')), await txt('bd-age'));
  ok('birthday: next birthdays are given with weekdays', /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday) /.test(await txt('n-hebrew')) && /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday) /.test(await txt('n-emt')), await txt('n-hebrew'));
  const url = p.url();
  await p.close();

  const q = await open(url.replace(/^https?:\/\/[^/]+/, ''));
  ok('birthday: reloading the link restores the date, time and zone', await q.locator('#bd-date').inputValue() === '1990-05-17' && await q.locator('#bd-time').inputValue() === '08:30' && await q.locator('#bd-zone').inputValue() === 'Europe/London');
  // Keyboard: an example button works from the keyboard.
  await q.locator('[data-example^="1582"]').focus();
  await q.keyboard.press('Enter');
  ok('birthday: example buttons work from the keyboard', await q.locator('#bd-date').inputValue() === '1582-10-15');
  await q.close();
  // Local mean time is honoured to the second: noon in Paris on 24 Nov 1793 was 11:50:39 UTC.
  const lmt = await open('/lab/birthday/?d=1793-11-24&t=12%3A00&z=Europe%2FParis');
  const unix = (await lmt.locator('#r-unix').innerText()).replace(/[^0-9−-]/g, '').replace('−', '-');
  ok('birthday: Paris mean time to the second (Unix −5557205361)', unix === '-5557205361', unix);
  await lmt.close();
}
