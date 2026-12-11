// The front page: the face, the stamp, what the day number tells you, and the dial.
import { emt, onTick, setStamp, setTime, localZone, tzOffsetMin } from './common.js';
import { createDial, solarDeclination } from './dial.js';
import './yourday.js';

const $ = (id) => document.getElementById(id);
const face = $('face');
const digits = [...face.querySelectorAll('.d')];
const stamp = $('stamp');
const zone = localZone();
const dial = createDial($('dial'));

let lastDay = -1, lastMilli = '', lastMinute = -1;

onTick((ns) => {
  const f = emt.fromUnixNs(ns);
  const five = emt.formatClock(ns, 5).slice(1);
  for (let i = 0; i < 5; i++) if (digits[i].textContent !== five[i]) digits[i].textContent = five[i];
  const milli = five.slice(0, 3);
  const date = emt.toDate(ns);

  if (milli !== lastMilli) {
    lastMilli = milli;
    face.setAttribute('aria-label', emt.spoken(milli));
    setStamp(stamp, ns, 3);
    setTime($('time-alone'), emt.formatTime(ns, 3), milli);
    document.title = `.${milli} — Earth Metric Time`;
  }
  if (f.day !== lastDay) {
    lastDay = f.day;
    $('d-day').textContent = String(f.day).padStart(3, '0');
    $('d-weekday').textContent = emt.WEEKDAYS[f.weekday];
    const L = emt.labels(f.weekYear, f.day); // weeks and quarters are labels, counted from 1 (SPEC §3a)
    $('d-week').textContent = L.leapWeek ? 'the leap week' : `week ${L.isoWeek}`;
    $('d-quarter').textContent = L.leapWeek ? 'outside the four quarters' : `Q${L.quarterNumber}`;
    $('d-sum').textContent = `${f.week} whole weeks and ${f.weekday} day${f.weekday === 1 ? '' : 's'} into the year`;
    $('d-words').textContent = emt.words(f.weekYear, f.day, 'quarter');
    // Moons (SPEC §3a, draft 7): an optional second count of thirteen four-week months.
    $('d-moon').textContent = L.leapWeek ? '; the leap week is in no moon' : `; ${emt.words(f.weekYear, f.day, 'moon').replace(/, -?\d+$/, '')}`;
    $('d-left').textContent = `${emt.yearLength(f.weekYear) - 1 - f.day}`;
  }

  // Once a minute: the visitor's offset, for the dial's "you" mark.
  const minute = Math.floor(date.getTime() / 60000);
  if (minute !== lastMinute) {
    lastMinute = minute;
    const off = tzOffsetMin(zone, date);
    dial.update({ youLon: off / 4 });
  }

  dial.update({
    frac: Number(f.nsOfDay / 1_000_000n) / 86_400_000,
    decl: solarDeclination(date),
    day: f.day,
    yearLength: emt.yearLength(f.weekYear),
    label: `A dial showing ${emt.spoken(milli)}: ${Math.floor(Number(milli) / 10)} percent of the day has passed, on day ${f.day} of ${emt.yearLength(f.weekYear)}.`,
  });
});
