// Browser checks for /lab/sundial/ (run by tools/check-lab.mjs).
const minutesOf = (s) => { const m = /(\d{1,2}):(\d{2})/.exec(s); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };

export default async function ({ open, ok }) {
  // Solar noon in Chicago on 10 December 2026: the dial reads 12:00 while clocks read 11:43 (USNO: transit 11:43 CST).
  let p = await open('/lab/sundial/?place=chicago&date=2026-12-10&t=09:00');
  await p.locator('#go-noon').click();
  const dialNoon = await p.locator('#r-sundial').innerText(), clockNoon = await p.locator('#r-clock').innerText();
  ok('sundial: Chicago solar noon reads 12:00 on the dial', Math.abs(minutesOf(dialNoon) - 720) <= 1, dialNoon);
  ok('sundial: Chicago solar noon is 11:43 on the clock (USNO almanac)', Math.abs(minutesOf(clockNoon) - 703) <= 1, clockNoon);
  ok('sundial: at solar noon the shadow lies along the noon line', Math.abs(Number(await p.locator('#shadow-line').getAttribute('x2'))) < 0.6,
    await p.locator('#shadow-line').getAttribute('x2'));
  ok('sundial: sunrise and sunset match the almanac (07:07 – 16:19)', (await p.locator('#r-rise').innerText()) === '07:07 – 16:19', await p.locator('#r-rise').innerText());
  // The three causes add up to the clock-minus-dial gap: −16 min 35 s here.
  ok('sundial: the breakdown totals clock minus sundial', (await p.locator('#v-tot').innerText()).startsWith('−16 min'), await p.locator('#v-tot').innerText());

  // The Sun is a keyboard slider: ArrowRight advances time and moves the shadow.
  const before = { t: await p.locator('#time-out').innerText(), x: await p.locator('#shadow-line').getAttribute('x2') };
  await p.locator('.sd-sun').focus();
  await p.keyboard.press('ArrowRight');
  const after = { t: await p.locator('#time-out').innerText(), x: await p.locator('#shadow-line').getAttribute('x2') };
  ok('sundial: ArrowRight on the Sun advances the clock by 5 minutes', minutesOf(after.t) - minutesOf(before.t) === 5, `${before.t} -> ${after.t}`);
  ok('sundial: ...and moves the shadow', before.x !== after.x, `${before.x} -> ${after.x}`);
  ok('sundial: the Sun reports its time to screen readers', /clock time/.test(await p.locator('.sd-sun').getAttribute('aria-valuetext')));

  // Changing the clock time slider changes EMT accordingly: 12:00 CST = 18:00 UTC = 750emt.
  await p.locator('#time').fill('720');
  ok('sundial: 12:00 CST in December is 750emt', (await p.locator('#r-emt [aria-hidden]').textContent()) === '750emt', await p.locator('#r-emt').innerText());
  await p.close();

  // Tromsø in mid-December: polar night.
  p = await open('/lab/sundial/?place=tromso&date=2026-12-15&t=12:00');
  ok('sundial: Tromsø in December reports that the Sun does not rise', /does not rise/.test(await p.locator('#r-rise').innerText()), await p.locator('#r-rise').innerText());
  ok('sundial: ...and the dial casts no shadow', (await p.locator('.sd-shadow').getAttribute('points')) === '');
  await p.close();

  // Madrid in July: the clock is more than two hours ahead of the dial at solar noon.
  p = await open('/lab/sundial/?place=madrid&date=2026-07-15&t=12:00');
  await p.locator('#go-noon').click();
  ok('sundial: Madrid solar noon in July is after 14:00 on the clock', minutesOf(await p.locator('#r-clock').innerText()) > 840, await p.locator('#r-clock').innerText());
  await p.close();
}
