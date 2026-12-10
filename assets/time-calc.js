// Pure calculations behind the toys on /time/ (no DOM, so the build and tests can use them too).
// Sun times are local MEAN solar time: the equation of time is ignored, which moves sunrise and
// sunset by at most about a quarter of an hour. Good enough to show how the old clocks worked.

const RAD = Math.PI / 180;
const mod = (a, n) => ((a % n) + n) % n;
const pad = (n, w = 2) => String(n).padStart(w, '0');

/** Solar declination in degrees for a UTC day number (days since 1970-01-01). */
export function declination(unixDay) {
  const d = new Date(unixDay * 86400000);
  const n = (unixDay * 86400000 - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
  return -23.44 * Math.cos((2 * Math.PI / 365) * (n + 10));
}

/** Sunrise and sunset in hours of local mean time, or null for polar day/night. */
export function sunTimes(lat, decl) {
  const c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl * RAD)) / (Math.cos(lat * RAD) * Math.cos(decl * RAD));
  if (c <= -1 || c >= 1) return null;
  const h = Math.acos(c) / RAD / 15;
  return { rise: 12 - h, set: 12 + h, dayLength: 2 * h };
}

const ORD = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const hm = (hours) => { const m = Math.floor(mod(hours, 24) * 60 + 1e-6); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const mins = (hours) => Math.round(hours * 60);

/**
 * Every reading of one instant at one place.
 *   lmt     hours of local mean (sun) time, 0–24
 *   utcSec  seconds since midnight UTC
 *   zoneMin minutes since local midnight on the place's legal clock
 */
export function readings({ lmt, utcSec, zoneMin, lat, decl }) {
  const sun = sunTimes(lat, decl);
  const out = {};
  if (sun) {
    const isDay = lmt >= sun.rise && lmt < sun.set;
    const dayHour = sun.dayLength / 12, nightHour = (24 - sun.dayLength) / 12;
    if (isDay) {
      const n = Math.floor((lmt - sun.rise) / dayHour) + 1;
      out.seasonal = { value: `${ORD(n)} hour of the day`, note: `each daytime hour is ${mins(dayHour)} minutes long today` };
    } else {
      const n = Math.floor(mod(lmt - sun.set, 24) / nightHour) + 1;
      out.seasonal = { value: `${ORD(n)} hour of the night`, note: `each night hour is ${mins(nightHour)} minutes long today` };
    }
    const since = mod(lmt - sun.set, 24);
    out.italian = { value: `${Math.floor(since)}h ${pad(Math.floor((since % 1) * 60))}m`, note: 'since sunset; the twenty-fourth hour ends at dusk' };
    const turca = since % 12;
    out.turca = { value: hm(turca < 1 ? turca + 12 : turca), note: 'the clock is set to twelve at every sunset' };
  }
  const ke = Math.floor(lmt / 24 * 100);
  out.ke = { value: `ke ${ke}`, note: 'of a hundred, counted from midnight' };
  const dec = lmt / 24 * 10;
  out.decimal = { value: `${Math.floor(dec)}h ${pad(Math.floor((dec % 1) * 100))}`, note: 'ten hours of a hundred minutes, from midnight' };
  const zh = zoneMin / 60;
  out.zone = { value: hm(zh), note: 'the legal clock there now' };
  const dawn = mod(Math.floor(zh) - 6, 12) || 12;
  out.dawn = { value: `${dawn}:${pad(mod(zoneMin, 60))}`, note: 'the same clock, counted from 6 a.m.' };
  out.utc = { value: hm(utcSec / 3600), note: 'the reference clock at Greenwich' };
  out.beat = { value: '@' + pad(Math.floor(mod(utcSec + 3600, 86400) / 86.4), 3), note: 'thousandths of the day, from midnight at Biel' };
  out.emt = { value: '.' + pad(Math.floor(mod(utcSec, 86400) / 86.4), 3), note: 'thousandths of the day, from midnight at Greenwich' };
  return out;
}

// ---------- the noon toy ----------

/** Offset of local mean time from Greenwich, as "+0:19:32" (seconds rounded). */
export function lmtOffset(lon) {
  const s = Math.round(lon * 240);
  const a = Math.abs(s);
  return `${s < 0 ? '−' : '+'}${Math.floor(a / 3600)}:${pad(Math.floor(a / 60) % 60)}:${pad(a % 60)}`;
}

/** Signed difference "clock ahead of the sun by 1 h 15 min". */
export function sunGap(lon, zoneOffsetMin) {
  const d = Math.round(zoneOffsetMin - lon * 4);
  if (Math.abs(d) < 1) return 'clock and sun agree';
  const a = Math.abs(d);
  const t = a >= 60 ? `${Math.floor(a / 60)} h${a % 60 ? ` ${a % 60} min` : ''}` : `${a} min`;
  return `clock ${d > 0 ? 'ahead of' : 'behind'} the sun by ${t}`;
}

export const clock24 = (min) => { const m = mod(Math.floor(min), 1440); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

// ---------- the calendar toy ----------

const GREG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const unixDay = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
const weekday = (ud) => WEEKDAYS[mod(ud + 3, 7)]; // 1970-01-01 was a Thursday

/** Julian calendar date of a unix day. */
export function julianDate(ud) {
  const jdn = ud + 2440588;
  const c = jdn + 32082, d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { y: d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
}
const julianToUnix = (y, m, d) => {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083 - 2440588;
};

/** First unix day (a Monday) of an ISO week-numbering year. */
export function isoYearStart(y) {
  const jan4 = unixDay(y, 1, 4);
  return jan4 - mod(jan4 + 3, 7);
}

/**
 * The calendars on the ribbon toy, for one sample year. Each has `start` (unix day of its day 0),
 * `segments` [{ len, kind }] in order, and `read(ud)` -> text or null outside its year.
 * kind: 'm' a month (or quarter), 'x' days outside the week, 'w' a leap week.
 */
export function calendars(year) {
  const gStart = unixDay(year, 1, 1), gLen = unixDay(year + 1, 1, 1) - gStart;
  const leap = gLen === 366;
  const gLens = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const iso = isoYearStart(year), isoLen = isoYearStart(year + 1) - iso;
  const jStart = julianToUnix(year, 1, 1), jLen = julianToUnix(year + 1, 1, 1) - jStart;
  const jLens = [31, year % 4 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const inYear = (ud, s, n) => ud >= s && ud < s + n;
  const fmtG = (ud) => { const d = new Date(ud * 86400000); return `${weekday(ud)} ${d.getUTCDate()} ${GREG_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  return [
    {
      id: 'gregorian', name: 'Gregorian', since: 'since 1582', start: gStart,
      segments: gLens.map((len) => ({ len, kind: 'm' })),
      read: (ud) => inYear(ud, gStart, gLen) ? fmtG(ud) : null,
    },
    {
      id: 'julian', name: 'Julian', since: '45 BC to 1582, and in some churches still', start: jStart,
      segments: jLens.map((len) => ({ len, kind: 'm' })),
      read: (ud) => { if (!inYear(ud, jStart, jLen)) return null; const j = julianDate(ud); return `${weekday(ud)} ${j.d} ${GREG_MONTHS[j.m - 1]} ${j.y}`; },
    },
    {
      id: 'fixed', name: 'International Fixed', since: 'Kodak, 1928 to the late 1980s', start: gStart, needsCommon: true,
      segments: [...Array(13).fill({ len: 28, kind: 'm' }), { len: 1, kind: 'x' }],
      read: (ud) => {
        if (!inYear(ud, gStart, gLen) || leap) return null;
        const n = ud - gStart;
        return n === 364 ? 'Year Day, in no week' : `Day ${n % 28 + 1} of month ${Math.floor(n / 28) + 1} of 13`;
      },
    },
    {
      id: 'world', name: 'World Calendar', since: 'at the United Nations, 1953–55', start: gStart, needsCommon: true,
      segments: [...Array(4).fill({ len: 91, kind: 'm' }), { len: 1, kind: 'x' }],
      read: (ud) => {
        if (!inYear(ud, gStart, gLen) || leap) return null;
        const n = ud - gStart;
        return n === 364 ? 'Worldsday, in no week' : `Day ${n % 91 + 1} of quarter ${Math.floor(n / 91) + 1}`;
      },
    },
    {
      id: 'hanke', name: 'Hanke–Henry', since: 'proposed since 2011', start: iso,
      segments: [...Array(4).fill(null).flatMap(() => [{ len: 30, kind: 'm' }, { len: 30, kind: 'm' }, { len: 31, kind: 'm' }]), ...(isoLen > 364 ? [{ len: 7, kind: 'w' }] : [])],
      read: (ud) => {
        if (!inYear(ud, iso, isoLen)) return null;
        const n = ud - iso;
        if (n >= 364) return `${weekday(ud)} of the extra week, “Xtr”`;
        const q = Math.floor(n / 91), r = n % 91, m = r < 30 ? 0 : r < 60 ? 1 : 2;
        return `${weekday(ud)} ${r - [0, 30, 60][m] + 1} ${GREG_MONTHS[q * 3 + m]}`;
      },
    },
    {
      id: 'emt', name: 'Earth Metric Time', since: 'the ISO week year, numbered from zero', start: iso,
      segments: [...Array(4).fill({ len: 91, kind: 'm' }), ...(isoLen > 364 ? [{ len: 7, kind: 'w' }] : [])],
      read: (ud) => {
        if (!inYear(ud, iso, isoLen)) return null;
        const n = ud - iso;
        const where = n >= 364 ? 'the leap week' : `week ${Math.floor((n % 91) / 7) + 1} of quarter ${Math.floor(n / 91) + 1}`;
        return { stamp: `${year}@${pad(n, 3)}`, text: `${weekday(ud)}, ${where}` };
      },
    },
  ];
}
