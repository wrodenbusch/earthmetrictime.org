// Earth Metric Time core. Dependency-free ES module; a port of reference/emt_ref.py.
//
// Instants are BigInt nanoseconds since the Unix epoch (POSIX time: every day is
// exactly 86 400 s). All divisions are FLOOR divisions; fractions are TRUNCATED,
// never rounded. No binary floating point anywhere in this file.
//
// Naming rule (SPEC §2): there is no field called plain `year`. It is `weekYear`.

export const NS_PER_DAY = 86_400_000_000_000n;
export const MJD_UNIX_EPOCH = 40_587n; // MJD of 1970-01-01
export const MAX_FRACTION_DIGITS = 18;
export const SPEC_VERSION = '1.0-draft7'; // the vectors this core is tested against

export class EmtError extends RangeError {}

const big = (v) => (typeof v === 'bigint' ? v : BigInt(v));

// ---------- floor arithmetic (BigInt `/` and `%` truncate toward zero) ----------

export function floorDiv(a, b) {
  const q = a / b;
  return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q;
}

export function floorMod(a, b) {
  const r = a % b;
  return (r !== 0n && (r < 0n) !== (b < 0n)) ? r + b : r;
}

// ---------- calendar arithmetic ----------

/** Days since 1970-01-01 of a proleptic Gregorian date. */
export function daysFromCivil(y, m, d) {
  y = big(y); m = big(m); d = big(d);
  if (m <= 2n) y -= 1n;
  const era = floorDiv(y, 400n);
  const yoe = y - era * 400n;
  const doy = floorDiv(153n * (m + (m > 2n ? -3n : 9n)) + 2n, 5n) + d - 1n;
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy;
  return era * 146097n + doe - 719468n;
}

/** Proleptic Gregorian { y, m, d } of a day (days since 1970-01-01). */
export function civilFromDays(unixDay) {
  const z = big(unixDay) + 719468n;
  const era = floorDiv(z, 146097n);
  const doe = z - era * 146097n;
  const yoe = (doe - doe / 1460n + doe / 36524n - doe / 146096n) / 365n;
  const doy = doe - (365n * yoe + yoe / 4n - yoe / 100n);
  const mp = (5n * doy + 2n) / 153n;
  const d = doy - (153n * mp + 2n) / 5n + 1n;
  const m = mp + (mp < 10n ? 3n : -9n);
  return { y: yoe + era * 400n + (m <= 2n ? 1n : 0n), m, d };
}

/** 0 = Monday … 6 = Sunday. 1970-01-01 was a Thursday. */
export function weekdayOfUnixDay(unixDay) {
  return floorMod(big(unixDay) + 3n, 7n);
}

/** Unix day of day 0 of a week-year: the Monday of the week containing 4 January. */
export function yearStart(weekYear) {
  const jan4 = daysFromCivil(big(weekYear), 1n, 4n);
  return jan4 - weekdayOfUnixDay(jan4);
}

/** 364 or 371. */
export function yearLength(weekYear) {
  const y = big(weekYear);
  return Number(yearStart(y + 1n) - yearStart(y));
}

export function isLongYear(weekYear) {
  return yearLength(weekYear) === 371;
}

/**
 * Every field of an instant.
 * @param {bigint} ns nanoseconds since the Unix epoch
 */
export function fromUnixNs(ns) {
  ns = big(ns);
  const unixDay = floorDiv(ns, NS_PER_DAY);
  const nsOfDay = floorMod(ns, NS_PER_DAY);
  const wd = weekdayOfUnixDay(unixDay);
  const weekYearBig = civilFromDays(unixDay - wd + 3n).y; // the year of this week's Thursday
  const day = Number(unixDay - yearStart(weekYearBig));
  const weekYear = Number(weekYearBig);
  return {
    weekYear,
    day,
    nsOfDay,
    weekday: Number(wd),
    week: Math.floor(day / 7),
    quarter: Math.floor(day / 91),
    leapWeek: day >= 364,
    longYear: isLongYear(weekYearBig),
    mjdDay: unixDay + MJD_UNIX_EPOCH,
    unixDay,
  };
}

export function toUnixNs(weekYear, day, nsOfDay = 0n) {
  nsOfDay = big(nsOfDay);
  if (!Number.isInteger(day) || day < 0 || day >= yearLength(weekYear)) {
    throw new EmtError('day out of range for year');
  }
  if (nsOfDay < 0n || nsOfDay >= NS_PER_DAY) throw new EmtError('time of day out of range');
  return (yearStart(weekYear) + BigInt(day)) * NS_PER_DAY + nsOfDay;
}

/** Same day number n years on. A leap-week day landing in a short year clamps to day 363. */
export function plusYears(weekYear, day, n, overflow = 'clamp') {
  const y = weekYear + n;
  let clamped = false;
  if (day >= yearLength(y)) {
    if (overflow !== 'clamp') throw new EmtError('no such day in target year');
    day = 363;
    clamped = true;
  }
  return { weekYear: y, day, clamped };
}

// ---------- instants and the platform clock ----------

/** Milliseconds since the Unix epoch (Date.now(), Date#getTime()) -> ns. */
export function fromUnixMs(ms) {
  return BigInt(Math.floor(ms)) * 1_000_000n;
}

export function fromDate(date) {
  return fromUnixMs(date.getTime());
}

/** ns -> Date, floored to the millisecond. */
export function toDate(ns) {
  return new Date(Number(floorDiv(big(ns), 1_000_000n)));
}

// ---------- formatting (fractions are TRUNCATED, never rounded) ----------

function checkPrecision(p, min = 0) {
  if (!Number.isInteger(p) || p < min || p > MAX_FRACTION_DIGITS) {
    throw new EmtError(`precision must be an integer from ${min} to ${MAX_FRACTION_DIGITS}`);
  }
}

export function fracDigits(nsOfDay, precision) {
  if (!precision) return '';
  return (big(nsOfDay) * 10n ** BigInt(precision) / NS_PER_DAY).toString().padStart(precision, '0');
}

export function fmtYear(y) {
  const n = big(y);
  const abs = n < 0n ? -n : n;
  return (n < 0n ? '-' : '') + abs.toString().padStart(4, '0');
}

const pad3 = (n) => String(n).padStart(3, '0');

function stamp(ns, precision, sep) {
  checkPrecision(precision);
  const f = fromUnixNs(ns);
  return `${fmtYear(f.weekYear)}${sep}${pad3(f.day)}` +
    (precision ? '.' + fracDigits(f.nsOfDay, precision) : '');
}

/** '2026@346.53412'. Precision 0 gives the date alone, '2026@346'. */
export function formatStamp(ns, precision = 5) { return stamp(ns, precision, '@'); }

/** '2026emt346.53412' — the one fallback for identifiers that forbid '@'. */
export function formatRestricted(ns, precision = 5) { return stamp(ns, precision, 'emt'); }

/** '2026%40346.53412' — for use inside a URL path or query. */
export function formatUrl(ns, precision = 5) { return stamp(ns, precision, '%40'); }

/** '@346.534' — DISPLAY ONLY (year implied). Never stored, never parsed. */
export function formatShort(ns, precision = 3) {
  checkPrecision(precision);
  const f = fromUnixNs(ns);
  return `@${pad3(f.day)}` + (precision ? '.' + fracDigits(f.nsOfDay, precision) : '');
}

/** '534emt' or '534.12emt': millidays, then decimals of a milliday. Precision >= 3. */
export function formatTime(ns, precision = 3) {
  checkPrecision(precision);
  if (precision < 3) throw new EmtError('a time alone has at least three digits');
  const d = fracDigits(floorMod(big(ns), NS_PER_DAY), precision);
  return d.slice(0, 3) + (precision > 3 ? '.' + d.slice(3) : '') + 'emt';
}

/** '.534' — clock faces only. */
export function formatClock(ns, precision = 3) {
  checkPrecision(precision);
  if (precision < 1) throw new EmtError('precision must be at least 1');
  return '.' + fracDigits(floorMod(big(ns), NS_PER_DAY), precision);
}

/** 'mjd61384.53412'. A real number; truncated toward minus infinity. */
export function formatMjd(ns, precision = 5) {
  checkPrecision(precision);
  const scale = 10n ** BigInt(precision);
  let units = floorDiv((big(ns) + MJD_UNIX_EPOCH * NS_PER_DAY) * scale, NS_PER_DAY);
  const sign = units < 0n ? '-' : '';
  if (units < 0n) units = -units;
  const whole = units / scale;
  const frac = units % scale;
  return `mjd${sign}${whole}` + (precision ? '.' + frac.toString().padStart(precision, '0') : '');
}

// ---------- parsing (strict) ----------

const STAMP = /^(-?)([0-9]{4,})(@|emt)([0-9]{3})(?:\.([0-9]{1,18}))?$/;
const MJD = /^(?:mjd|MJD ?)(-?)([0-9]+)(?:\.([0-9]{1,18}))?$/;
const TIME = /^([0-9]{3})(?:\.([0-9]{1,15}))?(?:emt| EMT)$/;

// `$` would also match before a trailing newline in some engines' multiline modes; JavaScript's
// does not without the `m` flag, but a string containing any newline is rejected outright.
const strict = (s) => typeof s === 'string' && !/[\n\r]/.test(s);

// Earliest whole nanosecond inside [units/scale, (units+1)/scale) days; if the interval is
// narrower than a nanosecond and contains none, the floor of its start. This makes
// parse(format(t, p)) === t exactly once p >= 14, and format(parse(s), p) === s for every s
// that format can produce.
function earliest(units, scale) {
  const c = -floorDiv(-units * NS_PER_DAY, scale); // ceiling of the interval start
  return c * scale < (units + 1n) * NS_PER_DAY ? c : floorDiv(units * NS_PER_DAY, scale);
}

function fracToNs(digits) {
  return digits ? earliest(BigInt(digits), 10n ** BigInt(digits.length)) : 0n;
}

/**
 * Stamp ('2026@346.534'), restricted form ('2026emt346.534') or MJD ('mjd61384.534',
 * 'MJD 61384.534') -> unix ns: the earliest nanosecond inside the named interval. Throws EmtError.
 */
export function parse(s) {
  if (!strict(s)) throw new EmtError('not an Earth Metric Time string');
  let m = STAMP.exec(s);
  if (m) {
    const [, sign, y, , d, f] = m;
    if ((y.length > 4 && y[0] === '0') || (sign && BigInt(y) === 0n)) {
      throw new EmtError('non-canonical year');
    }
    const wy = sign ? -BigInt(y) : BigInt(y);
    const day = Number(d);
    if (BigInt(day) >= yearStart(wy + 1n) - yearStart(wy)) {
      throw new EmtError('day out of range for year');
    }
    return (yearStart(wy) + BigInt(day)) * NS_PER_DAY + fracToNs(f);
  }
  m = MJD.exec(s);
  if (m) {
    const [, sign, n, fr] = m;
    const f = fr || '';
    if (n.length > 1 && n[0] === '0') throw new EmtError('non-canonical day count');
    let units = BigInt(n + f);
    if (sign) {
      if (units === 0n) throw new EmtError('negative zero');
      units = -units;
    }
    return earliest(units, 10n ** BigInt(f.length)) - MJD_UNIX_EPOCH * NS_PER_DAY;
  }
  throw new EmtError(`not an Earth Metric Time string: ${JSON.stringify(s)}`);
}

/** Accepts the '%40' spelling as well as '@'. */
export function parseUrl(s) {
  if (typeof s !== 'string') throw new EmtError('not an Earth Metric Time string');
  return parse(s.replace('%40', '@'));
}

/** '534emt', '534.12emt', '534 EMT' -> ns of day (a time alone is not an instant). */
export function parseTime(s) {
  const m = strict(s) ? TIME.exec(s) : null;
  if (!m) throw new EmtError(`not an Earth Metric Time time of day: ${JSON.stringify(s)}`);
  return fracToNs(m[1] + (m[2] || ''));
}

// ---------- durations ----------

// Named units (SPEC §3b), in nanoseconds.
export const DAY = NS_PER_DAY;                // d
export const DECIDAY = NS_PER_DAY / 10n;      // dd   2 h 24 min
export const CENTIDAY = NS_PER_DAY / 100n;    // cd   14 min 24 s
export const MILLIDAY = NS_PER_DAY / 1000n;   // md   86.4 s
export const MICRODAY = NS_PER_DAY / 1_000_000n; // ud 0.0864 s
/** [name, symbol, ns], largest first. */
export const DURATION_UNITS = [['DAY', 'd', DAY], ['DECIDAY', 'dd', DECIDAY], ['CENTIDAY', 'cd', CENTIDAY],
  ['MILLIDAY', 'md', MILLIDAY], ['MICRODAY', 'ud', MICRODAY]];

const UNITS = { d: 1n, dd: 10n, cd: 100n, md: 1000n, ud: 1_000_000n, 'µd': 1_000_000n };

/** Decimal days ('0.062d'), millidays ('62.500md') or microdays ('ud'). Truncated toward zero. */
export function formatDuration(ns, unit = 'd', precision = 3) {
  ns = big(ns);
  if (!(unit in UNITS)) throw new EmtError('unit must be d, dd, cd, md or ud');
  checkPrecision(precision);
  const p = 10n ** BigInt(precision);
  const units = (ns < 0n ? -ns : ns) * UNITS[unit] * p / NS_PER_DAY;
  const sign = ns < 0n && units ? '-' : '';
  return `${sign}${units / p}` + (precision ? '.' + (units % p).toString().padStart(precision, '0') : '') +
    (unit === 'µd' ? 'ud' : unit);
}

const DUR = /^(-?)([0-9]+)(?:\.([0-9]{1,18}))?(d|dd|cd|md|ud|µd)$/;

/**
 * '0.0625d', '62.5md', '10ud', '-1.5d' -> signed nanoseconds: the smallest magnitude that formats
 * back to the same digits (else truncated toward zero).
 * No whitespace; canonical integer part (no leading zeros except a single 0).
 */
export function parseDuration(s) {
  const m = strict(s) ? DUR.exec(s) : null;
  if (!m) throw new EmtError(`not an Earth Metric Time duration: ${JSON.stringify(s)}`);
  const [, sign, n, fr, unit] = m;
  const f = fr || '';
  if (n.length > 1 && n[0] === '0') throw new EmtError('non-canonical duration');
  const ns = earliest(BigInt(n + f), UNITS[unit] * 10n ** BigInt(f.length)); // same rule as instants, on the magnitude
  return sign ? -ns : ns;
}

// ---------- durations in words (SPEC §3b) ----------

const DW_FORMAL = { d: ['day', 'days'], dd: ['deciday', 'decidays'], cd: ['centiday', 'centidays'],
  md: ['milliday', 'millidays'], ud: ['microday', 'microdays'] };
const DW_SHORT = { d: ['day', 'days'], dd: ['deci', 'deci'], cd: ['centi', 'centi'],
  md: ['milli', 'milli'], ud: ['micro', 'micro'] };

/** The largest unit of which the duration holds at least one whole; microdays below that. */
function autoUnit(ns) {
  const a = ns < 0n ? -ns : ns;
  for (const [, sym, size] of DURATION_UNITS) if (a >= size) return sym;
  return 'ud';
}

/**
 * '2 centi' (style 'short') or '2 centidays' ('formal'). The number is formatDuration's number
 * (truncated toward zero); the name is singular only when that number is exactly '1' or '-1'.
 * unit 'auto' picks the largest unit with a whole count of at least 1 (30 minutes -> '2 centi').
 */
export function durationWords(ns, unit = 'auto', style = 'short', precision = 0) {
  ns = big(ns);
  if (unit === 'auto') unit = autoUnit(ns);
  if (unit === 'µd') unit = 'ud';
  const table = { short: DW_SHORT, formal: DW_FORMAL }[style];
  if (!table) throw new EmtError('style must be short or formal');
  if (!table[unit]) throw new EmtError('unit must be auto, d, dd, cd, md or ud');
  const num = formatDuration(ns, unit, precision).slice(0, -unit.length);
  const names = table[unit];
  return `${num} ${num.replace(/^-/, '') === '1' ? names[0] : names[1]}`;
}

const DW_RX = /^(-?[0-9]+(?:\.[0-9]{1,18})?) ([a-z]+)$/;
const DW_WORDS = {};
for (const sym of Object.keys(DW_FORMAL)) {
  for (const t of [DW_FORMAL, DW_SHORT]) {
    if (!(t[sym][0] in DW_WORDS)) DW_WORDS[t[sym][0]] = [sym, 'one'];
    DW_WORDS[t[sym][1]] = [sym, t[sym][1] !== t[sym][0] ? 'many' : 'any'];
  }
}

/**
 * Strict inverse of durationWords: '2 centi', '1 deciday', '0.5 days' -> signed ns (the same
 * earliest-instant rule as parseDuration). Singular name only with the number exactly '1' or '-1'.
 */
export function parseDurationWords(s) {
  const m = strict(s) ? DW_RX.exec(s) : null;
  if (!m || !Object.hasOwn(DW_WORDS, m[2])) throw new EmtError(`not an Earth Metric Time duration in words: ${JSON.stringify(s)}`);
  const [sym, number] = DW_WORDS[m[2]];
  const one = m[1].replace(/^-/, '') === '1';
  if (number === 'one' && !one) throw new EmtError('singular unit name needs the number 1');
  if (number === 'many' && one) throw new EmtError('plural unit name with the number 1');
  return parseDuration(m[1] + sym);
}

// ---------- speech ----------

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/**
 * English spoken form of a three-digit time (SPEC §3): 534 -> 'five thirty-four E M T'.
 * First digit as a word, then the last two digits as a number: '00' is 'hundred', '0n' is 'oh n'.
 * Takes the milliday count 0–999, as a number or as its three digits ('007').
 */
export function spoken(millidays) {
  const n = typeof millidays === 'string' && /^[0-9]{1,3}$/.test(millidays) ? Number(millidays) : millidays;
  if (!Number.isInteger(n) || n < 0 || n > 999) throw new EmtError('millidays out of range');
  const h = Math.floor(n / 100), r = n % 100;
  let tail;
  if (r === 0) tail = 'hundred';
  else if (r < 10) tail = `oh ${ONES[r]}`;
  else if (r < 20) tail = ONES[r];
  else tail = TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : '');
  return `${ONES[h]} ${tail} E M T`;
}

/** Spoken form of the time of day of an instant. */
export function spokenAt(ns) {
  return spoken(Number(floorMod(big(ns), NS_PER_DAY) * 1000n / NS_PER_DAY));
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ---------- dates in words (SPEC §3a, English) ----------
// Days count from 0 (a measurement); weeks, weekdays and quarters are labels and count from 1.

export const SEASONS = ['Winter', 'Spring', 'Summer', 'Fall'];

/** 1 -> '1st', 11 -> '11th', 22 -> '22nd'. */
export function ordinal(n) {
  const t = ((n % 100) + 100) % 100, o = ((n % 10) + 10) % 10;
  const suf = t >= 10 && t <= 20 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[o] || 'th');
  return `${n}${suf}`;
}

/** 1-based display labels of a day of a week-year. The leap week has no quarter number. */
export function labels(weekYear, day) {
  if (!Number.isInteger(day) || day < 0 || day >= yearLength(weekYear)) {
    throw new EmtError('day out of range for year');
  }
  const leap = day >= 364;
  return {
    isoWeek: Math.floor(day / 7) + 1,
    isoWeekday: (day % 7) + 1,
    quarterNumber: leap ? null : Math.floor(day / 91) + 1,
    weekOfQuarter: leap ? null : Math.floor((day % 91) / 7) + 1,
    // draft 7: optional four-week moons (1–13), day of moon 1–28; none in the leap week
    moon: leap ? null : Math.floor(day / 28) + 1,
    dayOfMoon: leap ? null : (day % 28) + 1,
    weekdayName: WEEKDAYS[day % 7],
    leapWeek: leap,
  };
}

export const WORD_STYLES = ['day', 'quarter', 'season', 'year', 'week', 'display', 'moon'];

/** English written-out form. style: day | quarter | season | year | week | display | moon. */
export function words(weekYear, day, style = 'quarter') {
  const L = labels(weekYear, day);
  const wd = L.weekdayName, y = fmtYear(weekYear);
  if (style === 'day') return `${y} day ${pad3(day)}`;
  if (style === 'display') return L.leapWeek ? `${wd} · leap week` : `${wd} · week ${L.isoWeek} · Q${L.quarterNumber}`;
  if (L.leapWeek && (style === 'quarter' || style === 'season' || style === 'moon')) return `leap ${wd} ${y}`;
  if (style === 'moon') return `moon ${L.moon}, day ${L.dayOfMoon}, ${y}`;
  if (style === 'quarter') return `the ${ordinal(L.weekOfQuarter)} ${wd} of Q${L.quarterNumber} ${y}`;
  if (style === 'season') return `the ${ordinal(L.weekOfQuarter)} ${wd} of ${SEASONS[L.quarterNumber - 1]} ${y}`;
  if (style === 'year') return `the ${ordinal(L.isoWeek)} ${wd} of ${y}`;
  if (style === 'week') return `${wd} of week ${L.isoWeek}, ${y}`;
  throw new EmtError('unknown style');
}

const W_YEAR = '(-?[0-9]{4,})';
const W_WD = '(' + WEEKDAYS.join('|') + ')';
const W_ORD = '([1-9][0-9]?)(st|nd|rd|th)';
const W_PATTERNS = [
  ['day', new RegExp(`^${W_YEAR} day ([0-9]{3})$`)],
  ['quarter', new RegExp(`^the ${W_ORD} ${W_WD} of Q([1-4]) ${W_YEAR}$`)],
  ['season', new RegExp(`^the ${W_ORD} ${W_WD} of (Winter|Spring|Summer|Fall|Autumn) ${W_YEAR}$`)],
  ['year', new RegExp(`^the ${W_ORD} ${W_WD} of ${W_YEAR}$`)],
  ['week', new RegExp(`^${W_WD} of week ([1-9][0-9]?), ${W_YEAR}$`)],
  ['leap', new RegExp(`^leap ${W_WD} ${W_YEAR}$`)],
  ['moon', new RegExp(`^moon ([1-9][0-9]?), day ([1-9][0-9]?), ${W_YEAR}$`)],
];

function wordsYear(s) {
  const digits = s.replace(/^-/, '');
  if ((s[0] === '-' && /^0+$/.test(digits)) || (digits.length > 4 && digits[0] === '0')) {
    throw new EmtError('non-canonical year');
  }
  const n = Number(s);
  if (!Number.isSafeInteger(n)) throw new EmtError('year out of range');
  return n;
}

/**
 * Strict inverse of words(): -> { weekYear, day }. Exact casing and spacing; the ordinal suffix
 * must be the correct one for the number; 'Autumn' is accepted for 'Fall'. Throws EmtError.
 */
export function parseWords(s) {
  if (!strict(s)) throw new EmtError('not an Earth Metric Time date in words');
  for (const [kind, rx] of W_PATTERNS) {
    const m = rx.exec(s);
    if (!m) continue;
    const g = m.slice(1);
    let y, d;
    if (kind === 'day') { y = wordsYear(g[0]); d = Number(g[1]); }
    else if (kind === 'moon') {
      const mo = Number(g[0]), dm = Number(g[1]);
      if (!(mo >= 1 && mo <= 13 && dm >= 1 && dm <= 28)) throw new EmtError('a year has 13 moons of 28 days');
      y = wordsYear(g[2]); d = (mo - 1) * 28 + dm - 1;
    } else if (kind === 'leap') { y = wordsYear(g[1]); d = 364 + WEEKDAYS.indexOf(g[0]); }
    else if (kind === 'week') { y = wordsYear(g[2]); d = (Number(g[1]) - 1) * 7 + WEEKDAYS.indexOf(g[0]); }
    else {
      const n = Number(g[0]);
      if (ordinal(n) !== `${n}${g[1]}`) throw new EmtError('wrong ordinal suffix');
      const w = WEEKDAYS.indexOf(g[2]);
      if (kind === 'year') { y = wordsYear(g[3]); d = (n - 1) * 7 + w; }
      else {
        const q = kind === 'quarter' ? Number(g[3]) - 1 : (g[3] === 'Autumn' ? 3 : SEASONS.indexOf(g[3]));
        y = wordsYear(g[4]);
        if (n > 13) throw new EmtError('a quarter has 13 weeks');
        d = q * 91 + (n - 1) * 7 + w;
      }
    }
    if (d < 0 || d >= yearLength(y)) throw new EmtError('no such day in that year');
    return { weekYear: y, day: d };
  }
  throw new EmtError(`not an Earth Metric Time date in words: ${JSON.stringify(s)}`);
}

// ---------- recurrences ----------

/** Day number of the nth (1–13, or −1…−13 from the end) weekday (1 = Monday) of a quarter (1–4). */
export function nthWeekdayOfQuarter(weekYear, quarterNumber, n, isoWeekday) {
  if (!(quarterNumber >= 1 && quarterNumber <= 4) || !(isoWeekday >= 1 && isoWeekday <= 7) ||
      n === 0 || !(n >= -13 && n <= 13) || ![quarterNumber, n, isoWeekday].every(Number.isInteger)) {
    throw new EmtError('out of range');
  }
  const week = n > 0 ? n - 1 : 13 + n;
  return (quarterNumber - 1) * 91 + week * 7 + isoWeekday - 1;
}

/** Day number of the nth (1…52/53, or negative from the end) weekday of a week-year. */
export function nthWeekdayOfYear(weekYear, n, isoWeekday) {
  const weeks = yearLength(weekYear) / 7;
  if (!(isoWeekday >= 1 && isoWeekday <= 7) || n === 0 || !(n >= -weeks && n <= weeks) ||
      ![n, isoWeekday].every(Number.isInteger)) {
    throw new EmtError('out of range');
  }
  const week = n > 0 ? n - 1 : weeks + n;
  return week * 7 + isoWeekday - 1;
}

/** Start (00:00 UTC) of the next nth-weekday-of-the-quarter strictly after an instant -> unix ns. */
export function nextQuarterly(afterNs, n, isoWeekday) {
  afterNs = big(afterNs);
  const y = fromUnixNs(afterNs).weekYear;
  for (const yy of [y, y + 1]) {
    for (const q of [1, 2, 3, 4]) {
      const t = toUnixNs(yy, nthWeekdayOfQuarter(yy, q, n, isoWeekday));
      if (t > afterNs) return t;
    }
  }
  throw new EmtError('unreachable');
}
