// "Your day in EMT": a visitor's usual hours laid on the worldwide clock, and the moment the date
// changes for them — the proposal's most serious objection, shown rather than argued away.
import { emt, onTick, nowNs, localZone, allZones, tzOffsetMin, zoneOffsets, fmtOffset, fmtClockMinutes } from './common.js';
import { createDial, solarDeclination } from './dial.js';

const $ = (id) => document.getElementById(id);
const zoneSel = $('zone');
const FIELDS = ['wake', 'start', 'lunch', 'end', 'sleep'];
const NAMES = { wake: 'Wake', start: 'Work starts', lunch: 'Lunch', end: 'Work ends', sleep: 'Sleep' };
const dial = createDial($('dial'));

for (const z of allZones()) zoneSel.add(new Option(z.replace(/_/g, ' '), z));
zoneSel.value = localZone();
try {
  const saved = JSON.parse(localStorage.getItem('day') || 'null');
  if (saved) for (const k of FIELDS) if (/^\d\d:\d\d$/.test(saved[k] || '')) $(k).value = saved[k];
} catch { /* nothing saved */ }

const mins = (v) => { const m = /^(\d\d):(\d\d)/.exec(v); return m ? +m[1] * 60 + +m[2] : null; };
const mod = (a, n) => ((a % n) + n) % n;
/** Minutes after local midnight -> milliday digits on the worldwide clock, truncated. */
const toMilli = (localMin, off) => String(Math.floor(mod(localMin - off, 1440) * 1000 / 1440)).padStart(3, '0');
/** Is x within [a, b) going forwards round the clock? */
const within = (a, b, x) => mod(x - a, 1440) < mod(b - a, 1440);
const hoursText = (m) => {
  const h = Math.floor(m / 60), r = m % 60;
  return [h ? `${h} hour${h === 1 ? '' : 's'}` : '', r ? `${r} minutes` : ''].filter(Boolean).join(' ') || 'no time';
};

function render() {
  const zone = zoneSel.value;
  const now = new Date();
  const off = tzOffsetMin(zone, now);
  const t = Object.fromEntries(FIELDS.map((k) => [k, mins($(k).value)]));
  if (Object.values(t).some((v) => v === null) || Number.isNaN(off)) return;
  try { localStorage.setItem('day', JSON.stringify(Object.fromEntries(FIELDS.map((k) => [k, $(k).value])))); } catch { /* private mode */ }

  const flip = mod(off, 1440); // local clock time of 00:00 UTC
  const place = zone.split('/').pop().replace(/_/g, ' ');
  $('zone-note').textContent = `${fmtOffset(off)} today.`;

  // The table, in the order of the visitor's day, with the date change slotted in where it falls.
  const rows = FIELDS.map((k) => ({ k, name: NAMES[k], min: t[k], after: mod(t[k] - t.wake, 1440) }));
  rows.push({ k: 'flip', name: 'The date changes', min: flip, after: mod(flip - t.wake, 1440) });
  rows.sort((a, b) => a.after - b.after || (a.k === 'flip' ? -1 : 1));
  const body = $('schedule');
  body.replaceChildren();
  for (const r of rows) {
    const tr = body.insertRow();
    if (r.k === 'flip') tr.className = 'flip';
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = r.name;
    tr.appendChild(th);
    tr.insertCell().textContent = fmtClockMinutes(r.min);
    const td = tr.insertCell();
    td.className = 'emt';
    const milli = toMilli(r.min, off);
    td.innerHTML = `<span aria-hidden="true"></span><span class="vh"></span>`;
    td.firstChild.textContent = `${milli}emt`;
    td.lastChild.textContent = emt.speakTime(milli);
  }

  // Where the change lands.
  const awake = within(t.wake, t.sleep, flip);
  const atWork = within(t.start, t.end, flip);
  const at = fmtClockMinutes(flip);
  let verdict, detail;
  if (!awake) {
    verdict = `In ${place} the date changes at <strong>${at}</strong>, while you are asleep.`;
    detail = 'Your whole waking day carries one day number, as it does now. You are one of the people this proposal costs least.';
  } else {
    if (atWork && flip === t.start) verdict = `In ${place} the date changes at <strong>${at}</strong>, just as your working day begins.`;
    else if (atWork) verdict = `In ${place} the date changes at <strong>${at}</strong>, in the middle of your working day.`;
    else if (within(t.wake, t.start, flip)) verdict = `In ${place} the date changes at <strong>${at}</strong>, after you get up and before work.`;
    else verdict = `In ${place} the date changes at <strong>${at}</strong>, in your evening.`;
    const cut = Math.min(mod(flip - t.wake, 1440), mod(t.sleep - flip, 1440));
    detail = `You get up on one day number and go to bed on the next. “See you on day ${$('ex-day').textContent}” ` +
      `needs a time attached, because that day begins for you at ${at}. The change falls ${hoursText(cut)} from the nearer end of your waking day; ` +
      'averaged over everyone on Earth that figure is about three quarters of an hour.';
  }
  $('verdict').innerHTML = verdict;
  $('verdict-detail').textContent = detail;

  const { standard, summer } = zoneOffsets(zone, now.getUTCFullYear());
  const other = off === standard ? summer : standard;
  $('dst').textContent = standard === summer
    ? `${place} does not change its clocks, so these readings hold all year.`
    : `${place} changes its clocks. Under ${off === standard ? 'summer' : 'winter'} time everything here moves by ` +
      `${Math.abs(summer - standard) === 60 ? '41 or 42 millidays (one hour)' : hoursText(Math.abs(summer - standard))}: the date would change at ${fmtClockMinutes(mod(other, 1440))}, ` +
      `and a ${fmtClockMinutes(t.start)} start would read ${toMilli(t.start, other)}emt instead of ${toMilli(t.start, off)}emt. ` +
      'The worldwide clock does not shift; habits kept by the Sun would.';

  const fr = (m) => mod(m - off, 1440) / 1440;
  dial.update({
    youLon: off / 4,
    arcs: [
      { kind: 'sleep', from: fr(t.sleep), to: fr(t.wake) },
      { kind: 'awake', from: fr(t.wake), to: fr(t.sleep) },
      { kind: 'work', from: fr(t.start), to: fr(t.end) },
    ],
    marks: [{ at: fr(t.wake) }, { at: fr(t.lunch) }, { at: fr(t.sleep) }],
  });
}

for (const k of FIELDS) $(k).addEventListener('input', render);
zoneSel.addEventListener('change', render);
document.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => {
  zoneSel.value = b.dataset.zone;
  render();
}));

let lastDay = -1;
onTick((ns) => {
  const f = emt.fromUnixNs(ns);
  if (f.day !== lastDay) {
    lastDay = f.day;
    const next = emt.fromUnixNs(ns + emt.NS_PER_DAY);
    $('ex-day').textContent = String(next.day).padStart(3, '0');
    render();
  }
  const milli = emt.formatClock(ns, 3).slice(1);
  dial.update({
    frac: Number(f.nsOfDay / 1_000_000n) / 86_400_000,
    decl: solarDeclination(emt.toDate(ns)),
    day: f.day,
    yearLength: emt.yearLength(f.weekYear),
    label: `The worldwide day as a dial, now at ${emt.speakTime(milli)}, with your waking and working hours marked round the rim.`,
  });
});
