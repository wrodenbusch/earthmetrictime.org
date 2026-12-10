// Browser checks for /lab/bases/ (run by tools/check-lab.mjs).
export default async function ({ open, ok }) {
  let p = await open('/lab/bases/');
  const text = (id) => p.locator(`#${id}`).innerText();

  // Half the day, set through the EMT box.
  await p.locator('#emt-in').fill('500emt');
  ok('bases: 500emt is hex 8_000', await text('r-16') === '8_000', await text('r-16'));
  ok('bases: 500emt is base 12 6_000 and base 20 A_000', await text('r-12') === '6_000' && await text('r-20') === 'A_000', `${await text('r-12')} ${await text('r-20')}`);
  ok('bases: 500emt is binary 1000000000000000 and 12:00:00 UTC', await text('r-2') === '1000000000000000' && (await text('scrub-out')) === '12:00:00 UTC', await text('r-2'));
  ok('bases: base 60 reads 30·00·00 at noon', await text('r-60') === '30·00·00', await text('r-60'));

  // From midnight, flipping the top lamp is half a day.
  await p.locator('#midnight').click();
  ok('bases: midnight is 000emt', await text('r-10') === '000emt', await text('r-10'));
  await p.locator('.lamp[data-bit="0"]').click();
  ok('bases: top binary lamp from midnight sets 500emt', await text('r-10') === '500emt' && await p.locator('.lamp[data-bit="0"]').getAttribute('aria-pressed') === 'true', await text('r-10'));
  await p.locator('.lamp[data-bit="15"]').press('Enter');
  ok('bases: a lamp works from the keyboard (lowest bit adds 1.318359375 s)', await text('r-2') === '1000000000000001' && await text('scrub-out') === '12:00:01 UTC', await text('r-2'));

  // The slider moves every reading.
  await p.locator('#scrub').focus();
  await p.keyboard.press('Home');
  ok('bases: slider Home goes to midnight', await text('r-16') === '0_000', await text('r-16'));

  // Design: the modern day's smallest unit is one second; adding a level by keyboard.
  ok('bases: 24,60,60 smallest unit is 1 s', (await text('smallest')).replace(/\s+/g, ' ') === '1 s', await text('smallest'));
  await p.locator('#add-level').focus();
  await p.keyboard.press('Enter');
  ok('bases: keyboard adds a fourth level', await p.locator('#levels input').count() === 4 && await p.evaluate(() => document.activeElement.id) === 'level-3');
  ok('bases: 24,60,60,10 is workable, smallest 0.1 s', /^Workable/.test(await text('verdict')) && (await text('smallest')).startsWith('0.1 s'), await text('verdict'));
  ok('bases: design is in the URL', p.url().endsWith('?u=24,60,60,10'), p.url());
  await p.close();

  p = await open('/lab/bases/?u=16,16,16');
  ok('bases: ?u=16,16,16 smallest unit is 21.09375 s', (await p.locator('#smallest').innerText()).startsWith('21.09375 s'), await p.locator('#smallest').innerText());
  await p.locator('[data-preset="12,100"]').click();
  ok('bases: Chinese preset shows the 8⅓ mismatch', (await p.locator('#verdict').innerText()).includes('8⅓'), await p.locator('#verdict').innerText());
  await p.locator('#level-0').fill('7');
  await p.locator('#parallel').uncheck();
  ok('bases: 7 units a day is awkward (repeating)', /^Awkward/.test(await p.locator('#verdict').innerText()) && await p.locator('#smallest .rep').count() === 1, await p.locator('#verdict').innerText());
  await p.close();
}
