// Pure calculations behind the toys on /time/ (no DOM, so the build and tests can use them too).

const mod = (a, n) => ((a % n) + n) % n;
const pad = (n, w = 2) => String(n).padStart(w, '0');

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
      id: 'julian', name: 'Julian', since: '45 BC, replaced 1582–1923', start: jStart,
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
      id: 'world', name: 'World Calendar', since: 'at the United Nations, 1953–56', start: gStart, needsCommon: true,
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
