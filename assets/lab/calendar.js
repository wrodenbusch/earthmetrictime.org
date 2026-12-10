// Build a calendar: pick a leap rule and watch it drift against the seasons.
// The arithmetic is plain: a calendar year has a whole number of days, the seasons repeat every
// tropical year, and the difference piles up. The ISO week-year (EMT's calendar) comes from
// ../emt.js; nothing about it is reimplemented here.
import * as emt from '../emt.js';

// ---------- the solar year ----------

/**
 * Mean tropical year in days at a given year, from Laskar's polynomial (J. Laskar, 1986):
 * about 365.24219 days now, shortening by roughly half a second per century.
 */
export function tropicalYear(year) {
  const t = (year - 2000) / 100;
  return 365.2421896698 - 6.15359e-6 * t - 7.29e-10 * t * t + 2.64e-10 * t * t * t;
}

// ---------- leap rules ----------

const isoCache = new Map();
const isoLength = (y) => {
  let v = isoCache.get(y);
  if (v === undefined) { v = emt.yearLength(BigInt(y)); isoCache.set(y, v); }
  return v;
};
const m = (a, n) => ((a % n) + n) % n;

/** Custom rule: a leap unit every n years, except every mm, unless every k (0 = no such clause). */
export function customRule(n, mm, k, week) {
  const base = week ? 364 : 365, extra = week ? 7 : 1;
  return (y) => {
    let leap = n > 0 && m(y, n) === 0;
    if (leap && mm > 0 && m(y, mm) === 0) leap = k > 0 && m(y, k) === 0;
    return base + (leap ? extra : 0);
  };
}

export const PRESETS = {
  egyptian: { name: 'No leap years', len: () => 365, cycle: 1,
    rule: { n: 0, m: 0, k: 0, week: false },
    note: 'The Egyptian civil year: exactly 365 days, twelve months of thirty and five extra days, never corrected. It wandered through the seasons, about a day every four years.' },
  julian: { name: 'Julian', len: customRule(4, 0, 0, false), cycle: 4,
    rule: { n: 4, m: 0, k: 0, week: false },
    note: 'Julius Caesar’s reform, in force from 1 January 45 BC: a leap day every fourth year, without exception. It lasted more than 1,600 years.' },
  gregorian: { name: 'Gregorian', len: customRule(4, 100, 400, false), cycle: 400,
    rule: { n: 4, m: 100, k: 400, week: false },
    note: 'Pope Gregory XIII’s bull of 24 February 1582 dropped ten days, and three leap days in every four centuries. Russia changed only in 1918, Greece in 1923.' },
  revised: { name: 'Revised Julian',
    len: (y) => {
      if (m(y, 4) !== 0) return 365;
      if (m(y, 100) !== 0) return 366;
      const r = m(y, 900);
      return r === 200 || r === 600 ? 366 : 365;
    }, cycle: 900, rule: null,
    note: 'Milutin Milanković’s calendar of 1923, accepted by some Orthodox churches: century years are leap only when they leave 200 or 600 on division by 900. It agrees with the Gregorian until 2800.' },
  iso: { name: 'ISO week-year (EMT)', len: isoLength, cycle: 400, rule: null, week: true,
    note: 'The calendar Earth Metric Time uses: 52 whole weeks, and a 53rd in the years whose Gregorian 1 January or 31 December falls on a Thursday — 71 leap weeks in 400 years, the same average as the Gregorian.' },
  pax: { name: 'Pax', week: true,
    len: (y) => {
      const yy = m(y, 100);
      const leap = (yy % 6 === 0 || yy === 99) && m(y, 400) !== 0;
      return leap ? 371 : 364;
    }, cycle: 400, rule: null,
    note: 'James Colligan’s Pax calendar of 1930: thirteen months of 28 days, and a one-week month called Pax in years whose last two digits are a multiple of six or 99 (but not years divisible by 400). Also 71 leap weeks in 400 years.' },
  symmetry: { name: 'Symmetry454', week: true,
    len: (y) => (m(52 * y + 146, 293) < 52 ? 371 : 364), cycle: 293, rule: null,
    note: 'Irv Bromberg’s preferred leap rule of 2004: 52 leap weeks in every 293 years, spread as smoothly as possible. Its average year is closer to today’s solar year than the Gregorian.' },
};
export const PRESET_ORDER = ['egyptian', 'julian', 'gregorian', 'revised', 'iso', 'pax', 'symmetry'];

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a && b ? (a / gcd(a, b)) * b : a || b);

/** Average year length over a rule's whole cycle. */
export function meanYear(len, cycle) {
  let sum = 0;
  for (let y = 2000; y < 2000 + cycle; y++) sum += len(y);
  return sum / cycle;
}
export const customCycle = (n, mm, k) => Math.min(lcm(lcm(n || 1, mm || 1), k || 1), 100000);

/** Trim a mean year to the digits that matter: 365.2425, 365.25, 365.242222. */
export const fmtMean = (x) => x.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');

/**
 * Cumulative drift: drift[i] is how many days the calendar has run ahead of the seasons at the
 * start of year start+i (positive: the calendar is ahead, so the equinox comes earlier by date).
 */
export function drift(len, start, span) {
  const out = new Float64Array(span + 1);
  let d = 0;
  for (let i = 0; i < span; i++) {
    const y = start + i;
    d += len(y) - tropicalYear(y + 0.5);
    out[i + 1] = d;
  }
  return out;
}

// ---------- where the equinox falls inside the year ----------

const DAY = 86_400_000;
// The March equinox of 2000 fell at about 07:35 UTC on 20 March.
const EQ2000 = Date.UTC(2000, 2, 20, 7, 35) / DAY; // in Unix days
const unixDay = (y, mo, d) => Number(emt.daysFromCivil(BigInt(y), BigInt(mo), BigInt(d)));

/**
 * For years 2000–2400: the day number (0-based) inside the calendar year on which the modelled
 * March equinox falls. The calendar's year 2000 begins on 1 January 2000 (for the ISO week-year,
 * on its real first Monday, from emt.js), and each later year after the rule's length.
 */
export function equinoxWindow(len, isIso, from = 2000, to = 2400) {
  let start = isIso ? Number(emt.yearStart(BigInt(from))) : unixDay(from, 1, 1);
  let eq = EQ2000;
  const days = [];
  for (let y = from; y <= to; y++) {
    days.push(Math.floor(eq - start));
    start += len(y);
    eq += tropicalYear(y + 0.5);
  }
  const lo = Math.min(...days), hi = Math.max(...days);
  return { lo, hi, spread: hi - lo, days };
}

/** How far the ISO week-year's first day strays from 1 January over 2000–2400 (from emt.js). */
export function isoStartSwing(from = 2000, to = 2400) {
  let lo = Infinity, hi = -Infinity;
  for (let y = from; y <= to; y++) {
    const off = Number(emt.yearStart(BigInt(y))) - unixDay(y, 1, 1);
    lo = Math.min(lo, off); hi = Math.max(hi, off);
  }
  return { lo, hi, spread: hi - lo };
}

export const yearLabel = (y) => (y <= 0 ? `${1 - y} BC` : `AD ${y}`);

// ---------- the page ----------

if (typeof document !== 'undefined') {
  await import('../common.js');
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const SPANS = [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000];
  const state = { preset: 'gregorian', n: 4, mm: 100, k: 400, week: false, start: 1582, spanIdx: 9, year: 2026 };

  // A shared link: ?r=gregorian, or ?n=4&m=100&k=400&w=1; &s=start year; &span=years.
  const q = new URLSearchParams(location.search);
  if (q.get('r') && PRESETS[q.get('r')]) {
    state.preset = q.get('r');
    const r = PRESETS[state.preset].rule;
    if (r) Object.assign(state, { n: r.n, mm: r.m, k: r.k, week: r.week });
  }
  if (q.has('n')) { state.preset = 'custom'; state.n = +q.get('n') || 0; state.mm = +q.get('m') || 0; state.k = +q.get('k') || 0; state.week = q.get('w') === '1'; }
  if (q.has('s') && Number.isInteger(+q.get('s')) && Math.abs(+q.get('s')) <= 4000) state.start = +q.get('s');
  // A span not on the slider's scale (from a "try this" button or a link) is added to it.
  function ensureSpan(v) {
    if (!SPANS.includes(v)) {
      SPANS.push(v); SPANS.sort((a, b) => a - b);
      const el = document.getElementById('span');
      if (el) el.max = SPANS.length - 1;
    }
    return SPANS.indexOf(v);
  }
  if (q.has('span')) { const v = +q.get('span'); if (Number.isInteger(v) && v >= 10 && v <= 10000) state.spanIdx = ensureSpan(v); }

  const ordinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  function describeCustom() {
    const unit = state.week ? 'leap week' : 'leap day';
    if (!state.n) return `No ${unit}s at all: every year has ${state.week ? 364 : 365} days.`;
    let s = `A ${unit} every ${state.n === 1 ? '' : ordinal(state.n) + ' '}year`;
    if (state.mm) s += `, except every ${ordinal(state.mm)} year`;
    if (state.mm && state.k) s += `, unless it is also a multiple of ${state.k}`;
    return s + '.';
  }
  const current = () => {
    if (state.preset !== 'custom') return { ...PRESETS[state.preset], key: state.preset };
    return { key: 'custom', name: 'your rule', len: customRule(state.n, state.mm, state.k, state.week),
      cycle: customCycle(state.n, state.mm, state.k), week: state.week, note: describeCustom() };
  };

  // ---------- controls ----------
  const presetBox = $('presets');
  presetBox.replaceChildren();
  for (const key of PRESET_ORDER) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn small'; b.dataset.preset = key;
    b.textContent = PRESETS[key].name;
    b.addEventListener('click', () => choosePreset(key));
    presetBox.append(b);
  }
  function choosePreset(key) {
    state.preset = key;
    const r = PRESETS[key].rule;
    if (r) Object.assign(state, { n: r.n, mm: r.m, k: r.k, week: r.week });
    syncInputs();
    render();
  }
  function syncPressed() {
    for (const b of presetBox.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.preset === state.preset));
  }
  function syncInputs() {
    $('n').value = state.n; $('m').value = state.mm; $('k').value = state.k;
    $('mode').value = state.week ? 'week' : 'day';
    $('start').value = state.start;
    $('span').value = state.spanIdx;
    for (const id of ['n', 'm', 'k', 'start']) $(id).setAttribute('aria-invalid', 'false');
    $('rule-error').textContent = '';
    syncPressed();
    // Presets whose rule does not fit the sentence (Revised Julian, the leap-week calendars).
    const fits = state.preset === 'custom' || !!PRESETS[state.preset].rule;
    $('rule-box').classList.toggle('not-this', !fits);
    $('rule-fit').textContent = fits ? 'Use 0 to leave a clause out.'
      : `The ${PRESETS[state.preset].name} rule does not fit this sentence; editing it starts a rule of your own.`;
  }
  const readInt = (el, lo, hi) => {
    const v = Number(el.value);
    const good = el.value.trim() !== '' && Number.isInteger(v) && v >= lo && v <= hi;
    el.setAttribute('aria-invalid', good ? 'false' : 'true');
    $('rule-error').textContent = good ? '' : `Use a whole number from ${lo} to ${hi}.`;
    return good ? v : null;
  };
  for (const id of ['n', 'm', 'k']) {
    $(id).addEventListener('input', () => {
      const v = readInt($(id), 0, 4000);
      if (v === null) return;
      if (id === 'n') state.n = v; else if (id === 'm') state.mm = v; else state.k = v;
      state.preset = 'custom';
      syncInputs();
      render();
    });
  }
  $('mode').addEventListener('change', () => { state.week = $('mode').value === 'week'; state.preset = 'custom'; syncInputs(); render(); });
  $('start').addEventListener('input', () => {
    const v = readInt($('start'), -4000, 4000);
    if (v === null) return;
    state.start = v; render();
  });
  $('span').addEventListener('input', () => { state.spanIdx = +$('span').value; render(); });
  $('year').addEventListener('input', () => { state.year = +$('year').value; renderYears(); });
  for (const b of document.querySelectorAll('[data-try]')) {
    b.hidden = false;
    b.addEventListener('click', () => {
      const t = JSON.parse(b.dataset.try);
      if (t.preset) {
        state.preset = t.preset;
        const r = PRESETS[t.preset]?.rule;
        if (r) Object.assign(state, { n: r.n, mm: r.m, k: r.k, week: r.week });
      }
      for (const k of ['n', 'mm', 'k', 'week', 'start']) if (k in t) state[k] = t[k];
      if (t.span) state.spanIdx = ensureSpan(t.span);
      syncInputs(); render();
      $('chart').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  // ---------- drawing ----------
  // Charts are drawn in CSS pixels: the viewBox follows the element's width, so text set at
  // 12–13 px in calendar.css is that size on screen, on a phone or a desktop.
  const L = 58, R = 16, T = 30, B = 42;
  const widthOf = (svg) => Math.max(280, Math.round(svg.getBoundingClientRect().width) || 640);
  const fmtDays = (d) => {
    const a = Math.abs(d);
    return a < 10 ? a.toFixed(1) : Math.round(a).toLocaleString('en-US');
  };
  function niceStep(range, target) {
    const raw = range / target, p = 10 ** Math.floor(Math.log10(raw));
    for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= raw) return k * p;
    return 10 * p;
  }
  // Plotted value is −drift: up means the equinox comes later by the calendar.
  // Per column (at most ~1200 across the chart): the average, for the line, and the extremes,
  // for a faint band — the leap-year saw-tooth is real, but it would hide the long drift.
  function columns(arr) {
    const n = arr.length, cols = Math.min(n, 1200), per = n / cols, out = [];
    for (let c = 0; c < cols; c++) {
      const a = Math.floor(c * per), b = Math.min(n, Math.max(a + 1, Math.floor((c + 1) * per)));
      let lo = Infinity, hi = -Infinity, sum = 0;
      for (let i = a; i < b; i++) { const v = -arr[i]; lo = Math.min(lo, v); hi = Math.max(hi, v); sum += v; }
      out.push({ i: (a + b - 1) / 2, lo, hi, mid: sum / (b - a) });
    }
    return out;
  }
  // The trend is a moving average over the rule's own cycle (4 years for the Julian, 400 for
  // the Gregorian and the ISO week-year, 900 for the Revised Julian…), never wider than a
  // quarter of the span shown. Near the ends the window slides inside the data rather than
  // shrinking, so the line carries no leftover saw-tooth at its edges.
  function smooth(arr, cycle) {
    const n = arr.length, w = Math.min(cycle, Math.max(4, Math.floor(n / 4)), n);
    if (w <= 1) return arr;
    const out = new Float64Array(n), pre = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + arr[i];
    for (let i = 0; i < n; i++) {
      const a0 = Math.min(Math.max(0, i - Math.floor(w / 2)), n - w);
      out[i] = (pre[a0 + w] - pre[a0]) / w;
    }
    return out;
  }
  const lineOf = (cols, x, y, key = 'mid') => cols.map((c, j) => `${j ? 'L' : 'M'}${x(c.i).toFixed(1)} ${y(c[key]).toFixed(1)}`).join('');
  const bandOf = (cols, x, y) => lineOf(cols, x, y, 'hi') + cols.slice().reverse().map((c) => `L${x(c.i).toFixed(1)} ${y(c.lo).toFixed(1)}`).join('') + 'Z';
  const windowFor = (r) => Math.min(r.cycle || 1, 1000);
  const ahead = (v) => (v > 0.05 ? 'earlier' : v < -0.05 ? 'later' : null);

  function render() {
    const rule = current();
    const span = SPANS[state.spanIdx];
    const mean = meanYear(rule.len, rule.cycle);
    const drifts = drift(rule.len, state.start, span);
    const end = drifts[span];

    $('rule-name').textContent = rule.key === 'custom' ? 'Your rule' : rule.name;
    $('rule-note').textContent = rule.note;
    $('mean').textContent = fmtMean(mean);
    const gap = mean - tropicalYear(2026);
    $('gap').textContent = `${gap >= 0 ? '+' : '−'}${Math.round(Math.abs(gap) * 86400).toLocaleString('en-US')} s a year`;
    $('every').textContent = Math.abs(gap) < 1e-6 ? 'practically never' : `one day every ${Math.round(1 / Math.abs(gap)).toLocaleString('en-US')} years`;
    $('span-out').textContent = `${span.toLocaleString('en-US')} years`;
    $('span').setAttribute('aria-valuetext', `${span} years`);
    $('start-label').textContent = yearLabel(state.start);
    const endYear = state.start + span;
    const dir = ahead(end);
    $('drift-end').textContent = dir ? `${fmtDays(end)} days ${dir}` : 'still on its date';
    $('drift-end').dataset.value = end.toFixed(4);
    const v = $('verdict');
    v.replaceChildren(`From ${yearLabel(state.start)} to ${yearLabel(endYear)}, under ${rule.key === 'custom' ? 'your rule' : 'the ' + rule.name + ' calendar'}, `);
    const strong = document.createElement('strong');
    strong.textContent = dir ? `the March equinox comes ${fmtDays(end)} days ${dir} by the calendar` : 'the March equinox stays on its date';
    v.append(strong, dir ? (end > 0 ? ': the calendar runs ahead of the Sun.' : ': the calendar falls behind the Sun.') : '.');
    if (rule.week) v.append(' A leap-week calendar swings by up to a week from one year to the next, so read the line’s trend rather than any single year.');

    drawChart(drifts, rule, span);
    renderTable(drifts, span);
    renderWobble(rule);
    renderYears();
    const p = new URLSearchParams();
    if (state.preset === 'custom') { p.set('n', state.n); p.set('m', state.mm); p.set('k', state.k); if (state.week) p.set('w', '1'); }
    else p.set('r', state.preset);
    p.set('s', state.start); p.set('span', span);
    history.replaceState(null, '', `?${p}`);
  }

  let lastChart = null;
  function drawChart(drifts, rule, span) {
    lastChart = [drifts, rule, span];
    const svg = $('chart');
    svg.replaceChildren();
    const W = widthOf(svg), H = Math.round(Math.min(420, Math.max(280, W * 0.6)));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const x = (i) => L + (i / span) * (W - L - R);
    // The y-axis fits the chosen rule, swing included; other calendars may run off it.
    let lo = -1, hi = 1;
    for (const v of drifts) { lo = Math.min(lo, -v); hi = Math.max(hi, -v); }
    const padY = (hi - lo) * 0.08; lo -= padY; hi += padY;
    const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
    const defs = svgEl('defs', {}, svg);
    const cp = svgEl('clipPath', { id: 'cal-clip' }, defs);
    svgEl('rect', { x: L, y: T, width: W - L - R, height: H - T - B }, cp);
    const ys = niceStep(hi - lo, Math.max(3, Math.round((H - T - B) / 55)));
    for (let v = Math.ceil(lo / ys) * ys; v <= hi; v += ys) {
      const zero = Math.abs(v) < ys / 1000;
      svgEl('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: zero ? 'zero' : 'grid' }, svg);
      const t = svgEl('text', { x: L - 8, y: y(v), class: 'ylab' }, svg);
      t.textContent = zero ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(+v.toFixed(2)).toLocaleString('en-US')}`;
    }
    const xs = niceStep(span, Math.max(2, Math.floor((W - L - R) / 90)));
    for (let yr = Math.ceil(state.start / xs) * xs; yr <= state.start + span; yr += xs) {
      const i = yr - state.start;
      svgEl('line', { x1: x(i), x2: x(i), y1: H - B, y2: H - B + 5, class: 'tick' }, svg);
      const t = svgEl('text', { x: x(i), y: H - B + 21, class: 'xlab' }, svg);
      t.textContent = yr <= 0 ? `${1 - yr} BC` : String(yr);
    }
    const yt = svgEl('text', { x: L - 8, y: T - 12, class: 'axis-name' }, svg);
    yt.textContent = W < 480 ? 'Equinox: days later ↑ earlier ↓' : 'Equinox, days later (up) or earlier (down) by the calendar';
    const g = svgEl('g', { 'clip-path': 'url(#cal-clip)' }, svg);
    // Compare like with like: leap-day rules against leap-day rules, leap weeks against leap
    // weeks (plus the Gregorian), so a week calendar's swing does not drown a day calendar.
    const isWeek = !!rule.week;
    const cmps = [];
    for (const key of PRESET_ORDER) {
      if (key === rule.key) continue;
      if (!!PRESETS[key].week !== isWeek && key !== 'gregorian') continue;
      const cols = columns(smooth(drift(PRESETS[key].len, state.start, span), windowFor(PRESETS[key])));
      cmps.push({ key, cols });
      svgEl('path', { d: lineOf(cols, x, y), class: `cmp cmp-${key}` }, g);
    }
    const mainCols = columns(drifts);
    svgEl('path', { d: bandOf(mainCols, x, y), class: 'band' }, g);
    const trend = columns(smooth(drifts, windowFor(rule)));
    svgEl('path', { d: lineOf(trend, x, y), class: 'main', id: 'main-line' }, g);
    const ey = y(-drifts[span]);
    svgEl('circle', { cx: x(span), cy: ey, r: 4.5, class: 'end', id: 'end-dot' }, svg);
    // Every comparison line is named in the legend under the chart. On wide charts it is also
    // labelled in place — where it leaves the frame, or at its end — but only where the label's
    // box touches no other label, no line and the end dot; otherwise the legend alone names it.
    const legend = [];
    const boxes = [{ x0: x(span) - 8, x1: x(span) + 8, y0: ey - 8, y1: ey + 8 }];
    const linePts = [trend, ...cmps.map((c) => c.cols)].map((cols) => cols.map((c) => [x(c.i), y(c.mid)]));
    const hitsLine = (bx) => linePts.some((pts) => pts.some(([px, py]) => px >= bx.x0 - 3 && px <= bx.x1 + 3 && py >= bx.y0 - 3 && py <= bx.y1 + 3));
    const overlaps = (bx) => boxes.some((q) => bx.x0 < q.x1 + 4 && bx.x1 > q.x0 - 4 && bx.y0 < q.y1 + 2 && bx.y1 > q.y0 - 2);
    const inFrame = (bx) => bx.x0 >= L && bx.x1 <= W - R && bx.y0 >= T && bx.y1 <= H - B;
    for (const { key, cols } of cmps) {
      const name = PRESETS[key].name.replace(' (EMT)', '');
      const exit = cols.findIndex((c) => c.mid > hi || c.mid < lo);
      const up = exit >= 0 && cols[exit].mid > hi;
      const where = exit < 0 ? '' : `${up ? 'runs off the top' : 'runs off the bottom'} after ${yearLabel(state.start + Math.round(cols[exit].i))}`;
      legend.push({ key, name, where });
      if (W < 600) continue;
      const text = exit >= 0 ? `${up ? '↑' : '↓'} ${name}` : name;
      const t = svgEl('text', { class: 'cmp-label', 'text-anchor': 'start' }, svg);
      t.textContent = text;
      const tw = t.getComputedTextLength() || text.length * 7, th = 15;
      // Candidate spots, best first: beside the exit point (inside the frame), or above and
      // below the line's end; then the same spots stepped away from the edge.
      const cands = [];
      if (exit >= 0) {
        const ex = x(cols[exit].i);
        for (let row = 0; row < 4; row++) {
          const yy = up ? T + 4 + row * (th + 2) : H - B - th - 4 - row * (th + 2);
          for (const dx of [8, -tw - 8, 24, -tw - 24]) cands.push({ x0: ex + dx, y0: yy });
        }
      } else {
        const ly = y(cols[cols.length - 1].mid);
        for (const dy of [-th - 6, 6, -2 * th - 8, th + 8]) cands.push({ x0: W - R - tw - 4, y0: ly + dy });
      }
      const spot = cands.map((c) => ({ ...c, x1: c.x0 + tw, y1: c.y0 + th })).find((bx) => inFrame(bx) && !overlaps(bx) && !hitsLine(bx));
      if (!spot) { t.remove(); continue; }
      boxes.push(spot);
      t.setAttribute('x', spot.x0.toFixed(1));
      t.setAttribute('y', (spot.y0 + th - 3).toFixed(1));
    }
    const lg = $('chart-legend');
    lg.replaceChildren();
    for (const it of legend) {
      const li = document.createElement('li');
      // A small sample of the line itself, so each grey line can be told apart.
      const sw = document.createElementNS(NS, 'svg');
      sw.setAttribute('class', 'cal-swatch'); sw.setAttribute('viewBox', '0 0 28 8'); sw.setAttribute('aria-hidden', 'true');
      svgEl('line', { x1: 1, x2: 27, y1: 4, y2: 4, class: `cmp cmp-${it.key}` }, sw);
      li.append(sw, it.name);
      if (it.where) { const w = document.createElement('span'); w.className = 'muted'; w.textContent = ` (${it.where})`; li.append(w); }
      lg.append(li);
    }
    const dir = ahead(drifts[span]);
    svg.setAttribute('aria-label', `Chart of the March equinox drifting against the calendar from ${yearLabel(state.start)} over ${span} years under ${rule.key === 'custom' ? 'your rule' : rule.name}. At the end it falls ${dir ? fmtDays(drifts[span]) + ' days ' + dir : 'on its starting date'}. Faint lines show other calendars. The table below gives the same numbers.`);
  }

  let lastWobble = null;
  function renderTable(drifts, span) {
    const body = $('drift-table');
    body.replaceChildren();
    for (let s = 0; s <= 5; s++) {
      const i = Math.round(span * s / 5);
      const tr = document.createElement('tr');
      const th = document.createElement('th'); th.scope = 'row'; th.textContent = yearLabel(state.start + i);
      const td = document.createElement('td');
      const dir = ahead(drifts[i]);
      td.textContent = dir ? `${fmtDays(drifts[i])} days ${dir}` : 'on its date';
      tr.append(th, td); body.append(tr);
    }
  }

  function renderWobble(rule) {
    lastWobble = rule;
    const w = equinoxWindow(rule.len, rule.key === 'iso');
    $('wobble').textContent = `day ${String(w.lo).padStart(3, '0')} to ${String(w.hi).padStart(3, '0')}: ${w.spread + 1} different days`;
    $('wobble').dataset.spread = w.spread;
    $('wobble-rule').textContent = rule.key === 'custom' ? 'your rule' : rule.name;
    const svg = $('wobble-chart');
    svg.replaceChildren();
    const WW = widthOf(svg), HH = 190, l = 46, r = 14, t = 12, b = 32;
    svg.setAttribute('viewBox', `0 0 ${WW} ${HH}`);
    let lo = Math.min(w.lo, 75) - 1, hi = Math.max(w.hi, 81) + 1;
    const big = hi - lo > 40;
    const x = (i) => l + i / 400 * (WW - l - r);
    const y = (d) => t + (hi - d) / (hi - lo) * (HH - t - b);
    const step = big ? niceStep(hi - lo, 5) : (hi - lo > 8 ? 2 : 1);
    for (let d = Math.ceil((lo + 1) / step) * step; d < hi; d += step) {
      svgEl('line', { x1: l, x2: WW - r, y1: y(d), y2: y(d), class: 'grid' }, svg);
      const tx = svgEl('text', { x: l - 6, y: y(d), class: 'ylab' }, svg); tx.textContent = String(d).padStart(3, '0');
    }
    for (const yr of WW < 420 ? [2000, 2200, 2400] : [2000, 2100, 2200, 2300, 2400]) {
      const tx = svgEl('text', { x: x(yr - 2000), y: HH - 8, class: 'xlab', 'text-anchor': yr === 2000 ? 'start' : yr === 2400 ? 'end' : 'middle' }, svg); tx.textContent = yr;
    }
    let d = '';
    w.days.forEach((v, i) => { d += `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; });
    svgEl('path', { d, class: 'main step' }, svg);
    svg.setAttribute('aria-label', `Day number of the March equinox in each year from 2000 to 2400 under ${rule.key === 'custom' ? 'your rule' : rule.name}: from day ${w.lo} to day ${w.hi}, counting the first day of the year as day 0.`);
  }

  function renderYears() {
    const rule = current();
    const c = state.year;
    $('year-out').textContent = yearLabel(c);
    $('year').setAttribute('aria-valuetext', `Centred on ${yearLabel(c)}`);
    const list = $('years');
    list.replaceChildren();
    let diff = 0;
    const base = rule.week ? 364 : 365;
    for (let yv = c - 12; yv <= c + 12; yv++) {
      const mine = rule.len(yv), greg = PRESETS.gregorian.len(yv);
      const isLeap = mine > base, gLeap = greg === 366;
      if (isLeap !== gLeap) diff++;
      const li = document.createElement('li');
      li.className = [isLeap ? 'is-leap' : '', isLeap !== gLeap ? 'differs' : '', yv === c ? 'here' : ''].filter(Boolean).join(' ');
      const yy = document.createElement('span'); yy.className = 'y'; yy.textContent = yv <= 0 ? `${1 - yv} BC` : yv;
      const dd = document.createElement('span'); dd.className = 'd'; dd.textContent = mine;
      const said = document.createElement('span'); said.className = 'vh';
      said.textContent = `${isLeap ? ', leap' : ''}${isLeap !== gLeap ? `, Gregorian has ${greg}` : ''}`;
      li.append(yy, dd, said);
      list.append(li);
    }
    $('years-diff').textContent = diff === 0
      ? 'In these 25 years your calendar puts its leap years exactly where the Gregorian does.'
      : `In these 25 years ${rule.key === 'custom' ? 'your rule' : 'this calendar'} and the Gregorian disagree about ${diff} year${diff === 1 ? '' : 's'} (outlined).`;
  }

  // Redraw the charts at their new size when the layout changes width.
  let lastW = 0;
  new ResizeObserver(() => {
    const w = widthOf($('chart'));
    if (w === lastW) return;
    lastW = w;
    if (lastChart) drawChart(...lastChart);
    if (lastWobble) renderWobble(lastWobble);
  }).observe($('chart'));

  syncInputs();
  render();
}
