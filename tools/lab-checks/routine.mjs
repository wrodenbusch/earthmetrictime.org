// /lab/routine/: a routine on the 24-hour ring and the EMT ring, and the three-city meeting.
export default async function ({ open, ok }) {
  const p = await open('/lab/routine/?z=America%2FChicago&d=2026-01-15');
  await p.locator('[data-preset="office"]').click();
  const sentence = () => p.locator('#rt-sentence').innerText();
  const wakeRow = () => p.locator('#rt-numbers tbody tr', { hasText: 'Wake up' }).first();

  // 1. Wake at 07:00 in Chicago in winter is 541emt; in July the same clock time is 500emt.
  const wakeInput = p.locator('.rt-arc-row.k-sleep input[id^="en-"]');
  await wakeInput.fill('07:00');
  ok('routine: wake 07:00 CST reads 541emt', /wake at 541emt/.test(await sentence()), await sentence());
  ok('routine: the table row for waking reads 541emt', /541emt/.test(await wakeRow().locator('td').nth(1).innerText()), await wakeRow().innerText());
  await p.locator('#rt-summer').click();
  ok('routine: the same wake time in July (CDT) reads 500emt', /wake at 500emt/.test(await sentence()), await sentence());
  ok('routine: the date change is at 7:00 PM in Chicago in July', /7:00 PM/.test(await p.locator('#rt-flip').innerText()), await p.locator('#rt-flip').innerText());
  await p.locator('#rt-winter').click();
  ok('routine: the date change is at 6:00 PM in Chicago in January', /6:00 PM/.test(await p.locator('#rt-flip').innerText()));

  // 2. The meeting at 500emt on a winter date.
  await p.locator('#meet-date').fill('2026-01-15');
  await p.locator('#meet-emt').fill('500emt');
  const people = await p.locator('#rt-people').innerText();
  ok('routine: 500emt is 12:00 PM in London in winter', /London 12:00\s?PM/.test(people), people);
  ok('routine: 500emt is 6:00 AM in Chicago in winter', /Chicago 6:00\s?AM/.test(people), people);
  ok('routine: 500emt is 9:00 PM in Tokyo', /Tokyo 9:00\s?PM/.test(people), people);
  ok('routine: the invitation carries the stamp 2026@017.500', (await p.locator('#inv-stamp code').innerText()) === '2026@017.500', await p.locator('#inv-stamp code').innerText());
  await p.locator('#meet-best').click();
  const best = Number((await p.locator('#meet-emt').inputValue()).slice(0, 3));
  ok('routine: the suggested time falls where all three are awake', (best >= 541 && best < 583) || (best >= 916 && best < 958), String(best));
  await p.locator('#meet-emt').fill('6:25');
  ok('routine: a malformed meeting time is marked invalid', await p.locator('#meet-emt').getAttribute('aria-invalid') === 'true');
  await p.locator('#meet-date').fill('2026-03-20');
  ok('routine: a meeting near a clock change warns about it', /Chicago changes its clocks on 8 March/.test(await p.locator('#inv-dst').innerText()), await p.locator('#inv-dst').innerText());

  // 3. ArrowRight on a handle moves it and changes the EMT numbers.
  const before = await sentence();
  const handle = p.locator('#ring-local [role="slider"][aria-label="Sleep: wake up"]');
  await handle.focus();
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  const after = await sentence();
  ok('routine: arrow keys on a handle move it 15 minutes', (await handle.getAttribute('aria-valuenow')) === String(7 * 60 + 15), await handle.getAttribute('aria-valuenow'));
  ok('routine: moving the handle changes the EMT card', before !== after && /wake at 552emt/.test(after), after);

  // 4. The query string round-trips the routine.
  await p.waitForTimeout(300);
  const url = p.url();
  ok('routine: the address carries the routine on this site only', url.includes('/lab/routine/?') && url.includes('r=sleep.'), url);
  const q = await open(new URL(url).pathname + new URL(url).search);
  ok('routine: opening the link restores the routine', /wake at 552emt/.test(await q.locator('#rt-sentence').innerText()), await q.locator('#rt-sentence').innerText());
  ok('routine: the link restores every activity', await q.locator('.rt-arc-row').count() === await p.locator('.rt-arc-row').count());
  await q.close();

  // Adding and removing an activity.
  const n = await p.locator('.rt-arc-row').count();
  await p.locator('#rt-add-kind').selectOption('custom');
  await p.locator('#rt-add').click();
  ok('routine: adding an activity adds a row and two handles', await p.locator('.rt-arc-row').count() === n + 1 && await p.locator('#ring-local [role="slider"]').count() === 2 * (n + 1));
  await p.locator('.rt-arc-row').last().locator('.rt-del').click();
  ok('routine: removing it takes it away', await p.locator('.rt-arc-row').count() === n);
  await p.evaluate(() => localStorage.removeItem('emt-lab-routine'));
  await p.close();
}
