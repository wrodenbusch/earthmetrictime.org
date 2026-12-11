// Runs the site's JavaScript EMT core against the shared conformance vectors.
//   node test/vectors.test.mjs [path/to/vectors.json]
// The vectors live in the code repository (metric-time/vectors/vectors.json); by default this
// looks for a checkout beside this one. Set EMT_VECTORS or pass a path to point elsewhere.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as emt from '../assets/emt.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const path = process.argv[2] || process.env.EMT_VECTORS || here + '../../metric-time/vectors/vectors.json';
if (!existsSync(path)) {
  console.error(`vectors not found at ${path}\nPass the path as an argument or set EMT_VECTORS.`);
  process.exit(2);
}
const v = JSON.parse(readFileSync(path, 'utf8'));

let checks = 0;
const failures = [];
const counts = {};
function eq(section, label, got, want) {
  checks++;
  counts[section] = (counts[section] || 0) + 1;
  if (got !== want) failures.push(`${section}: ${label}: got ${String(got)}, want ${String(want)}`);
}
function throws(section, label, fn) {
  checks++;
  counts[section] = (counts[section] || 0) + 1;
  try {
    const r = fn();
    failures.push(`${section}: ${label}: accepted (-> ${String(r)}), must be rejected`);
  } catch (e) {
    if (!(e instanceof emt.EmtError)) failures.push(`${section}: ${label}: threw ${e}`);
  }
}

const FORMATS = {
  date: (ns) => emt.formatStamp(ns, 0),
  stamp3: (ns) => emt.formatStamp(ns, 3),
  stamp5: (ns) => emt.formatStamp(ns, 5),
  stamp9: (ns) => emt.formatStamp(ns, 9),
  restricted3: (ns) => emt.formatRestricted(ns, 3),
  url3: (ns) => emt.formatUrl(ns, 3),
  short3: (ns) => emt.formatShort(ns, 3),
  time3: (ns) => emt.formatTime(ns, 3),
  time5: (ns) => emt.formatTime(ns, 5),
  clock3: (ns) => emt.formatClock(ns, 3),
  clock5: (ns) => emt.formatClock(ns, 5),
  mjd0: (ns) => emt.formatMjd(ns, 0),
  mjd3: (ns) => emt.formatMjd(ns, 3),
  mjd5: (ns) => emt.formatMjd(ns, 5),
};
const FIELDS = {
  week_year: (f) => f.weekYear,
  day: (f) => f.day,
  ns_of_day: (f) => f.nsOfDay.toString(),
  weekday: (f) => f.weekday,
  week: (f) => f.week,
  quarter: (f) => f.quarter,
  leap_week: (f) => f.leapWeek,
  long_year: (f) => f.longYear,
  mjd_day: (f) => Number(f.mjdDay),
};

const unknown = new Set();
for (const row of v.instants) {
  const ns = BigInt(row.unix_ns);
  const f = emt.fromUnixNs(ns);
  for (const [k, want] of Object.entries(row)) {
    if (k === 'unix_ns') continue;
    if (FIELDS[k]) eq('instants', `${row.unix_ns} ${k}`, FIELDS[k](f), want);
    else if (FORMATS[k]) eq('instants', `${row.unix_ns} ${k}`, FORMATS[k](ns), want);
    else unknown.add(k);
  }
  // Round trips: fields -> instant, and the parse/format bracket of SPEC §3.
  eq('instants', `${row.unix_ns} toUnixNs`, emt.toUnixNs(f.weekYear, f.day, f.nsOfDay), ns);
  for (const p of [0, 3, 5, 9]) { // 10^-p day is a whole number of nanoseconds up to p = 9
    const lo = emt.parse(emt.formatStamp(ns, p));
    const width = emt.NS_PER_DAY / 10n ** BigInt(p);
    eq('instants', `${row.unix_ns} bracket p=${p}`, lo <= ns && ns < lo + width, true);
    const lm = emt.parse(emt.formatMjd(ns, p));
    eq('instants', `${row.unix_ns} mjd bracket p=${p}`, lm <= ns && ns < lm + width, true);
  }
  eq('instants', `${row.unix_ns} restricted round trip`, emt.parse(emt.formatRestricted(ns, 9)), emt.parse(emt.formatStamp(ns, 9)));
  eq('instants', `${row.unix_ns} url round trip`, emt.parseUrl(emt.formatUrl(ns, 9)), emt.parse(emt.formatStamp(ns, 9)));
}
if (unknown.size) failures.push(`instants: vector keys with no check: ${[...unknown].join(', ')}`);

for (const c of v.parse_ok) eq('parse_ok', c.input, emt.parse(c.input).toString(), c.unix_ns);
for (const s of v.parse_bad) throws('parse_bad', JSON.stringify(s), () => emt.parse(s));
for (const c of v.parse_url_ok) eq('parse_url_ok', c.input, emt.parseUrl(c.input).toString(), c.unix_ns);
for (const c of v.time_ok) eq('time_ok', c.input, emt.parseTime(c.input).toString(), c.ns_of_day);
for (const s of v.time_bad) throws('time_bad', JSON.stringify(s), () => emt.parseTime(s));
for (const c of v.years) {
  eq('years', `${c.week_year} start`, Number(emt.yearStart(c.week_year)), c.start_unix_day);
  eq('years', `${c.week_year} length`, emt.yearLength(c.week_year), c.length);
  eq('years', `${c.week_year} long`, emt.isLongYear(c.week_year), c.length === 371);
}
for (const c of v.plus_years) {
  const label = `${c.week_year}@${c.day} +${c.years}`;
  if (c.error || c.result_week_year === undefined) {
    throws('plus_years', label, () => emt.plusYears(c.week_year, c.day, c.years, 'error'));
    continue;
  }
  const r = emt.plusYears(c.week_year, c.day, c.years);
  eq('plus_years', label + ' year', r.weekYear, c.result_week_year);
  eq('plus_years', label + ' day', r.day, c.result_day);
  eq('plus_years', label + ' clamped', r.clamped, c.clamped);
  if (c.clamped) throws('plus_years', label + ' strict mode', () => emt.plusYears(c.week_year, c.day, c.years, 'error'));
}
const DUR = { d3: ['d', 3], d6: ['d', 6], md1: ['md', 1], md0: ['md', 0], ud0: ['ud', 0] };
for (const c of v.durations) {
  for (const [k, want] of Object.entries(c)) {
    if (k === 'ns') continue;
    if (!DUR[k]) { failures.push(`durations: vector key with no check: ${k}`); continue; }
    eq('durations', `${c.ns} ${k}`, emt.formatDuration(BigInt(c.ns), ...DUR[k]), want);
  }
}

for (const row of v.roundtrip || []) {
  const ns = BigInt(row.unix_ns);
  for (const [k, want] of Object.entries(row)) {
    let m;
    if (k === 'unix_ns') continue;
    if ((m = /^stamp(\d+)$/.exec(k))) eq('roundtrip', `${row.unix_ns} ${k}`, emt.formatStamp(ns, +m[1]), want);
    else if ((m = /^mjd(\d+)$/.exec(k))) {
      eq('roundtrip', `${row.unix_ns} ${k}`, emt.formatMjd(ns, +m[1]), want);
      eq('roundtrip', `${row.unix_ns} ${k} parsed`, emt.parse(want).toString(), row[`parsed${m[1]}`]);
    } else if ((m = /^parsed(\d+)$/.exec(k))) {
      const back = emt.parse(row[`stamp${m[1]}`]);
      eq('roundtrip', `${row.unix_ns} ${k}`, back.toString(), want);
      eq('roundtrip', `${row.unix_ns} ${k} reformat`, emt.formatStamp(back, +m[1]), row[`stamp${m[1]}`]);
    } else if ((m = /^time(\d+)$/.exec(k))) {
      eq('roundtrip', `${row.unix_ns} ${k}`, emt.formatTime(ns, +m[1]), want);
      eq('roundtrip', `${row.unix_ns} ${k} parsed`, emt.parseTime(want), emt.floorMod(ns, emt.NS_PER_DAY));
    } else failures.push(`roundtrip: vector key with no check: ${k}`);
  }
}
for (const c of v.duration_ok || []) eq('duration_ok', c.input, emt.parseDuration(c.input).toString(), c.ns);
for (const x of v.duration_bad || []) throws('duration_bad', JSON.stringify(x), () => emt.parseDuration(x));
const DRT = { d18: ['d', 18], d14: ['d', 14], md15: ['md', 15], ud12: ['ud', 12], d6: ['d', 6] };
for (const row of v.duration_roundtrip || []) {
  const ns = BigInt(row.ns);
  for (const [k, want] of Object.entries(row)) {
    if (k === 'ns') continue;
    if (DRT[k]) eq('duration_roundtrip', `${row.ns} ${k}`, emt.formatDuration(ns, ...DRT[k]), want);
    else if (k.startsWith('parsed_') && DRT[k.slice(7)]) {
      const back = emt.parseDuration(row[k.slice(7)]);
      eq('duration_roundtrip', `${row.ns} ${k}`, back.toString(), want);
      eq('duration_roundtrip', `${row.ns} ${k} reformat`, emt.formatDuration(back, ...DRT[k.slice(7)]), row[k.slice(7)]);
    } else failures.push(`duration_roundtrip: vector key with no check: ${k}`);
  }
}
const KNOWN = ['spec_version', 'notes', 'instants', 'parse_ok', 'parse_bad', 'parse_url_ok', 'time_ok', 'time_bad',
  'years', 'plus_years', 'durations', 'roundtrip', 'duration_ok', 'duration_bad', 'duration_roundtrip', 'spoken',
  'words', 'words_bad', 'recur_quarter', 'recur_year', 'next_quarterly',
  'units', 'duration_units', 'duration_words', 'duration_words_ok', 'duration_words_bad', 'moons', 'moons_bad'];
for (const k of Object.keys(v)) if (!KNOWN.includes(k)) failures.push(`vector section with no check: ${k}`);

// SPEC §4.1: nothing here may classify a stamp as an e-mail address, URL or host.
for (const s of ['2026@346.534', '2026@046.534', '2026@100.5']) {
  eq('hazards', `${s} parses as a stamp`, typeof emt.parse(s), 'bigint');
  eq('hazards', `${s} url form has no @`, emt.formatUrl(emt.parse(s), 3).includes('@'), false);
}
for (const c of v.spoken || []) {
  eq('spoken', String(c.millidays), emt.spoken(c.millidays), c.text);
  eq('spoken', `${c.millidays} as digits`, emt.spoken(String(c.millidays).padStart(3, '0')), c.text);
  eq('spoken', `${c.millidays} from an instant`, emt.spokenAt(BigInt(c.millidays) * 86_400_000_000n + 86_399_999_999n), c.text);
}
for (const bad of [-1, 1000, 5.5, '5340', 'abc']) throws('spoken', `rejects ${bad}`, () => emt.spoken(bad));

// SPEC §3a: 1-based labels, written-out forms, strict reading, recurrences.
const LABEL_KEYS = { iso_week: 'isoWeek', iso_weekday: 'isoWeekday', quarter_number: 'quarterNumber',
  week_of_quarter: 'weekOfQuarter', weekday_name: 'weekdayName', leap_week: 'leapWeek' };
for (const row of v.words || []) {
  const day = Number(/ day ([0-9]{3})$/.exec(row.day)[1]);
  const id = `${row.week_year}@${day}`;
  const L = emt.labels(row.week_year, day);
  for (const [k, want] of Object.entries(row)) {
    if (k === 'week_year') continue;
    if (LABEL_KEYS[k]) eq('words', `${id} ${k}`, L[LABEL_KEYS[k]], want);
    else if (emt.WORD_STYLES.includes(k)) {
      eq('words', `${id} ${k}`, emt.words(row.week_year, day, k), want);
      if (k !== 'display') {
        const back = emt.parseWords(want);
        eq('words', `${id} ${k} parsed`, `${back.weekYear}@${back.day}`, id);
      }
    } else failures.push(`words: vector key with no check: ${k}`);
  }
  if (row.season && row.season.includes(' of Fall ')) {
    const back = emt.parseWords(row.season.replace(' of Fall ', ' of Autumn '));
    eq('words', `${id} Autumn parsed`, `${back.weekYear}@${back.day}`, id);
  }
}
for (const s of v.words_bad || []) throws('words_bad', JSON.stringify(s), () => emt.parseWords(s));
for (const c of v.recur_quarter || []) {
  eq('recur_quarter', `${c.week_year} Q${c.quarter_number} n=${c.n} wd=${c.iso_weekday}`,
    emt.nthWeekdayOfQuarter(c.week_year, c.quarter_number, c.n, c.iso_weekday), c.day);
}
for (const c of v.recur_year || []) {
  eq('recur_year', `${c.week_year} n=${c.n} wd=${c.iso_weekday}`, emt.nthWeekdayOfYear(c.week_year, c.n, c.iso_weekday), c.day);
}
for (const c of v.next_quarterly || []) {
  eq('next_quarterly', `${c.after_unix_ns} n=${c.n} wd=${c.iso_weekday}`,
    emt.nextQuarterly(BigInt(c.after_unix_ns), c.n, c.iso_weekday).toString(), c.next_unix_ns);
}
for (const [label, fn] of [['quarter n=0', () => emt.nthWeekdayOfQuarter(2026, 1, 0, 1)],
  ['quarter n=14', () => emt.nthWeekdayOfQuarter(2026, 1, 14, 1)], ['Q5', () => emt.nthWeekdayOfQuarter(2026, 5, 1, 1)],
  ['weekday 8', () => emt.nthWeekdayOfQuarter(2026, 1, 1, 8)], ['53rd week of a short year', () => emt.nthWeekdayOfYear(2025, 53, 1)],
  ['labels day 364 of a short year', () => emt.labels(2025, 364)]]) throws('recurrence_bad', label, fn);

// Draft 7 (SPEC §3b, §3a moons): unit constants, dd/cd, durations in words, moons.
eq('spec_version', 'core and vectors agree', emt.SPEC_VERSION, v.spec_version);
for (const u of v.units || []) {
  eq('units', `${u.name} constant`, emt[u.name], BigInt(u.ns));
  const row = emt.DURATION_UNITS.find(([name]) => name === u.name);
  eq('units', `${u.name} symbol`, row && row[1], u.symbol);
  eq('units', `${u.name} in the table`, row && row[2], BigInt(u.ns));
  eq('units', `1${u.symbol} parses to ${u.name}`, emt.parseDuration(`1${u.symbol}`), BigInt(u.ns));
}
for (const row of v.duration_units || []) {
  const ns = BigInt(row.ns);
  for (const [k, want] of Object.entries(row)) {
    let m;
    if (k === 'ns') continue;
    if ((m = /^(dd|cd)(\d+)$/.exec(k))) eq('duration_units', `${row.ns} ${k}`, emt.formatDuration(ns, m[1], +m[2]), want);
    else if ((m = /^parsed_(dd|cd)(\d+)$/.exec(k))) {
      const back = emt.parseDuration(row[`${m[1]}${m[2]}`]);
      eq('duration_units', `${row.ns} ${k}`, back.toString(), want);
      eq('duration_units', `${row.ns} ${k} reformat`, emt.formatDuration(back, m[1], +m[2]), row[`${m[1]}${m[2]}`]);
    } else failures.push(`duration_units: vector key with no check: ${k}`);
  }
}
for (const row of v.duration_words || []) {
  const ns = BigInt(row.ns);
  for (const [k, want] of Object.entries(row)) {
    let m;
    if (k === 'ns') continue;
    if ((m = /^auto_(short|formal)$/.exec(k))) eq('duration_words', `${row.ns} ${k}`, emt.durationWords(ns, 'auto', m[1]), want);
    else if ((m = /^(short|formal)_(d|dd|cd|md|ud)(\d+)$/.exec(k))) eq('duration_words', `${row.ns} ${k}`, emt.durationWords(ns, m[2], m[1], +m[3]), want);
    else { failures.push(`duration_words: vector key with no check: ${k}`); continue; }
    // Reading the words back lands within one unit of the last digit, at or toward zero.
    const back = emt.parseDurationWords(want);
    eq('duration_words', `${row.ns} ${k} reads back`, emt.parseDurationWords(emt.durationWords(back, ...(m[0].startsWith('auto') ? ['auto', m[1]] : [m[2], m[1], +m[3]]))), back);
  }
}
for (const c of v.duration_words_ok || []) eq('duration_words_ok', c.input, emt.parseDurationWords(c.input).toString(), c.ns);
for (const x of v.duration_words_bad || []) throws('duration_words_bad', JSON.stringify(x), () => emt.parseDurationWords(x));
for (const row of v.moons || []) {
  const id = `${row.week_year}@${row.day}`;
  const L = emt.labels(row.week_year, row.day);
  eq('moons', `${id} moon`, L.moon, row.moon);
  eq('moons', `${id} day_of_moon`, L.dayOfMoon, row.day_of_moon);
  eq('moons', `${id} words`, emt.words(row.week_year, row.day, 'moon'), row.words);
  const back = emt.parseWords(row.words);
  eq('moons', `${id} parsed`, `${back.weekYear}@${back.day}`, id);
}
for (const x of v.moons_bad || []) throws('moons_bad', JSON.stringify(x), () => emt.parseWords(x));

console.log(`vectors: ${path}`);
console.log(`spec_version ${v.spec_version}; sections: ` +
  Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`rows: instants ${v.instants.length}, parse_ok ${v.parse_ok.length}, parse_bad ${v.parse_bad.length}, ` +
  `parse_url_ok ${v.parse_url_ok.length}, time_ok ${v.time_ok.length}, time_bad ${v.time_bad.length}, ` +
  `years ${v.years.length}, plus_years ${v.plus_years.length}, durations ${v.durations.length}, roundtrip ${(v.roundtrip || []).length}, duration_ok ${(v.duration_ok || []).length}, duration_bad ${(v.duration_bad || []).length}, duration_roundtrip ${(v.duration_roundtrip || []).length}, spoken ${(v.spoken || []).length}, words ${(v.words || []).length}, words_bad ${(v.words_bad || []).length}, recur_quarter ${(v.recur_quarter || []).length}, recur_year ${(v.recur_year || []).length}, next_quarterly ${(v.next_quarterly || []).length}, units ${(v.units || []).length}, duration_units ${(v.duration_units || []).length}, duration_words ${(v.duration_words || []).length}, duration_words_ok ${(v.duration_words_ok || []).length}, duration_words_bad ${(v.duration_words_bad || []).length}, moons ${(v.moons || []).length}, moons_bad ${(v.moons_bad || []).length}`);
if (failures.length) {
  console.error(`FAIL: ${failures.length} of ${checks} checks failed`);
  for (const f of failures.slice(0, 40)) console.error('  ' + f);
  process.exit(1);
}
console.log(`PASS: ${checks} checks, 0 failures`);
