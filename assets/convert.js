// The converter: any local date and time <-> an EMT stamp, the time alone, and the Modified Julian Date.
import { emt, onTick, nowNs, setTime, setStamp, localZone, allZones, tzOffsetMin, fmtOffset } from './common.js';

const $ = (id) => document.getElementById(id);
const localIn = $('local'), zoneSel = $('zone'), emtIn = $('emt'), err = $('emt-error'), zoneNote = $('zone-note');

for (const z of allZones()) zoneSel.add(new Option(z.replace(/_/g, ' '), z));
zoneSel.value = localZone();

let ns = nowNs();
let following = true; // tick with the clock until the visitor types something

const pad = (n, w = 2) => String(n).padStart(w, '0');

/** Wall-clock fields of an instant in a zone, as a datetime-local value. */
function toLocalValue(nsVal, zone) {
  const ms = Number(emt.floorDiv(nsVal, 1_000_000n));
  const d = new Date(ms + tzOffsetMin(zone, new Date(ms)) * 60000);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  if (y < 1 || y > 9999) return '';
  return `${pad(y, 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/** A datetime-local value read as wall-clock time in a zone -> ns, or null. */
function fromLocalValue(value, zone) {
  const m = /^(\d{4,6})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!m) return null;
  const wall = new Date(0);
  wall.setUTCFullYear(+m[1], +m[2] - 1, +m[3]);
  wall.setUTCHours(+m[4], +m[5], +(m[6] || 0), +((m[7] || '').padEnd(3, '0')) || 0);
  const w = wall.getTime();
  // Two passes settle the offset on either side of a clock change.
  let t = w - tzOffsetMin(zone, new Date(w)) * 60000;
  t = w - tzOffsetMin(zone, new Date(t)) * 60000;
  return emt.fromUnixMs(t);
}

/** Anything the EMT field accepts -> ns. A time alone is taken on the day currently shown. */
function parseAny(text) {
  const s = text.trim();
  try { return emt.parseUrl(s); } catch { /* try the next form */ }
  try { // a date in words keeps the time of day shown, like a time alone keeps the day
    const w = readWords(s);
    return emt.toUnixNs(w.weekYear, w.day, emt.floorMod(ns, emt.NS_PER_DAY));
  } catch { /* try the next form */ }
  const t = emt.parseTime(s); // throws if this is not a time either
  return emt.floorDiv(ns, emt.NS_PER_DAY) * emt.NS_PER_DAY + t;
}

// ---------- dates in words (SPEC §3a) ----------
// The core reads only the exact written forms ("the 3rd Monday of Q2 2027"). As a convenience the
// page also takes spelled-out ordinals up to "thirteenth", "last" (counted from the end), and
// "the first quarter" for Q1, rewriting them to the exact form before the core reads them.
const ORDINAL_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth',
  'tenth', 'eleventh', 'twelfth', 'thirteenth'];
const WD = emt.WEEKDAYS.join('|');
/** '3rd', 'third', 'last' -> 3, 3, -1; or null. */
function ordinalValue(word) {
  const i = ORDINAL_WORDS.indexOf(word);
  if (i >= 0) return i + 1;
  if (word === 'last') return -1;
  const m = /^([1-9][0-9]?)(st|nd|rd|th)$/.exec(word);
  return m && emt.ordinal(Number(m[1])) === word ? Number(m[1]) : null;
}
const QUARTER_NAMES = { Q1: 1, Q2: 2, Q3: 3, Q4: 4, Winter: 1, Spring: 2, Summer: 3, Fall: 4, Autumn: 4 };
function readWords(text) {
  let s = text.trim().replace(/\s+/g, ' ');
  s = s.replace(/ of the (first|second|third|fourth) quarter,? /, (_, q) => ` of Q${ORDINAL_WORDS.indexOf(q) + 1} `);
  const m = new RegExp(`^the ([a-z]+) (${WD}) of (?:(Q[1-4]|Winter|Spring|Summer|Fall|Autumn) )?(-?[0-9]{4,})$`).exec(s);
  const n = m ? ordinalValue(m[1]) : null;
  if (n !== null && n > 0) s = `the ${emt.ordinal(n)} ${m[2]} of ${m[3] ? m[3] + ' ' : ''}${m[4]}`;
  else if (n !== null) { // "last": counted from the end of the quarter, or of the year
    const y = emt.parseWords(`${m[4]} day 000`).weekYear; // the core's check of the year's spelling
    const wd = emt.WEEKDAYS.indexOf(m[2]) + 1;
    const day = m[3] ? emt.nthWeekdayOfQuarter(y, QUARTER_NAMES[m[3]], n, wd) : emt.nthWeekdayOfYear(y, n, wd);
    return { weekYear: y, day };
  }
  return emt.parseWords(s);
}

const longDate = (zone) => new Intl.DateTimeFormat(undefined, {
  timeZone: zone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  hour: 'numeric', minute: '2-digit', second: '2-digit',
});

function render(source) {
  const zone = zoneSel.value;
  const f = emt.fromUnixNs(ns);
  if (source !== 'emt') emtIn.value = emt.formatStamp(ns, 5);
  if (source !== 'local') localIn.value = toLocalValue(ns, zone);
  err.textContent = '';
  emtIn.removeAttribute('aria-invalid');

  const set = (id, v) => { $(id).textContent = v; };
  set('o-stamp', emt.formatStamp(ns, 5));
  set('o-stamp3', emt.formatStamp(ns, 3));
  set('o-date', emt.formatStamp(ns, 0));
  setTime($('o-time'), emt.formatTime(ns, 3), emt.formatClock(ns, 3).slice(1));
  set('o-time5', emt.formatTime(ns, 5));
  set('o-mjd', emt.formatMjd(ns, 5));
  set('o-restricted', emt.formatRestricted(ns, 5));
  const d = emt.toDate(ns);
  const okDate = !Number.isNaN(d.getTime());
  set('o-iso', okDate ? d.toISOString().replace('.000Z', 'Z') : 'outside the range of this browser’s dates');
  set('o-unix', emt.floorDiv(ns, 1_000_000_000n).toString());
  set('o-derived', emt.words(f.weekYear, f.day, 'display') + (f.leapWeek ? ', in no quarter' : '') +
    ` · day ${f.day} of a ${f.longYear ? '371' : '364'}-day year`);
  for (const style of ['quarter', 'season', 'year', 'week', 'moon', 'day']) set(`o-w-${style}`, emt.words(f.weekYear, f.day, style));
  let local = '';
  if (okDate) {
    try { local = longDate(zone).format(d); } catch { local = ''; }
    const off = tzOffsetMin(zone, d);
    zoneNote.textContent = Number.isNaN(off) ? '' : `${fmtOffset(off)} at this moment.`;
  }
  set('o-local', local || '—');
  $('o-spoken').textContent = emt.spokenAt(ns).replace('E M T', 'E-M-T');

  renderGap();
  const url = `${location.origin}/convert/?t=${emt.formatUrl(ns, 5)}`;
  $('share-url').textContent = url;
  if (!following) history.replaceState(null, '', `?t=${emt.formatUrl(ns, 5)}`);
  else if (location.search) history.replaceState(null, '', location.pathname);
  $('now').disabled = following;
  $('following').hidden = !following;
}

/** A duration in words (SPEC §3b) in its largest whole unit, with as few decimals as say it exactly (at most 3). */
function plainWords(d, style = 'short') {
  for (let p = 0; p < 3; p++) {
    const s = emt.durationWords(d, 'auto', style, p);
    if (emt.parseDurationWords(s) === d) return s;
  }
  return emt.durationWords(d, 'auto', style, 3);
}

// The second field: another stamp gives the gap between the two moments as a duration
// (truncated toward zero); a duration such as 62.5md is added to the moment shown.
const otherIn = $('other');
let sum = null;
function renderGap() {
  const text = otherIn.value.trim();
  let other = null, dur = null;
  if (text) {
    try { other = emt.parseUrl(text); } catch {
      try { dur = emt.parseDuration(text); } catch {
        try { dur = emt.parseDurationWords(text.replace(/\s+/g, ' ')); } catch { /* neither yet */ }
      }
    }
  }
  $('gap').hidden = other === null;
  $('sum').hidden = dur === null;
  sum = null;
  if (text && other === null && dur === null) otherIn.setAttribute('aria-invalid', 'true'); else otherIn.removeAttribute('aria-invalid');
  if (dur !== null) {
    sum = ns + dur;
    $('o-sum').textContent = emt.formatStamp(sum, 5);
    const d = emt.toDate(sum);
    let local = '';
    try { local = longDate(zoneSel.value).format(d); } catch { local = ''; }
    $('o-sum-local').textContent = local || '—';
    $('sum-label').textContent = `${plainWords(dur < 0n ? -dur : dur)} ${dur < 0n ? 'earlier' : 'later'}`;
    return;
  }
  if (other === null) return;
  const gap = ns - other;
  $('o-gap-d').textContent = emt.formatDuration(gap, 'd', 5);
  $('o-gap-md').textContent = emt.formatDuration(gap, 'md', 2);
  $('o-gap-cd').textContent = emt.formatDuration(gap, 'cd', 3);
  const mag = gap < 0n ? -gap : gap;
  $('o-gap-words').textContent = `${plainWords(mag)} (${plainWords(mag, 'formal')}) ${gap < 0n ? 'earlier' : 'later'}`;
  let secs = (gap < 0n ? -gap : gap) / 1_000_000_000n;
  const days = secs / 86_400n; secs %= 86_400n;
  const parts = [[days, 'day'], [secs / 3600n, 'hour'], [(secs % 3600n) / 60n, 'minute'], [secs % 60n, 'second']]
    .filter(([n]) => n > 0n).map(([n, u]) => `${n} ${u}${n === 1n ? '' : 's'}`);
  $('o-gap-old').textContent = parts.length ? `${parts.join(', ')} ${gap < 0n ? 'earlier' : 'later'}` : 'the same moment, to the second';
}
$('go-sum').addEventListener('click', () => {
  if (sum === null) return;
  following = false; ns = sum; render();
});
otherIn.addEventListener('input', renderGap);

localIn.addEventListener('input', () => {
  const v = fromLocalValue(localIn.value, zoneSel.value);
  if (v === null) return;
  following = false; ns = v; render('local');
});
zoneSel.addEventListener('change', () => render('zone'));
emtIn.addEventListener('input', () => {
  try {
    ns = parseAny(emtIn.value);
    following = false;
    render('emt');
  } catch {
    emtIn.setAttribute('aria-invalid', 'true');
    err.textContent = emtIn.value.trim() === '' ? '' :
      'Not a stamp yet. Try 2026@346.534, a time such as 534emt, a day count such as mjd61384.534, or “the 11th Thursday of Q4 2026”.';
  }
});
$('now').addEventListener('click', () => { following = true; ns = nowNs(); render(); });

// A shared link: /convert/?t=2026%40346.534 (URLSearchParams has already turned %40 back into @).
const t = new URLSearchParams(location.search).get('t');
if (t) {
  try { ns = parseAny(t); following = false; } catch { err.textContent = `The link’s time (${t}) is not a valid stamp; showing now instead.`; }
}
const linkErr = err.textContent;
render();
if (linkErr) err.textContent = linkErr;
onTick((n) => {
  if (!following) return;
  const active = document.activeElement;
  if (active === emtIn || active === localIn) return; // never change a field under the cursor
  ns = n; render();
});

// ---------- say it, repeat it ----------
const sayIn = $('say'), sayErr = $('say-error');
let said = null;
const gregDate = (nsVal) => {
  const d = emt.toDate(nsVal);
  try { return new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(d); } catch { return '—'; }
};
function renderSay() {
  const text = sayIn.value;
  try {
    const w = readWords(text);
    said = emt.toUnixNs(w.weekYear, w.day);
    sayErr.textContent = '';
    sayIn.removeAttribute('aria-invalid');
    $('say-result').hidden = false;
    setStamp($('say-stamp'), said, 0);
    const L = emt.labels(w.weekYear, w.day);
    $('say-exact').textContent = emt.words(w.weekYear, w.day, 'quarter') + (L.leapWeek ? '' : `, in week ${L.isoWeek}`);
    $('say-greg').textContent = gregDate(said);
  } catch (e) {
    said = null;
    $('say-result').hidden = true;
    if (text.trim() === '') { sayErr.textContent = ''; sayIn.removeAttribute('aria-invalid'); return; }
    sayIn.setAttribute('aria-invalid', 'true');
    sayErr.textContent = /no such day|13 weeks|out of range/.test(String(e.message))
      ? 'That day does not exist: a quarter has 13 weeks, and only long years have a leap week (and a 53rd week).'
      : 'Not one of the written forms yet. Try “the 3rd Monday of Q2 2027”.';
  }
}
sayIn.addEventListener('input', renderSay);
$('say-go').addEventListener('click', () => {
  if (said === null) return;
  following = false; ns = said + emt.floorMod(ns, emt.NS_PER_DAY); render();
  emtIn.scrollIntoView({ block: 'center' });
});

const repeatIn = $('repeat'), repeatErr = $('repeat-error');
function renderRepeat() {
  const m = new RegExp(`^every ([a-z0-9]+) (${WD}) of the quarter$`).exec(repeatIn.value.trim().replace(/\s+/g, ' '));
  const n = m ? ordinalValue(m[1]) : null;
  const out = $('repeat-out');
  out.replaceChildren();
  if (n === null || n > 13) {
    $('repeat-days').textContent = '';
    if (repeatIn.value.trim() === '') { repeatErr.textContent = ''; repeatIn.removeAttribute('aria-invalid'); return; }
    repeatIn.setAttribute('aria-invalid', 'true');
    repeatErr.textContent = n > 13 ? 'A quarter has 13 weeks: the 13th is the last.' : 'Try “every third Monday of the quarter”.';
    return;
  }
  repeatErr.textContent = '';
  repeatIn.removeAttribute('aria-invalid');
  const wd = emt.WEEKDAYS.indexOf(m[2]) + 1;
  let at = nowNs();
  for (let i = 0; i < 4; i++) {
    at = emt.nextQuarterly(at, n, wd);
    const f = emt.fromUnixNs(at);
    const li = document.createElement('li');
    const t = document.createElement('time'); t.append(document.createElement('code'));
    setStamp(t, at, 0);
    const w = document.createElement('span'); w.className = 'words'; w.textContent = emt.words(f.weekYear, f.day, 'quarter');
    const g = document.createElement('span'); g.className = 'muted'; g.textContent = gregDate(at);
    li.append(t, ' ', w, ' ', g);
    out.append(li);
  }
  const days = [1, 2, 3, 4].map((q) => String(emt.nthWeekdayOfQuarter(2026, q, n, wd)).padStart(3, '0'));
  $('repeat-days').textContent = `The same day numbers every year: ${days.join(', ')}.`;
}
repeatIn.addEventListener('input', renderRepeat);
renderSay();
renderRepeat();
