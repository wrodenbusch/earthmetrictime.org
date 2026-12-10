// Deep time in decimal days: a zoomable logarithmic scale of durations, seconds above and
// decimal days below, with landmarks, a converter and an age marker. EMT duration notation
// comes from ../emt.js; everything else here is plain arithmetic on seconds.
import { emt } from '../common.js';
import { svgEl, clamp, svgPoint } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86400;
const YEAR = 365.25 * DAY; // Julian year
const LOG_DAY = Math.log10(DAY);
const LO = -10.4, HI = 17.9; // the whole scale, in log10 seconds
const MIN_SPAN = 1.2;

// Landmarks. `src` is 'archive' (the project's research files), 'ref' (an outside reference
// named on the page), or 'def' (a definition or plain arithmetic).
const NOW_YEAR = 2026;
const LANDMARKS = [
  { id: 'cs', short: 'caesium tick', label: 'One period of the caesium-133 transition', s: 1 / 9192631770, src: 'def' },
  { id: 'ns', short: 'nanosecond', label: 'A nanosecond', s: 1e-9, src: 'def' },
  { id: 'ud', short: 'microday', label: 'A microday', s: 0.0864, src: 'def' },
  { id: 'sec', short: 'second', label: 'A second, roughly a resting heartbeat', s: 1, src: 'def' },
  { id: 'leap', short: 'all leap seconds', label: 'All the leap seconds, 1972 to 2016', s: 27, src: 'archive' },
  { id: 'md', short: 'milliday', label: 'A milliday, one step of the three-digit EMT clock', s: 86.4, src: 'archive' },
  { id: 'ke', short: 'centiday (ke)', label: 'A centiday, China’s ke', s: 864, src: 'archive' },
  { id: 'day', short: 'day', label: 'A day', s: DAY, src: 'def' },
  { id: 'kd', short: 'kiloday', label: 'A kiloday', s: 1000 * DAY, src: 'def' },
  { id: 'life', short: '80-year life', label: 'An 80-year life (an illustration)', s: 80 * YEAR, src: 'def' },
  { id: 'julian', short: 'Julian calendar', label: 'Since the Julian calendar began in 45 BC', s: (NOW_YEAR + 45 - 1) * YEAR, src: 'archive' },
  { id: 'decan', short: 'star clocks', label: 'Since Egypt’s star clocks, about 2150 BC', s: (NOW_YEAR + 2150 - 1) * YEAR, src: 'archive' },
  { id: 'lodud', short: 'day +1 µd', label: 'Until the day is a microday longer, at 1.8 ms per century', s: (86.4 / 1.8) * 100 * YEAR, src: 'ref' },
  { id: 'moon', short: 'Moon +1 km', label: 'The Moon moves a kilometre further away, at 3.8 cm a year', s: (1e5 / 3.8) * YEAR, src: 'ref' },
  { id: 'sapiens', short: 'our species', label: 'The age of our species, about 300,000 years', s: 3e5 * YEAR, src: 'ref' },
  { id: 'lodmd', short: 'day +1 md', label: 'Until the day is a milliday longer, at 1.8 ms per century', s: (86400 / 1.8) * 100 * YEAR, src: 'ref' },
  { id: 'earth', short: 'Earth', label: 'The age of the Earth, 4.54 billion years', s: 4.54e9 * YEAR, src: 'ref' },
  { id: 'universe', short: 'universe', label: 'The age of the universe, 13.787 billion years', s: 13.787e9 * YEAR, src: 'ref' },
];
// Where decimal days are a comfortable everyday unit: a centiday to a few kilodays (a judgement).
const NATURAL = [Math.log10(864), Math.log10(3000 * DAY)];

const PREFIXES = [[-15, 'femto', 'fd'], [-12, 'pico', 'pd'], [-9, 'nano', 'nd'], [-6, 'micro', 'µd'], [-3, 'milli', 'md'],
  [0, '', 'd'], [3, 'kilo', 'kd'], [6, 'mega', 'Md'], [9, 'giga', 'Gd'], [12, 'tera', 'Td'], [15, 'peta', 'Pd']];

// ---------- number formatting ----------
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');
const pow10 = (n) => `10${sup(n)}`;
const nf = (x, sig = 8) => x.toLocaleString('en-US', { maximumSignificantDigits: sig });
/** A number for people: grouped digits in the middle range, scientific outside it. */
function fmtNum(x, sig = 8) {
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e-3 && a < 1e9) return nf(x, sig);
  const e = Math.floor(Math.log10(a));
  const m = x / 10 ** e;
  const ms = Math.min(sig, 5);
  if (Number(nf(Math.abs(m), ms).replace(/,/g, '')) >= 10) return `${nf(m / 10, ms)} × ${pow10(e + 1)}`;
  return `${nf(m, ms)} × ${pow10(e)}`;
}
/** Days in the decimal-day unit that puts the number between 1 and 1000. */
function bestDayUnit(days) {
  const e = clamp(Math.floor(Math.log10(days) / 3) * 3, -15, 15);
  const p = PREFIXES.find((q) => q[0] === e);
  const v = nf(days / 10 ** e, 4);
  return `${v} ${p[1]}day${v === '1' ? '' : 's'}`;
}
/** A duration in the units people already use. */
function plain(s) {
  if (s < 1e-6) return `${nf(s * 1e9, 4)} ns`;
  if (s < 1e-3) return `${nf(s * 1e6, 4)} µs`;
  if (s < 1) return `${nf(s * 1e3, 4)} ms`;
  if (s < 60) return `${nf(s, 4)} s`;
  if (s < 3600) { const m = Math.floor(s / 60); const r = s - m * 60; return `${m} min${r >= 0.05 ? ` ${nf(r, 3)} s` : ''}`; }
  if (s < DAY) { const h = Math.floor(s / 3600); const m = Math.round((s - h * 3600) / 60); return `${h} h${m ? ` ${m} min` : ''}`; }
  if (s < YEAR) return `${nf(s / DAY, 4)} days`;
  const y = s / YEAR;
  if (y >= 1e9) return `${nf(y / 1e9, 4)} billion years`;
  if (y >= 1e6) return `${nf(y / 1e6, 4)} million years`;
  return `${nf(y, 4)} years`;
}

// ---------- the scale ----------
const frame = $('sc-frame');
const svg = $('sc-svg');
let W = 960, H = 400;
let lo = LO, hi = HI;
const marks = { age: null, conv: null };

const xOf = (logS) => ((logS - lo) / (hi - lo)) * W;
const logAt = (x) => lo + (x / W) * (hi - lo);
const span = () => hi - lo;

function setRange(a, b) {
  const sp = clamp(b - a, MIN_SPAN, HI - LO);
  const mid = clamp((a + b) / 2, LO + sp / 2, HI - sp / 2);
  lo = mid - sp / 2; hi = mid + sp / 2;
  draw();
}
function zoomAt(factor, anchor = (lo + hi) / 2) {
  const t = (anchor - lo) / span();
  const sp = clamp(span() * factor, MIN_SPAN, HI - LO);
  setRange(anchor - t * sp, anchor - t * sp + sp);
}
const pan = (frac) => setRange(lo + frac * span(), hi + frac * span());

function rangeText() {
  const a = 10 ** lo, b = 10 ** hi;
  if (span() >= HI - LO - 0.01) return 'Showing everything: from below one caesium tick, about 10⁻¹⁰ seconds, to beyond the age of the universe, about 10¹⁸ seconds.';
  return `Showing ${fmtNum(a, 3)} s to ${fmtNum(b, 3)} s: from ${plain(a)} (${bestDayUnit(a / DAY)}) to ${plain(b)} (${bestDayUnit(b / DAY)}).`;
}

function text(cls, x, y, str, anchor = 'middle', parent = svg) {
  // Keep centred labels inside the frame: near an edge they hang inwards instead.
  if (anchor === 'middle') {
    const half = (str.length * 7.2) / 2;
    if (x - half < 2) { anchor = 'start'; x = Math.max(x - 3, 2); } else if (x + half > W - 2) { anchor = 'end'; x = Math.min(x + 3, W - 2); }
  }
  const t = svgEl('text', { class: cls, x, y, 'text-anchor': anchor }, parent);
  t.textContent = str;
  return t;
}

function draw() {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.dataset.lo = lo.toFixed(4);
  svg.dataset.hi = hi.toFixed(4);
  svg.replaceChildren();
  const yS = 52, yD = H - 52;
  const pxPerDecade = W / span();
  const decades = (from, to, f) => { for (let n = Math.ceil(from); n <= Math.floor(to); n++) f(n); };
  const minors = (n, y, dir) => {
    if (pxPerDecade <= 140) return;
    for (let k = 2; k < 10; k++) {
      const xm = xOf(n + Math.log10(k));
      if (xm > 0 && xm < W) svgEl('line', { class: 'sc-tick minor', x1: xm, x2: xm, y1: y, y2: y + 4 * dir }, svg);
    }
  };
  // the band where decimal days read naturally
  const bx0 = clamp(xOf(NATURAL[0]), 0, W), bx1 = clamp(xOf(NATURAL[1]), 0, W);
  if (bx1 > bx0) {
    svgEl('rect', { class: 'sc-band', x: bx0, y: yS, width: bx1 - bx0, height: yD - yS }, svg);
    if (bx1 - bx0 > 210) text('sc-band-label', (bx0 + bx1) / 2, yD - 10, 'decimal days read naturally here');
    else if (bx1 - bx0 > 70) text('sc-band-label', (bx0 + bx1) / 2, yD - 10, 'natural');
  }
  // seconds ruler (above)
  svgEl('line', { class: 'sc-axis', x1: 0, x2: W, y1: yS, y2: yS }, svg);
  const every = pxPerDecade >= 58 ? 1 : pxPerDecade >= 29 ? 2 : pxPerDecade >= 15 ? 4 : 6;
  decades(lo, hi, (n) => {
    const x = xOf(n);
    const major = n % every === 0;
    svgEl('line', { class: `sc-tick${major ? ' major' : ''}`, x1: x, x2: x, y1: yS - (major ? 8 : 4), y2: yS }, svg);
    if (major) text('sc-tl', x, yS - 13, `${pow10(n)} s`);
    minors(n, yS, -1);
  });
  text('sc-ruler-name', 4, 14, 'seconds', 'start');
  // days ruler (below): decades of days, the prefixes named every thousand
  svgEl('line', { class: 'sc-axis', x1: 0, x2: W, y1: yD, y2: yD }, svg);
  decades(lo - LOG_DAY, hi - LOG_DAY, (n) => {
    const x = xOf(n + LOG_DAY);
    const r = ((n % 3) + 3) % 3;
    const p = PREFIXES.find((q) => q[0] === n - r);
    svgEl('line', { class: `sc-tick${r === 0 ? ' major' : ''}`, x1: x, x2: x, y1: yD, y2: yD + (r === 0 ? 8 : 4) }, svg);
    const stepP = Math.ceil(40 / (pxPerDecade * 3)); // on narrow screens, name every other prefix
    if (p && r === 0 && pxPerDecade * 3 >= 74) text('sc-dl prefix', x, yD + 22, `1 ${p[1]}day`);
    else if (p && r === 0 && ((n / 3) % stepP + stepP) % stepP === 0) text('sc-dl prefix', x, yD + 22, `1 ${p[2]}`);
    else if (p && pxPerDecade >= 58) text('sc-dl', x, yD + 22, `${10 ** r} ${p[2]}`);
    minors(n + LOG_DAY, yD, 1);
  });
  text('sc-ruler-name', 4, H - 6, 'decimal days', 'start');
  // landmarks, in label rows so that no two labels overlap
  const items = LANDMARKS.map((m) => ({ ...m, cls: `sc-mark src-${m.src}` }));
  if (marks.conv) items.push({ id: 'conv', short: marks.conv.label, s: marks.conv.s, cls: 'sc-mark conv' });
  if (marks.age) items.push({ id: 'age', short: marks.age.label, s: marks.age.s, cls: 'sc-mark you' });
  items.sort((a, b) => a.s - b.s);
  const rowH = 22, row0 = yS + 24;
  const rows = Math.max(1, Math.floor((yD - 34 - row0) / rowH) + 1);
  const ends = new Array(rows).fill(-Infinity);
  const charW = 7;
  for (const m of items) {
    const x = xOf(Math.log10(m.s));
    if (x < -2 || x > W + 2) continue;
    const g = svgEl('g', { class: m.cls, 'data-id': m.id }, svg);
    const wLabel = m.short.length * charW + 8;
    const leftward = x + wLabel > W;
    const x0 = leftward ? x - wLabel : x;
    const forced = m.id === 'age' || m.id === 'conv';
    let r = ends.findIndex((e) => e < x0 - 4);
    if (r === -1 && forced) r = rows - 1;
    svgEl('circle', { cx: x, cy: yD, r: forced ? 5 : 3.5 }, g);
    if (r === -1) { svgEl('line', { x1: x, x2: x, y1: yD - 12, y2: yD }, g); continue; }
    ends[r] = x0 + wLabel;
    const y = row0 + r * rowH;
    svgEl('line', { x1: x, x2: x, y1: y + 5, y2: yD }, g);
    text('', leftward ? x - 4 : x + 4, y, m.short, leftward ? 'end' : 'start', g);
  }
  $('sc-range').textContent = rangeText();
}

// ---------- pointer: drag to pan, wheel and pinch to zoom ----------
const pointers = new Map();
let lastPinch = 0;
frame.addEventListener('pointerdown', (e) => {
  frame.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, svgPoint(svg, e));
  lastPinch = 0;
});
frame.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const p = svgPoint(svg, e);
  if (pointers.size === 1) {
    const prev = pointers.get(e.pointerId);
    const d = ((p.x - prev.x) / W) * span();
    pointers.set(e.pointerId, p);
    setRange(lo - d, hi - d);
  } else {
    pointers.set(e.pointerId, p);
    const [a, b] = [...pointers.values()];
    const dist = Math.abs(a.x - b.x);
    if (lastPinch && dist > 10) zoomAt(lastPinch / dist, logAt((a.x + b.x) / 2));
    lastPinch = dist;
  }
});
const lift = (e) => { pointers.delete(e.pointerId); lastPinch = 0; };
frame.addEventListener('pointerup', lift);
frame.addEventListener('pointercancel', lift);
frame.addEventListener('wheel', (e) => {
  e.preventDefault();
  const p = svgPoint(svg, e);
  zoomAt(Math.pow(1.0015, e.deltaY * (e.deltaMode === 1 ? 30 : 1)), logAt(p.x));
}, { passive: false });
frame.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === '+' || k === '=') zoomAt(1 / 1.5);
  else if (k === '-' || k === '_') zoomAt(1.5);
  else if (k === 'ArrowLeft') pan(e.shiftKey ? -0.5 : -0.1);
  else if (k === 'ArrowRight') pan(e.shiftKey ? 0.5 : 0.1);
  else if (k === 'Home') setRange(LO, HI);
  else return;
  e.preventDefault();
});
$('sc-in').addEventListener('click', () => zoomAt(1 / 1.5));
$('sc-out').addEventListener('click', () => zoomAt(1.5));
$('sc-left').addEventListener('click', () => pan(-0.25));
$('sc-right').addEventListener('click', () => pan(0.25));
$('sc-all').addEventListener('click', () => setRange(LO, HI));

// jump buttons
const jumps = $('sc-jumps');
for (const m of LANDMARKS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn small';
  b.textContent = m.short;
  b.dataset.jump = m.id;
  b.setAttribute('aria-label', `Jump to ${m.label}`);
  b.addEventListener('click', () => { const c = Math.log10(m.s); setRange(c - 2, c + 2); });
  jumps.append(b);
}

// ---------- converter ----------
const UNIT_S = {
  s: 1, sec: 1, second: 1, seconds: 1, ms: 1e-3, us: 1e-6, 'µs': 1e-6, ns: 1e-9,
  min: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hour: 3600, hours: 3600,
  d: DAY, day: DAY, days: DAY, md: 86.4, ud: 0.0864, 'µd': 0.0864, kd: 1000 * DAY, Md: 1e6 * DAY,
  y: YEAR, yr: YEAR, yrs: YEAR, year: YEAR, years: YEAR,
};
/** Seconds from text such as '86.4 s', '250md', '3 kd', '1e-9 s'; null if not understood. */
function parseSeconds(input) {
  const t = input.trim().replace(/−/g, '-');
  // An exact EMT duration ('0.25d', '250.00md', '10ud') goes through the EMT core.
  if (/^[0-9]+(\.[0-9]{1,18})?(d|md|ud|µd)$/.test(t)) {
    try { return Number(emt.parseDuration(t)) / 1e9; } catch { /* not canonical: read it below */ }
  }
  const m = /^([0-9]*\.?[0-9]+(?:e[-+]?[0-9]+)?)\s*([a-zA-Zµ]+)$/i.exec(t);
  if (!m) return null;
  // 'Md' is a megaday and 'md' a milliday; other units are read without regard to case.
  const u = m[2] in UNIT_S ? m[2] : (m[2].toLowerCase() in UNIT_S ? m[2].toLowerCase() : null);
  if (!u) return null;
  const v = Number(m[1]) * UNIT_S[u];
  return Number.isFinite(v) && v > 0 ? v : null;
}
function emtForms(s) {
  const ns = BigInt(Math.round(s * 1e9));
  if (ns === 0n) return 'below a nanosecond: too short to write';
  return `${emt.formatDuration(ns, 'd', 5)} · ${emt.formatDuration(ns, 'md', 2)}`;
}
function convert() {
  const inp = $('cv-in');
  const s = parseSeconds(inp.value);
  const err = $('cv-err');
  if (s === null) {
    inp.setAttribute('aria-invalid', 'true');
    err.hidden = false;
    err.textContent = 'Write a positive number and a unit, for example 86.4 s, 250md or 80 years.';
    return;
  }
  inp.removeAttribute('aria-invalid');
  err.hidden = true;
  $('cv-s').textContent = `${fmtNum(s)} s`;
  $('cv-d').textContent = `${fmtNum(s / DAY)} d`;
  $('cv-md').textContent = `${fmtNum(s / 86.4)} md`;
  $('cv-best').textContent = bestDayUnit(s / DAY);
  $('cv-plain').textContent = plain(s);
  const code = document.createElement('code');
  code.textContent = emtForms(s);
  $('cv-emt').replaceChildren(code);
  const l = Math.log10(s);
  marks.conv = l >= LO && l <= HI ? { s, label: inp.value.trim().slice(0, 24) } : null;
  draw();
}
$('cv-in').addEventListener('input', convert);

// ---------- your age ----------
function age() {
  const raw = $('age-in').value;
  const y = Number(raw);
  if (!raw || !(y > 0) || y > 130) {
    marks.age = null;
    for (const id of ['age-d', 'age-md', 'age-kd', 'age-s']) $(id).textContent = '—';
    draw();
    return;
  }
  const days = y * 365.25, s = days * DAY;
  $('age-d').textContent = `${nf(Math.floor(days), 9)} days`;
  $('age-md').textContent = `${nf(Math.floor(days * 1000), 12)} md`;
  $('age-kd').textContent = `${(days / 1000).toFixed(2)} kd`;
  $('age-s').textContent = `${fmtNum(s, 4)} s`;
  marks.age = { s, label: `you: ${(days / 1000).toFixed(1)} kd` };
  draw();
}
$('age-in').addEventListener('input', age);

// ---------- size: the drawing is laid out in real pixels ----------
function resize() {
  const w = Math.round(frame.clientWidth) || 960;
  if (w === W && svg.dataset.lo) return;
  W = w;
  H = W < 520 ? 360 : 340;
  draw();
}
new ResizeObserver(resize).observe(frame);
resize();
convert();
