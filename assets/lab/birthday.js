// The birthday experiment: one date in many calendars. Calendar conversions first. Every calendar is reached through one day
// count, R.D. ("rata die", day 1 = Monday 1 January AD 1, proleptic Gregorian), following
// N. Dershowitz and E. M. Reingold, "Calendrical Calculations", Software — Practice and
// Experience 20(9), 899–928 (1990). The Gregorian day count and the ISO week date come from
// ../emt.js; the Julian, Islamic (arithmetic) and Hebrew functions transcribe the paper's Lisp.
// The French Republican calendar uses the year starts recorded while it was in force (years
// I–XIV) and Delambre's reformed rule (Gregorian rules on Republican years, year 4000 common)
// outside them. No DOM here, so it can be tested in Node.
import * as emt from '../emt.js';

const quot = (a, b) => Math.floor(a / b);
const mod = (a, b) => ((a % b) + b) % b;

/** R.D. of 1970-01-01 (Unix day 0). */
export const RD_UNIX = 719163;

// ---------- Gregorian (via emt.js) ----------
export const rdFromGregorian = (y, m, d) => Number(emt.daysFromCivil(BigInt(y), BigInt(m), BigInt(d))) + RD_UNIX;
export function gregorianFromRd(rd) {
  const c = emt.civilFromDays(BigInt(rd - RD_UNIX));
  const [y, m, d] = Array.isArray(c) ? c : [c.y ?? c.year, c.m ?? c.month, c.d ?? c.day];
  return { y: Number(y), m: Number(m), d: Number(d) };
}
/** 0 = Sunday … 6 = Saturday (R.D. 1 is a Monday). */
export const weekdayOfRd = (rd) => mod(rd, 7);
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const gLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const gregorianMonthLength = (y, m) => [31, gLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

// ---------- ISO week date (via emt.js: the ISO week-numbering year is EMT's year) ----------
export function isoFromRd(rd) {
  const ns = BigInt(rd - RD_UNIX) * emt.NS_PER_DAY + emt.NS_PER_DAY / 2n;
  const t = emt.fromUnixNs(ns);
  const day = Number(t.day);
  return { year: Number(t.weekYear), week: quot(day, 7) + 1, weekday: mod(day, 7) + 1, emtDay: day };
}
export const rdFromIso = (year, week, weekday) =>
  Number(emt.toUnixNs(year, (week - 1) * 7 + weekday - 1, 0n) / emt.NS_PER_DAY) + RD_UNIX;
export const isoWeeksInYear = (year) => Number(emt.yearLength(year)) / 7;

// ---------- Julian (Dershowitz & Reingold 1990, absolute-from-julian / julian-from-absolute) ----------
const jLeap = (y) => mod(y, 4) === 0;
export const julianMonthLength = (y, m) => [31, jLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
export function rdFromJulian(y, m, d) {
  let days = d;
  for (let i = 1; i < m; i++) days += julianMonthLength(y, i);
  return days + 365 * (y - 1) + quot(y - 1, 4) - 2;
}
export function julianFromRd(rd) {
  let y = quot(rd + 2, 366);
  while (rd >= rdFromJulian(y + 1, 1, 1)) y++;
  let m = 1;
  while (rd > rdFromJulian(y, m, julianMonthLength(y, m))) m++;
  return { y, m, d: rd - rdFromJulian(y, m, 1) + 1 };
}

// ---------- Islamic, arithmetic (D&R 1990) ----------
export const ISLAMIC_EPOCH = 227015; // Friday 16 July 622 (Julian) = 1 Muharram 1 AH
export const ISLAMIC_MONTHS = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II', 'Rajab', 'Sha‘ban', 'Ramadan', 'Shawwal', 'Dhu al-Qa‘da', 'Dhu al-Hijja'];
export const islamicLeap = (y) => mod(14 + 11 * y, 30) < 11;
export const islamicMonthLength = (y, m) => (m % 2 === 1 || (m === 12 && islamicLeap(y)) ? 30 : 29);
export const rdFromIslamic = (y, m, d) => d + 29 * (m - 1) + quot(m, 2) + (y - 1) * 354 + quot(3 + 11 * y, 30) + 227014;
export function islamicFromRd(rd) {
  if (rd <= 227014) return null;
  let y = quot(rd - 227014, 355);
  while (rd >= rdFromIslamic(y + 1, 1, 1)) y++;
  let m = 1;
  while (rd > rdFromIslamic(y, m, islamicMonthLength(y, m))) m++;
  return { y, m, d: rd - rdFromIslamic(y, m, 1) + 1 };
}

// ---------- Hebrew (D&R 1990). Months numbered from Nisan = 1; the year begins at Tishri = 7. ----------
export const hebrewLeap = (y) => mod(1 + 7 * y, 19) < 7;
export const hebrewLastMonth = (y) => (hebrewLeap(y) ? 13 : 12);
export function hebrewElapsedDays(y) {
  const monthsElapsed = 235 * quot(y - 1, 19) + 12 * mod(y - 1, 19) + quot(1 + 7 * mod(y - 1, 19), 19);
  // Parts are kept small as the paper's 24-bit variant does, to stay exact in floating point.
  const partsElapsed = 204 + 793 * mod(monthsElapsed, 1080);
  const hoursElapsed = 5 + 12 * monthsElapsed + 793 * quot(monthsElapsed, 1080) + quot(partsElapsed, 1080);
  const day = 1 + 29 * monthsElapsed + quot(hoursElapsed, 24);
  const parts = 1080 * mod(hoursElapsed, 24) + mod(partsElapsed, 1080);
  const alt = (parts >= 19440
    || (mod(day, 7) === 2 && parts >= 9924 && !hebrewLeap(y))
    || (mod(day, 7) === 1 && parts >= 16789 && hebrewLeap(y - 1))) ? day + 1 : day;
  return [0, 3, 5].includes(mod(alt, 7)) ? alt + 1 : alt;
}
export const hebrewYearLength = (y) => hebrewElapsedDays(y + 1) - hebrewElapsedDays(y);
const longHeshvan = (y) => mod(hebrewYearLength(y), 10) === 5;
const shortKislev = (y) => mod(hebrewYearLength(y), 10) === 3;
export function hebrewMonthLength(y, m) {
  if ([2, 4, 6, 10, 13].includes(m) || (m === 12 && !hebrewLeap(y)) || (m === 8 && !longHeshvan(y)) || (m === 9 && shortKislev(y))) return 29;
  return 30;
}
export function rdFromHebrew(y, m, d) {
  let days = d;
  if (m < 7) {
    for (let i = 7; i <= hebrewLastMonth(y); i++) days += hebrewMonthLength(y, i);
    for (let i = 1; i < m; i++) days += hebrewMonthLength(y, i);
  } else {
    for (let i = 7; i < m; i++) days += hebrewMonthLength(y, i);
  }
  return days + hebrewElapsedDays(y) - 1373429;
}
export function hebrewFromRd(rd) {
  let y = quot(rd + 1373429, 366);
  while (rd >= rdFromHebrew(y + 1, 7, 1)) y++;
  let m = rd < rdFromHebrew(y, 1, 1) ? 7 : 1;
  while (rd > rdFromHebrew(y, m, hebrewMonthLength(y, m))) m++;
  return { y, m, d: rd - rdFromHebrew(y, m, 1) + 1 };
}
export function hebrewMonthName(y, m) {
  const names = ['Nisan', 'Iyyar', 'Sivan', 'Tammuz', 'Av', 'Elul', 'Tishri', 'Heshvan', 'Kislev', 'Teveth', 'Shevat', 'Adar', 'Adar II'];
  if (m === 12 && hebrewLeap(y)) return 'Adar I';
  return names[m - 1];
}

// ---------- French Republican ----------
export const FRENCH_MONTHS = ['Vendémiaire', 'Brumaire', 'Frimaire', 'Nivôse', 'Pluviôse', 'Ventôse', 'Germinal', 'Floréal', 'Prairial', 'Messidor', 'Thermidor', 'Fructidor'];
export const FRENCH_DAYS = ['Primidi', 'Duodi', 'Tridi', 'Quartidi', 'Quintidi', 'Sextidi', 'Septidi', 'Octidi', 'Nonidi', 'Décadi'];
export const FRENCH_COMPLEMENTARY = ['la Fête de la Vertu', 'la Fête du Génie', 'la Fête du Travail', 'la Fête de l’Opinion', 'la Fête des Récompenses', 'la Fête de la Révolution'];
// 1 Vendémiaire of years I–XIV as kept while the calendar was in force (Gregorian [y, m, d]).
const FRENCH_HISTORIC = [[1792, 9, 22], [1793, 9, 22], [1794, 9, 22], [1795, 9, 23], [1796, 9, 22], [1797, 9, 22], [1798, 9, 22],
  [1799, 9, 23], [1800, 9, 23], [1801, 9, 23], [1802, 9, 23], [1803, 9, 24], [1804, 9, 23], [1805, 9, 23]].map(([y, m, d]) => rdFromGregorian(y, m, d));
const reformedLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0 && y % 4000 !== 0);
const FRENCH_EPOCH = FRENCH_HISTORIC[0];
/** 1 Vendémiaire of Republican year y (y >= 1). Reformed rule from year XV on, counted from the epoch. */
export function frenchNewYear(y) {
  if (y <= 14) return FRENCH_HISTORIC[y - 1];
  let n = 365 * (y - 1);
  const leaps = (k) => quot(k, 4) - quot(k, 100) + quot(k, 400) - quot(k, 4000); // leap years among 1..k
  n += leaps(y - 1);
  return FRENCH_EPOCH + n;
}
export const frenchYearLength = (y) => frenchNewYear(y + 1) - frenchNewYear(y);
export function frenchFromRd(rd) {
  if (rd < FRENCH_EPOCH) return null;
  let y = Math.max(1, quot(rd - FRENCH_EPOCH, 366));
  while (rd >= frenchNewYear(y + 1)) y++;
  const doy = rd - frenchNewYear(y); // 0-based
  const m = quot(doy, 30) + 1, d = mod(doy, 30) + 1; // m = 13: complementary days
  return { y, m, d, rule: y <= 14 ? 'historic' : 'reformed' };
}
export const rdFromFrench = (y, m, d) => frenchNewYear(y) + (m - 1) * 30 + d - 1;
export function roman(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
  return s;
}
export function frenchText(f) {
  if (!f) return null;
  if (f.m === 13) return `${f.d}${f.d === 1 ? 'er' : 'e'} jour complémentaire (${FRENCH_COMPLEMENTARY[f.d - 1]}), an ${roman(f.y)}`;
  return `${FRENCH_DAYS[(f.d - 1) % 10]} ${f.d} ${FRENCH_MONTHS[f.m - 1]} an ${roman(f.y)}`;
}

// ---------- day counts ----------
/** Julian Day Number of the day (the JD at its noon, UT). */
export const jdnFromRd = (rd) => rd + 1721425;

// ======================================================================================
// The page. Everything below runs only in a browser; the date never leaves it except in
// this page's own address (?d=…), which is built here and sent to no one.
// ======================================================================================
if (typeof document !== 'undefined') {
  const { localZone, allZones, setStamp } = await import('../common.js');
  const $ = (id) => document.getElementById(id);
  const DAY_MS = 86_400_000;
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const fmtY = (y) => (y < 1000 ? pad(y, 4) : String(y));
  const gText = (g) => `${g.d} ${MONTHS[g.m - 1]} ${fmtY(g.y)}`;
  const gIso = (g) => `${fmtY(g.y)}-${pad(g.m)}-${pad(g.d)}`;
  const wd = (rd) => WEEKDAY_NAMES[weekdayOfRd(rd)];
  const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  // ---- inputs ----
  const dateEl = $('bd-date'), timeEl = $('bd-time'), zoneEl = $('bd-zone');
  const zones = allZones();
  const TIME_HINT = $('x-time').textContent;
  for (const z of zones) zoneEl.add(new Option(z.replace(/_/g, ' '), z));

  /**
   * Offset of a zone from UTC in milliseconds at an instant, to the second. (common.js rounds to
   * whole minutes, which is fine for modern zones but not for local mean time before standard
   * time: Paris mean time was 9 min 21 s ahead of Greenwich.)
   */
  const offFmt = new Map();
  function tzOffsetMs(zone, ms) {
    if (!offFmt.has(zone)) offFmt.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const o = {};
    for (const part of offFmt.get(zone).formatToParts(new Date(ms))) o[part.type] = part.value;
    const y = /^B/.test(o.era || '') ? 1 - Number(o.year) : Number(o.year);
    const d = new Date(0);
    d.setUTCFullYear(y, Number(o.month) - 1, Number(o.day));
    d.setUTCHours(Number(o.hour) % 24, Number(o.minute), Number(o.second), 0);
    return d.getTime() - Math.floor(ms / 1000) * 1000;
  }
  /** Wall-clock time in a zone -> Unix ms (the zone's rules, from the browser's time-zone data). */
  function zonedToUtc(y, mo, d, hh, mm, zone) {
    const guessDate = new Date(0);
    guessDate.setUTCFullYear(y, mo - 1, d);
    guessDate.setUTCHours(hh, mm, 0, 0);
    const guess = guessDate.getTime();
    const off = tzOffsetMs(zone, guess);
    let t = guess - off;
    const off2 = tzOffsetMs(zone, t);
    if (off2 !== off) t = guess - off2;
    return t;
  }
  /** Today's civil date in the visitor's zone, as R.D. */
  function todayRd() {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: zoneEl.value || localZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const [y, m, d] = p.split('-').map(Number);
    return rdFromGregorian(y, m, d);
  }

  // ---- next anniversary in each calendar: the first one on or after today ----
  function nextIn(fromYear, make) {
    for (let y = fromYear; y < fromYear + 3; y++) { const r = make(y); if (r != null && r >= state.today) return { rd: r, y }; }
    return null;
  }
  const NEXT = {
    gregorian(b) {
      const g = gregorianFromRd(b), t = gregorianFromRd(state.today);
      return nextIn(t.y, (y) => rdFromGregorian(y, g.m, Math.min(g.d, gregorianMonthLength(y, g.m))));
    },
    julian(b) {
      const j = julianFromRd(b), t = julianFromRd(state.today);
      return nextIn(t.y, (y) => rdFromJulian(y, j.m, Math.min(j.d, julianMonthLength(y, j.m))));
    },
    iso(b) {
      const s = isoFromRd(b), t = isoFromRd(state.today);
      return nextIn(t.year, (y) => rdFromIso(y, Math.min(s.week, isoWeeksInYear(y)), s.weekday));
    },
    emt(b) {
      const s = isoFromRd(b), t = isoFromRd(state.today);
      return nextIn(t.year, (y) => { const p = emt.plusYears(s.year, s.emtDay, y - s.year); return rdFromIso(p.weekYear, quot(p.day, 7) + 1, mod(p.day, 7) + 1); });
    },
    french(b) {
      const f = frenchFromRd(b), t = frenchFromRd(state.today);
      if (!f || !t) return null;
      return nextIn(t.y, (y) => rdFromFrench(y, f.m, f.m === 13 ? Math.min(f.d, frenchYearLength(y) - 360) : f.d));
    },
    hebrew(b) {
      const h = hebrewFromRd(b), t = hebrewFromRd(state.today);
      return nextIn(t.y, (y) => {
        let m = h.m;
        if (h.m === 13 && !hebrewLeap(y)) m = 12; // Adar II -> Adar
        else if (h.m === 12 && !hebrewLeap(h.y) && hebrewLeap(y)) m = 13; // Adar of a common year -> Adar II
        return rdFromHebrew(y, m, Math.min(h.d, hebrewMonthLength(y, m)));
      });
    },
    islamic(b) {
      const i = islamicFromRd(b), t = islamicFromRd(state.today);
      if (!i || !t) return null;
      return nextIn(t.y, (y) => rdFromIslamic(y, i.m, Math.min(i.d, islamicMonthLength(y, i.m))));
    },
  };

  const state = { rd: 0, ms: 0, today: 0, timeGiven: false };

  function readInputs() {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateEl.value);
    if (!m) return false;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (y < 1 || mo < 1 || mo > 12 || d < 1 || d > gregorianMonthLength(y, mo)) return false;
    const tm = /^(\d{2}):(\d{2})/.exec(timeEl.value);
    state.timeGiven = !!tm;
    const hh = tm ? Number(tm[1]) : 12, mm = tm ? Number(tm[2]) : 0;
    state.rd = rdFromGregorian(y, mo, d);
    state.ms = zonedToUtc(y, mo, d, hh, mm, zoneEl.value);
    state.today = todayRd();
    return true;
  }

  function setRow(key, reading, nextText, note) {
    $(`r-${key}`).textContent = reading;
    $(`n-${key}`).textContent = nextText;
    if (note !== undefined) $(`x-${key}`).textContent = note;
  }
  function nextText(key) {
    const n = NEXT[key](state.rd);
    if (!n) return '—';
    const g = gregorianFromRd(n.rd);
    return `${wd(n.rd)} ${gText(g)}${n.rd === state.today ? ' (today!)' : ''}`;
  }

  function render() {
    const ok = readInputs();
    dateEl.setAttribute('aria-invalid', String(!ok));
    $('bd-error').hidden = ok;
    if (!ok) return;
    const rd = state.rd, g = gregorianFromRd(rd);
    const ns = emt.fromUnixMs(state.ms);

    $('bd-headline').textContent = `${wd(rd)} ${gText(g)}`;

    setRow('gregorian', `${wd(rd)} ${gText(g)}`, nextText('gregorian'));
    const j = julianFromRd(rd);
    setRow('julian', `${j.d} ${MONTHS[j.m - 1]} ${fmtY(j.y)}`, nextText('julian'),
      (() => { const lag = rdFromJulian(g.y, g.m, Math.min(g.d, julianMonthLength(g.y, g.m))) - rd; return lag === 0 ? 'The same as the Gregorian on this date.' : `${Math.abs(lag)} day${Math.abs(lag) === 1 ? '' : 's'} ${lag > 0 ? 'behind' : 'ahead of'} the Gregorian on this date.`; })());
    const s = isoFromRd(rd);
    setRow('iso', `${fmtY(s.year)}-W${pad(s.week)}-${s.weekday}`, nextText('iso'));
    // EMT: the instant, from the core.
    const stampEl = $('r-emt');
    stampEl.replaceChildren();
    const t = document.createElement('time'); const c = document.createElement('code'); t.append(c); stampEl.append(t);
    setStamp(t, ns, 3);
    $('n-emt').textContent = nextText('emt');
    $('x-emt').textContent = `Day ${pad(s.emtDay, 3)} of week-year ${fmtY(s.year)} (${emt.words(s.year, s.emtDay, 'display')}): in a calendar of whole weeks your birthday is a ${WEEKDAY_NAMES[s.weekday % 7]} every year.`;

    const f = frenchFromRd(rd);
    setRow('french', f ? frenchText(f) : 'before Year I (22 September 1792)', f ? nextText('french') : '—',
      !f ? 'The Republic’s calendar counts from 22 September 1792.' : f.rule === 'historic'
        ? 'A year the calendar was actually in force, with the year start that was kept.'
        : 'Not a year the calendar was in force: counted with Delambre’s reformed rule, which the Republic never adopted.');
    const h = hebrewFromRd(rd);
    setRow('hebrew', `${h.d} ${hebrewMonthName(h.y, h.m)} ${h.y} AM`, nextText('hebrew'));
    const i = islamicFromRd(rd);
    setRow('islamic', i ? `${i.d} ${ISLAMIC_MONTHS[i.m - 1]} ${i.y} AH` : 'before 1 Muharram 1 AH (16 July 622, Julian)', i ? nextText('islamic') : '—');

    // Day counts and clocks for the instant.
    const jd = state.ms / DAY_MS + 2440587.5;
    $('r-jd').textContent = jd.toFixed(5);
    $('x-jd').textContent = `Julian Day Number of the date: ${group(String(jdnFromRd(rd)))}. Julian Days begin at noon.`;
    const mjdEl = $('r-mjd'); mjdEl.replaceChildren(); const mc = document.createElement('code'); mc.textContent = emt.formatMjd(ns, 5); mjdEl.append(mc);
    { const u = Math.floor(state.ms / 1000); $('r-unix').textContent = (u < 0 ? '−' : '') + group(String(Math.abs(u))); }
    const beats = mod(state.ms + 3_600_000, DAY_MS) / 86_400;
    $('r-beats').textContent = `@${pad(Math.floor(beats), 3)}`;
    $('x-time').textContent = (state.timeGiven ? '' : 'No time given, so noon is used. ') + TIME_HINT;

    // Fun facts.
    const doy = rd - rdFromGregorian(g.y, 1, 1) + 1;
    const ageG = gregorianFromRd(state.today).y - g.y;
    const facts = [
      `It was a ${wd(rd)}, the ${ordinal(doy)} day of ${fmtY(g.y)}.`,
      `It was day ${group(String(rd))} counting from 1 January AD 1 (the “rata die” count calendar programmers use).`,
    ];
    if (h && i && rd <= state.today) {
      const hy = hebrewFromRd(state.today).y - h.y, iy = islamicFromRd(state.today).y - i.y;
      if (i) facts.push(`Twelve lunar months make a short year: since then about ${iy} Islamic years have begun, against about ${ageG} Gregorian and ${hy} Hebrew years.`);
    }
    $('bd-facts').replaceChildren(...facts.map((x) => { const li = document.createElement('li'); li.textContent = x; return li; }));

    // Share link: this page's own address only.
    const q = new URLSearchParams({ d: dateEl.value });
    if (state.timeGiven) q.set('t', timeEl.value.slice(0, 5));
    q.set('z', zoneEl.value);
    const url = `${location.pathname}?${q}`;
    history.replaceState(null, '', url);
    $('bd-share').textContent = location.origin + url;
    tickAge();
  }

  // ---- age in millidays, ticking ----
  function tickAge() {
    if (!state.ms) return;
    const now = emt.fromUnixMs(Date.now()), born = emt.fromUnixMs(state.ms);
    const gap = now - born;
    const el = $('bd-age');
    if (gap < 0n) { el.textContent = 'not born yet'; $('bd-age-next').textContent = ''; return; }
    const md = emt.formatDuration(gap, 'md', 3); // e.g. '12345678.901md'
    const [whole, frac] = md.replace('md', '').split('.');
    el.textContent = `${group(whole)}.${frac}`;
    // Next round milestone: the next whole million millidays (a thousand days).
    const step = 1_000_000n * emt.NS_PER_DAY / 1000n;
    const k = gap / step + 1n;
    const at = born + k * step;
    const atMs = Number(at / 1_000_000n);
    const mg = gregorianFromRd(Math.floor(atMs / DAY_MS) + RD_UNIX);
    $('bd-age-next').textContent = `Your ${group(String(k * 1_000_000n))}th milliday — ${group(String(k * 1000n))} days — begins at ${emt.formatStamp(at, 3)}, ${gText(mg)} (UTC).`;
  }
  setInterval(tickAge, 864);

  // ---- wiring ----
  for (const el of [dateEl, timeEl, zoneEl]) el.addEventListener('input', render);
  zoneEl.addEventListener('change', render);
  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => {
    const [d, t, z] = b.dataset.example.split('|');
    dateEl.value = d; timeEl.value = t || ''; if (z && zones.includes(z)) zoneEl.value = z;
    render();
  }));
  $('bd-today').addEventListener('click', () => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: zoneEl.value, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    dateEl.value = p; timeEl.value = ''; render();
  });

  // Start from the link, else the worked example in the page.
  const q = new URLSearchParams(location.search);
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '')) {
    dateEl.value = q.get('d');
    timeEl.value = /^\d{2}:\d{2}$/.test(q.get('t') || '') ? q.get('t') : '';
    zoneEl.value = zones.includes(q.get('z')) ? q.get('z') : localZone();
  } else {
    zoneEl.value = zones.includes(dateEl.dataset.zone) ? dateEl.dataset.zone : localZone();
  }
  document.querySelector('.bd-app').hidden = false;
  render();
}
