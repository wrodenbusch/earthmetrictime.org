// Behaviour checks in a real browser. Needs the site served on localhost:
//   npm run serve   (in another shell)   then   node tools/check.mjs
import { chromium } from 'playwright';
import * as emt from '../assets/emt.js';
import labChecks, { LAB_PATHS } from './check-lab.mjs';
const BASE = process.env.BASE || 'http://localhost:8377';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const results = [];
const ok = (name, cond, extra = '') => { results.push([!!cond, name, extra]); };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Chicago', locale: 'en-US', permissions: ['clipboard-read', 'clipboard-write'] });
const errors = [];
const open = async (path) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${path}: ${m.text()}`); });
  await p.goto(BASE + path, { waitUntil: 'networkidle' });
  return p;
};

// Home: the face agrees with the core, and is labelled the way it is spoken.
let p = await open('/');
await p.waitForTimeout(300);
const before = emt.formatClock(emt.fromUnixMs(Date.now()), 3);
const face = await p.locator('#face').innerText();
const after = emt.formatClock(emt.fromUnixMs(Date.now()), 3);
ok('home face shows the current milliday', face.replace(/\s/g, '').startsWith(before) || face.replace(/\s/g, '').startsWith(after), face);
ok('home face is labelled as spoken', /E M T$/.test(await p.locator('#face').getAttribute('aria-label')));
ok('home stamp is a <time> with a datetime, not a link', await p.locator('time#stamp[datetime] code').count() === 1 && await p.locator('a time, a code').count() === 0);
ok('home intro says everyone shares one time', (await p.locator('.calibrate').innerText()).includes('everyone on Earth shares a single sense of time'));
{ // Your day on the worldwide clock (home section)
  const card = (id) => p.locator(`#yd-list [data-id="${id}"]`);
  const emtOf = async (id) => (await card(id).locator('.yd-emt code').getAttribute('data-value'));
  ok('your day: Chicago by default', (await p.locator('#yd-where').innerText()) === 'Chicago' && (await p.locator('#yd-zone').innerText()).includes('UTC−'));
  ok('your day: nine moments and the Sun', await p.locator('#yd-list li').count() === 12 && await p.locator('#yd-svg .yd-ev').count() === 12);
  const rise = await card('sunrise').locator('.yd-local').innerText();
  const rm = /^(\d+):(\d\d)\s*AM$/.exec(rise.trim());
  ok('your day: Chicago sunrise is a plausible morning time', rm && +rm[1] * 60 + +rm[2] >= 300 && +rm[1] * 60 + +rm[2] <= 460, rise);
  const all = await p.locator('#yd-list .yd-emt code').evaluateAll((els) => els.map((e) => e.dataset.value));
  ok('your day: every moment has a three-digit EMT', all.length === 12 && all.every((t) => /^\.\d{3}$/.test(t)), all.join(' '));
  const work = await emtOf('work');
  ok('your day: work at 9:00 in Chicago is .625 (CST) or .583 (CDT)', work === '.625' || work === '.583', work);
  ok('your day: the EMT date changes at 6 or 7 pm in Chicago', /^(6|7):00\s*PM$/.test((await p.locator('#yd-flip').innerText()).trim()));
  await card('work').locator('input').fill('10:00');
  await card('work').locator('input').dispatchEvent('change');
  const work2 = await emtOf('work');
  ok('your day: editing a time updates its EMT', work2 === '.666' || work2 === '.625', work2);
  await p.selectOption('#yd-place', 'Tokyo');
  ok('your day: Tokyo’s date changes at 9 am', (await p.locator('#yd-where').innerText()) === 'Tokyo' && /^9:00\s*AM$/.test((await p.locator('#yd-flip').innerText()).trim()));
  await p.selectOption('#yd-place', 'Longyearbyen');
  ok('your day: polar night is said plainly', /does not (rise|set)/.test(await p.locator('#yd-sun').innerText()) || (await p.locator('#yd-list [data-id="sunrise"]').count()) === 1);
  await p.evaluate(() => localStorage.removeItem('home-day'));
  await p.reload({ waitUntil: 'networkidle' }); // leave the page as a fresh visitor sees it
}
ok('dial drew a year ring with a leap week', await p.locator('#dial .yd').count() === 371 && await p.locator('#dial .yd.today').count() === 1);
{ // 1-based labels and the date in words (SPEC §3a)
  const n = emt.fromUnixNs(emt.fromUnixMs(Date.now())), L = emt.labels(n.weekYear, n.day);
  ok('home: week and quarter counted from 1', (await p.locator('#d-week').innerText()) === (L.leapWeek ? 'the leap week' : `week ${L.isoWeek}`) && (await p.locator('#d-quarter').innerText()) === (L.leapWeek ? 'outside the four quarters' : `Q${L.quarterNumber}`), await p.locator('.derived').innerText());
  ok('home: today in words', (await p.locator('#d-words').innerText()) === emt.words(n.weekYear, n.day, 'quarter'), await p.locator('#d-words').innerText());
  ok('home: the moon as a secondary label', (await p.locator('#d-moon').innerText()) === (L.leapWeek ? '; the leap week is in no moon' : `; moon ${L.moon}, day ${L.dayOfMoon}`), await p.locator('#d-moon').innerText());
}
const t0 = await p.locator('#face').innerText();
await p.waitForTimeout(1900);
ok('the face ticks', t0 !== await p.locator('#face').innerText());
await p.keyboard.press('Tab');
ok('first Tab lands on the skip link', await p.evaluate(() => document.activeElement.className) === 'skip');
await p.locator('.theme-toggle').click();
ok('theme toggle switches and is remembered', await p.evaluate(() => document.documentElement.dataset.theme === localStorage.getItem('theme')));
await p.evaluate(() => localStorage.removeItem('theme'));
await p.close();

// Converter.
p = await open('/convert/?t=2026%40346.534');
ok('shared link fills the stamp', await p.locator('#emt').inputValue() === '2026@346.53400');
ok('shared link fills the local time', await p.locator('#local').inputValue() === '2026-12-10T06:48:57', await p.locator('#local').inputValue());
ok('MJD shown', await p.locator('#o-mjd').innerText() === 'mjd61384.53400');
ok('time alone shown, with its spoken form for screen readers', await p.locator('#o-time').getAttribute('data-value') === '534emt' && await p.locator('#o-time .vh').textContent() === 'five thirty-four E M T' && await p.locator('#o-time [aria-hidden]').textContent() === '534emt');
ok('spoken form', (await p.locator('#o-spoken').innerText()) === 'five thirty-four E-M-T');
ok('converter: display line counts weeks and quarters from 1', (await p.locator('#o-derived').innerText()).startsWith('Thursday · week 50 · Q4'), await p.locator('#o-derived').innerText());
{
  const want = { quarter: 'the 11th Thursday of Q4 2026', season: 'the 11th Thursday of Fall 2026', year: 'the 50th Thursday of 2026', week: 'Thursday of week 50, 2026', moon: 'moon 13, day 11, 2026', day: '2026 day 346' };
  const got = {};
  for (const k of Object.keys(want)) got[k] = await p.locator(`#o-w-${k}`).innerText();
  ok('converter: the date in six written styles, moons included', Object.keys(want).every((k) => got[k] === want[k]), JSON.stringify(got));
}
ok('say it: “the third Monday of Q2 2027” is 2027@105', (await p.locator('#say-stamp code').innerText()) === '2027@105' && (await p.locator('#say-exact').innerText()).startsWith('the 3rd Monday of Q2 2027'), await p.locator('#say-stamp').innerText());
await p.locator('#say').fill('the last Friday of Q4 2026');
ok('say it: “last” counts from the end of the quarter', (await p.locator('#say-stamp code').innerText()) === '2026@361', await p.locator('#say-stamp').innerText());
await p.locator('#say').fill('leap Thursday 2026');
ok('say it: the leap week', (await p.locator('#say-stamp code').innerText()) === '2026@367' && (await p.locator('#say-exact').innerText()) === 'leap Thursday 2026');
await p.locator('#say').fill('the 14th Monday of Q1 2026');
ok('say it: a 14th week is refused', await p.locator('#say-result').isHidden() && (await p.locator('#say-error').innerText()).includes('13 weeks') && await p.locator('#say').getAttribute('aria-invalid') === 'true');
await p.locator('#say').fill('the 1st Monday of Q2 2027');
await p.locator('#say-go').click();
ok('say it: “Show above” moves the converter to that day', (await p.locator('#o-date').innerText()) === '2027@091', await p.locator('#o-date').innerText());
{
  const items = await p.locator('#repeat-out li').allInnerTexts();
  ok('repeat it: next four third Mondays of the quarter', items.length === 4 && items.every((t) => /the 3rd Monday of Q[1-4] -?\d{4}/.test(t)) && (await p.locator('#repeat-days').innerText()).includes('014, 105, 196, 287'), items.join(' | '));
  const first = emt.nextQuarterly(emt.fromUnixMs(Date.now()), 3, 1);
  ok('repeat it: the first is the core’s next one', items[0]?.startsWith(emt.formatStamp(first, 0)), items[0]);
  await p.locator('#repeat').fill('every last Friday of the quarter');
  const last = await p.locator('#repeat-out li').allInnerTexts();
  ok('repeat it: last Friday is the 13th', last.length === 4 && last.every((t) => /the 13th Friday of Q[1-4]/.test(t)), last.join(' | '));
}
await p.locator('#emt').fill('the 11th Thursday of Q4 2026');
ok('the stamp field accepts a date in words', (await p.locator('#o-date').innerText()) === '2026@346', await p.locator('#o-date').innerText());
await p.locator('#emt').fill('2027@000.5');
ok('stamp -> local', (await p.locator('#local').inputValue()).startsWith('2027-01-04T06:00'), await p.locator('#local').inputValue());
ok('share URL uses %40', (await p.locator('#share-url').innerText()).endsWith('/convert/?t=2027%40000.50000') && p.url().endsWith('?t=2027%40000.50000'), p.url());
await p.locator('#local').fill('2027-01-01T00:00:00');
ok('local -> stamp (1 Jan 2027 in Chicago is still week-year 2026)', await p.locator('#emt').inputValue() === '2026@368.25000', await p.locator('#emt').inputValue());
await p.locator('#zone').selectOption('Asia/Tokyo');
ok('zone change re-reads the instant', (await p.locator('#local').inputValue()).startsWith('2027-01-01T15:00'), await p.locator('#local').inputValue());
await p.locator('#emt').fill('2025@364');
ok('invalid stamp is refused politely', (await p.locator('#emt-error').innerText()).length > 10 && await p.locator('#emt').getAttribute('aria-invalid') === 'true');
await p.locator('#emt').fill('mjd61384.534');
ok('MJD accepted', await p.locator('#o-stamp3').innerText() === '2026@346.534');
await p.locator('#emt').fill('250emt');
ok('time alone accepted on the day shown', await p.locator('#o-stamp3').innerText() === '2026@346.250');
await p.locator('[data-copy="o-stamp3"]').click();
ok('copy button copies', await p.evaluate(() => navigator.clipboard.readText()) === '2026@346.250');
await p.locator('#other').fill('2026@346');
ok('gap between two stamps is a duration', await p.locator('#o-gap-d').innerText() === '0.25000d' && await p.locator('#o-gap-md').innerText() === '250.00md' && (await p.locator('#o-gap-old').innerText()) === '6 hours later', await p.locator('#o-gap-d').innerText());
ok('gap in words and centidays (SPEC §3b)', (await p.locator('#o-gap-words').innerText()) === '2.5 deci (2.5 decidays) later' && (await p.locator('#o-gap-cd').innerText()) === '25.000cd', await p.locator('#o-gap-words').innerText());
await p.locator('#other').fill('2027@000');
ok('negative gap', await p.locator('#o-gap-d').innerText() === '-24.75000d' && /earlier$/.test(await p.locator('#o-gap-old').innerText()), await p.locator('#o-gap-d').innerText());
await p.locator('#other').fill('62.5md');
ok('adding a duration to a moment', await p.locator('#o-sum').innerText() === '2026@346.31250' && await p.locator('#gap').isHidden(), await p.locator('#o-sum').innerText());
await p.locator('#other').fill('2cd');
ok('centidays accepted: 2cd added, said “2 centi later”', await p.locator('#o-sum').innerText() === '2026@346.27000' && (await p.locator('#sum-label').innerText()) === '2 centi later', await p.locator('#sum-label').innerText());
await p.locator('#other').fill('-3dd');
ok('decidays accepted: -3dd', await p.locator('#o-sum').innerText() === '2026@345.95000' && (await p.locator('#sum-label').innerText()) === '3 deci earlier', await p.locator('#o-sum').innerText());
await p.locator('#other').fill('1 deciday');
ok('a duration in words is accepted', await p.locator('#o-sum').innerText() === '2026@346.35000' && (await p.locator('#sum-label').innerText()) === '1 deci later', await p.locator('#o-sum').innerText());
await p.locator('#other').fill('2 centis');
ok('a misspelt duration in words is refused', await p.locator('#other').getAttribute('aria-invalid') === 'true' && await p.locator('#sum').isHidden());
await p.locator('#other').fill('-1.5d');
ok('adding a negative duration', await p.locator('#o-sum').innerText() === '2026@344.75000' && (await p.locator('#sum-label').innerText()) === '1.5 days earlier', await p.locator('#o-sum').innerText());
await p.locator('#go-sum').click();
ok('"Go there" moves the converter to the result', await p.locator('#emt').inputValue() === '2026@344.75000');
await p.locator('#other').fill('1 d');
ok('a malformed duration is marked invalid', await p.locator('#other').getAttribute('aria-invalid') === 'true');
await p.locator('#now').click();
ok('back to now clears the query', !p.url().includes('?'));
await p.close();

// Your day.
p = await open('/your-day/');
ok('Chicago verdict', (await p.locator('#verdict').innerText()).includes('6:00 PM'), await p.locator('#verdict').innerText());
await p.locator('[data-zone="Asia/Tokyo"]').click();
ok('Tokyo: changes as work begins, at 9', /9:00 AM, just as your working day begins/.test(await p.locator('#verdict').innerText()), await p.locator('#verdict').innerText());
await p.locator('[data-zone="Europe/London"]').click();
ok('London: asleep', /asleep/.test(await p.locator('#verdict').innerText()));
ok('schedule times carry the spoken form', await p.locator('#schedule tr.flip td .vh').textContent() === 'zero hundred E M T');
ok('schedule has six rows and one date-change row', await p.locator('#schedule tr').count() === 6 && await p.locator('#schedule tr.flip').count() === 1);
ok('links to the objections page and shows the study charts', await p.locator('a[href="/objections/"]').count() >= 1 && await p.locator('figure img').count() === 3);
await p.close();

// Calendar.
p = await open('/calendar/?y=2026');
ok('2026: four quarters of 91 days and a leap week', await p.locator('#quarters .cal td').count() === 364 && await p.locator('#leap .cal td').count() === 7 && await p.locator('#leap').isVisible());
const today = emt.fromUnixNs(emt.fromUnixMs(Date.now()));
if (today.weekYear === 2026) ok('today is marked', (await p.locator('td.today a').innerText()).startsWith(String(today.day).padStart(3, '0')));
{
  const wk = (await p.locator('#quarters .cal tbody th.wk').allInnerTexts()).map((t) => t.split('\n')[0]); // a moon label may follow
  ok('calendar: weeks labelled 1 to 52, quarters Q1 to Q4, the leap week “leap”', wk.length === 52 && wk[0] === '1' && wk[51] === '52' &&
    (await p.locator('#quarters h3 span:first-child').allInnerTexts()).join() === 'Q1,Q2,Q3,Q4' && (await p.locator('#leap .cal tbody th.wk').innerText()) === 'leap', wk.slice(0, 3).join());
  const moons = await p.locator('#quarters .cal th.wk .mn').allInnerTexts();
  ok('calendar: thirteen moons marked beside weeks 1, 5 … 49, none in the leap week', moons.length === 13 && moons[0] === 'moon 1' && moons[12] === 'moon 13' &&
    (await p.locator('tr.moon-start th.wk').nth(12).innerText()).startsWith('49') && await p.locator('#leap .mn').count() === 0, moons.join());
  ok('calendar: a day’s label carries week and quarter from 1', /^Day 346, Thursday, week 50, Q4, moon 13 day 11, 10 December 2026/.test(await p.locator('a[href="/convert/?t=2026%40346"]').getAttribute('aria-label')));
}
ok('day cells link with %40', (await p.locator('#quarters .cal td a').first().getAttribute('href')) === '/convert/?t=2026%40000');
await p.locator('#next').click();
ok('2027 is a short year: no leap week', await p.locator('#leap').isHidden() && (await p.locator('#cal-year').innerText()) === '2027');
await p.close();

// Go vanity import paths (SPEC libraries): go get reads these meta tags.
for (const sub of ['', '/emtpgx', '/emtgorm']) {
  p = await open(`/go/emt${sub}/`);
  ok(`go-import at /go/emt${sub}/`, await p.locator('meta[name="go-import"]').getAttribute('content') === `earthmetrictime.org/go/emt${sub} git https://github.com/wrodenbusch/metric-time libs/go${sub}` && await p.locator(`a[href$="libs/go${sub}"]`).count() === 1);
  await p.close();
}

// Timeline: every toy answers the keyboard, and the page reads without JavaScript.
p = await open('/time/');
ok('timeline: sixteen scenes, each with a picture', await p.locator('.scene').count() === 16 && await p.locator('.scene .plate img[alt]').count() === 16);
await p.locator('#noon-time').focus();
const noon0 = await p.locator('#noon-time-out').innerText();
await p.keyboard.press('ArrowLeft');
ok('timeline: the noon dial turns with the arrow keys', noon0 !== await p.locator('#noon-time-out').innerText());
await p.locator('[data-mode="zone"]').press('Enter');
ok('timeline: time zones show how far each clock is from the Sun', /clock (ahead of|behind) the sun/.test(await p.locator('tr[data-lon="85.317"] .g').innerText()));
await p.locator('[data-mode="emt"]').press('Space');
const ones = await p.locator('.towns .v').allInnerTexts();
ok('timeline: one clock reads the same in every town', ones.length === 10 && new Set(ones).size === 1 && /^\.\d{3}$/.test(ones[0]), ones.join(' '));
await p.locator('[data-jump="last"]').press('Enter');
ok('timeline: 31 December 2026 in six calendars', (await p.locator('[data-cal="gregorian"] .say').innerText()) === 'Thursday 31 December 2026' && /Year Day/.test(await p.locator('[data-cal="fixed"] .say').innerText()) && /leap week/.test(await p.locator('[data-cal="emt"] .say').innerText()) && await p.locator('[data-cal="emt"] .say code').innerText() === '2026@367');
await p.locator('#cal-day').focus();
await p.keyboard.press('ArrowLeft');
ok('timeline: the calendar slider moves with the arrow keys', (await p.locator('[data-cal="gregorian"] .say').innerText()) === 'Wednesday 30 December 2026');
ok('timeline: Samoa’s Friday is in the week until you sleep', await p.locator('#samoa.before').count() === 1);
await p.locator('#samoa-sleep').press('Enter');
ok('timeline: …and gone after', await p.locator('#samoa.before').count() === 0);
await p.locator('#ring').scrollIntoViewIfNeeded();
await p.waitForTimeout(1000);
ok('timeline: the closing clock ticks', /^\.\d{3}$/.test(await p.locator('#tl-now [aria-hidden]').innerText()));
await p.close();
{
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const q = await plain.newPage();
  await q.goto(BASE + '/time/', { waitUntil: 'load' });
  ok('timeline without JavaScript: readable tables, no dead controls', await q.locator('#noon-disc').isHidden() && (await q.locator('[data-cal="julian"] .say').innerText()).includes('November') && await q.locator('#samoa-sleep').isHidden());
  await plain.close();
}

// Quirks: a deck that spins one card at a time, by kind, remembers what you have met.
p = await open('/time/quirks/');
const qTotal = await p.locator('.quirk').count();
ok('quirks: one card showing, the rest put away', qTotal >= 30 && await p.locator('.quirk.on').count() === 1 && await p.locator('.quirk:visible').count() === 1, String(qTotal));
const q0 = await p.locator('.quirk.on').getAttribute('id');
ok('quirks: the address names the card', p.url().endsWith('#' + q0));
await p.locator('#spin').focus();
await p.keyboard.press('Enter');
await p.waitForTimeout(1400);
const q1 = await p.locator('.quirk.on').getAttribute('id');
ok('quirks: spinning from the keyboard serves a different card', q1 !== q0 && /You have met 2 of/.test(await p.locator('#seen').innerText()), `${q0} ${q1}`);
await p.locator('.chip[data-kind="machines"]').press('Enter');
await p.waitForTimeout(1400);
ok('quirks: choosing a kind keeps to that kind', await p.locator('.quirk.on').getAttribute('data-kind') === 'machines');
for (let i = 0; i < 3; i++) { await p.locator('#spin').press('Enter'); await p.waitForTimeout(1300); }
ok('quirks: …spin after spin', await p.locator('.quirk.on').getAttribute('data-kind') === 'machines');
await p.locator('#next').focus();
const qa = await p.locator('.quirk.on').getAttribute('id');
await p.keyboard.press('ArrowRight');
ok('quirks: arrow keys step through the kind', qa !== await p.locator('.quirk.on').getAttribute('id') && await p.locator('.quirk.on').getAttribute('data-kind') === 'machines');
const eraHref = await p.locator('.quirk.on .q-era').getAttribute('href');
ok('quirks: each card links to its place on the timeline', /^\/time\/#[a-z]+$/.test(eraHref), eraHref);
await p.goto(BASE + '/time/quirks/#q-samoa', { waitUntil: 'networkidle' });
ok('quirks: a shared link opens that card', await p.locator('.quirk.on').getAttribute('id') === 'q-samoa');
await p.close();
{
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const q = await plain.newPage();
  await q.goto(BASE + '/time/quirks/', { waitUntil: 'load' });
  ok('quirks without JavaScript: every card is listed, no dead spinner', await q.locator('.quirk:visible').count() === qTotal && await q.locator('#spin').isHidden());
  await plain.close();
}

// Science pages: each toy draws, and its controls work from the keyboard.
p = await open('/science/');
await p.waitForTimeout(400);
ok('science: the caesium counter counts', Number((await p.locator('#cs-count').innerText()).replace(/\s/g, '')) > 1e9);
await p.close();
p = await open('/science/second/');
await p.locator('#slow').focus();
await p.keyboard.press('End');
ok('science/second: End on the slider slows the wave to one a second', (await p.locator('#w-freq').innerText()).startsWith('1.00'), await p.locator('#w-freq').innerText());
await p.locator('#detune').focus();
await p.keyboard.press('Home');
for (let i = 0; i < 150; i++) await p.keyboard.press('ArrowRight');
ok('science/second: tuned to the centre, nearly all atoms flip', (await p.locator('#r-frac').innerText()) === '100%', await p.locator('#r-frac').innerText());
await p.locator('[data-step="2"]').focus();
await p.keyboard.press('Enter');
ok('science/second: fountain stepper works by keyboard', await p.locator('[data-step="2"]').getAttribute('aria-pressed') === 'true' && await p.locator('#fountain-texts > p:not([hidden])').count() === 1);
ok('science/second: accuracy chart drawn from its table', await p.locator('#acc-chart .acc-row').count() === await p.locator('#acc-table tbody tr').count());
await p.close();
p = await open('/science/earth/');
await p.locator('#sid-sun').click();
ok('science/earth: noon again at 24 h', (await p.locator('#sid-clock').innerText()) === '24 h 00 min 00 s');
await p.locator('#eot-day').fill('307');
ok('science/earth: early November, sundial about 16 minutes ahead', /ahead by 16 min/.test(await p.locator('#eot-val').innerText()), await p.locator('#eot-val').innerText());
await p.locator('[data-lon="-87.63"]').click();
ok('science/earth: Chicago noon in EMT, early November, is near 731emt', /^7[23][0-9]emt$/.test(await p.locator('#lon-emt [aria-hidden]').innerText()), await p.locator('#lon-emt').innerText());
ok('science/earth: leap-second staircase drawn', await p.locator('#leap-fig path').count() >= 2);
await p.close();
p = await open('/science/relativity/');
await p.locator('button[data-alt="20184"]').click();
ok('science/relativity: GPS clock gains about 38.6 µs a day', (await p.locator('#o-net').innerText()) === '+38.6 µs a day', await p.locator('#o-net').innerText());
await p.locator('button[data-alt="420"]').click();
ok('science/relativity: space-station clock runs slow', (await p.locator('#o-net').innerText()).startsWith('−'));
await p.locator('#height').focus();
await p.keyboard.press('PageUp');
ok('science/relativity: height slider responds to the keyboard', (await p.locator('#h-val').innerText()) !== '1.0 m');
await p.close();
p = await open('/science/scales/');
await p.waitForTimeout(300);
ok('science/scales: the board ticks with POSIX seconds and an EMT stamp', (await p.locator('#b-posix').innerText()).length >= 10 && /^\d{4}@\d{3}\.\d{5}$/.test(await p.locator('#b-emt').innerText()));
await p.locator('#leap-t').fill('250');
ok('science/scales: the leap second reads 23:59:60', (await p.locator('#l-utc').innerText()).includes('23:59:60'));
await p.close();

p = await open('/science/body/');
await p.locator('#zone-pos').fill('100');
await p.locator('#zone-day').fill('355');
ok('science/body: west India in December, sunset about two hours later than the east edge', /^1 h [45]\d min$/.test(await p.locator('#z-later').innerText()), await p.locator('#z-later').innerText());
ok('science/body: India uses the Jagnani estimate', /schoolchild/.test(await p.locator('#z-sleep').innerText()));
await p.locator('[data-place="china"]').click();
ok('science/body: China shows no invented figure', /no per-hour figure/.test(await p.locator('#z-sleep').innerText()));
await p.locator('#work-wake').focus();
await p.keyboard.press('Home');
ok('science/body: chronotype sliders work from the keyboard, and social jetlag is shown', (await p.locator('#work-wake-out').innerText()) === '04:00' && /h|min/.test(await p.locator('#c-sjl').innerText()), await p.locator('#work-wake-out').innerText());
ok('science/body: links to the objections and the study', await p.locator('a[href="/objections/"]').count() >= 1 && await p.locator('a[href="/study/"]').count() >= 1);
await p.close();

// Nothing anywhere is a mailto: link, even after scripts have run.
for (const path of ['/', '/convert/', '/your-day/', '/calendar/', '/time/', '/time/quirks/', '/get/', '/read/', '/objections/', '/how-it-works/', '/spec/',
  '/science/', '/science/second/', '/science/earth/', '/science/relativity/', '/science/scales/', '/science/body/']) {
  p = await open(path);
  ok(`${path} has no mailto links and one h1`, await p.locator('a[href^="mailto:"]').count() === 0 && await p.locator('h1').count() === 1);
  await p.close();
}

// No page scrolls sideways on a phone.
const ALL_PAGES = ['/', '/convert/', '/your-day/', '/calendar/', '/time/', '/time/quirks/', '/read/', '/get/', '/spec/', '/study/', '/why/', '/how-it-works/',
  '/history/', '/objections/', '/faq/', '/oddities/', '/404.html', ...LAB_PATHS,
  '/science/', '/science/second/', '/science/earth/', '/science/relativity/', '/science/scales/', '/science/body/'];
for (const width of [360, 390]) {
  const phone = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Chicago', locale: 'en-US' });
  const wide = [];
  for (const path of ALL_PAGES) {
    const pg = await phone.newPage();
    await pg.goto(BASE + path, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(300);
    const m = await pg.evaluate(() => {
      const vw = window.innerWidth;
      const over = document.documentElement.scrollWidth > vw;
      // name the widest offender that is not inside a deliberate horizontal scroller
      let worst = '';
      if (over) {
        let max = vw;
        for (const el of document.querySelectorAll('body *')) {
          if (el.closest('.table-scroll, pre')) continue;
          const r = el.getBoundingClientRect();
          if (r.right > max + 0.5) { max = r.right; worst = `${el.tagName.toLowerCase()}.${el.className} right=${Math.round(r.right)}`; }
        }
      }
      return { over, sw: document.documentElement.scrollWidth, vw, worst };
    });
    if (m.over) wide.push(`${path} ${m.sw}>${m.vw} ${m.worst}`);
    await pg.close();
  }
  ok(`no horizontal overflow at ${width}px on any of ${ALL_PAGES.length} pages`, wide.length === 0, wide.join(' | '));
  await phone.close();
}

// The time lab: every experiment page, and one assertion or more per experiment.
await labChecks({ browser, open, ok, BASE });

// Reduced motion: the hand does not animate.
const calm = await browser.newContext({ reducedMotion: 'reduce' });
p = await calm.newPage();
await p.goto(BASE + '/', { waitUntil: 'networkidle' });
ok('reduced motion: no transition on the hand', await p.evaluate(() => getComputedStyle(document.querySelector('.dial .hand')).transitionDuration) === '0s');
await p.goto(BASE + '/time/', { waitUntil: 'networkidle' });
ok('reduced motion: Samoa’s Friday does not fly away', await p.evaluate(() => getComputedStyle(document.querySelector('.week-strip li')).transitionDuration) === '0s');
await p.goto(BASE + '/time/quirks/', { waitUntil: 'networkidle' });
const qBefore = await p.locator('.quirk.on').getAttribute('id');
await p.locator('#spin').click();
ok('reduced motion: the quirk dial does not spin, the card changes at once', await p.evaluate(() => getComputedStyle(document.querySelector('.spin-dial .hand')).transitionDuration) === '0s' && qBefore !== await p.locator('.quirk.on').getAttribute('id'));
await calm.close();

// Offline: once loaded, the clock still opens and ticks with the network gone.
p = await open('/');
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForTimeout(2500);
await ctx.setOffline(true);
try {
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  ok('offline: the clock reloads and shows the time', /^\.\d{3}/.test((await p.locator('#face').innerText()).replace(/\s/g, '')));
  await p.goto(BASE + '/convert/', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  ok('offline: the converter opens', /^\d{4}@\d{3}\.\d{5}$/.test(await p.locator('#emt').inputValue()));
} catch (e) { ok('offline reload', false, e.message); }
await ctx.setOffline(false);

await browser.close();
ok('no console or page errors', errors.length === 0, errors.join(' | '));
for (const [pass, name, extra] of results) console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass || !extra ? '' : `  [${extra}]`}`);
const failed = results.filter((r) => !r[0]).length;
console.log(`${results.length - failed} of ${results.length} browser checks passed`);
process.exit(failed ? 1 : 0);
