// The day in other bases: one moment of the UTC day written in base 10 (EMT), 16, 12, 20, 60
// and 2, and a workshop for designing a division of the day. Digits are truncated, computed
// with whole-number arithmetic on milliseconds; EMT readings come only from ../emt.js.
import { emt } from '../common.js';
import { svgEl, pad, mod, announce } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const DAYn = 86_400_000n;
const DIG20 = '0123456789ABCDEFGHIJ';
const DIG12 = '0123456789XE';

// ---------- the moment ----------
const state = { day0: Math.floor(Date.now() / DAY) * DAY, ms: Date.now() % DAY, mode: 'live' };
let liveTimer = 0, rafId = 0;

/** k digits of the day fraction in base b (most significant first), truncated. */
function digits(ms, b, k) {
  let n = BigInt(ms) * BigInt(b) ** BigInt(k) / DAYn;
  const out = [];
  for (let i = 0; i < k; i++) { out.unshift(Number(n % BigInt(b))); n /= BigInt(b); }
  return out;
}
const hmsUtc = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};
const xy = (r, a) => ({ x: (r * Math.sin(a)).toFixed(2), y: (-r * Math.cos(a)).toFixed(2) });
function ticks(parent, n, r0, r1, cls, majorEvery = 0) {
  const step = n > 120 ? Math.ceil(n / 120) : 1;
  for (let i = 0; i < n; i += step) {
    const a = (i / n) * 2 * Math.PI;
    const major = majorEvery && i % majorEvery === 0;
    const p0 = xy(major ? r0 - 4 : r0, a), p1 = xy(r1, a);
    svgEl('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, class: cls + (major ? ' major' : '') }, parent);
  }
}

// ---------- small dials on the base cards ----------
const dials = [];
for (const svg of document.querySelectorAll('.base-dial')) {
  const b = Number(svg.dataset.base);
  svgEl('circle', { r: 44, class: 'bd-rim' }, svg);
  ticks(svg, b, 39, 44, 'bd-tick', b > 20 ? 5 : 1);
  const fine = svgEl('line', { x1: 0, y1: 0, x2: 0, y2: -40, class: 'bd-fine' }, svg);
  const hand = svgEl('line', { x1: 0, y1: 0, x2: 0, y2: -28, class: 'bd-hand' }, svg);
  svgEl('circle', { r: 2.6, class: 'bd-hub' }, svg);
  dials.push({ b, hand, fine });
}

// ---------- binary lamps ----------
const lampBox = $('lamps');
const lamps = [];
const bitWorth = (i) => {
  const s = 86400 / 2 ** (i + 1);
  return s >= 3600 ? `${s / 3600} hours` : s >= 60 ? `${+(s / 60).toFixed(6)} minutes` : `${s} seconds`;
};
for (let i = 0; i < 16; i++) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lamp';
  btn.dataset.bit = String(i);
  btn.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-label', `Digit ${i + 1}, worth 1/${2 ** (i + 1)} of a day, ${bitWorth(i)}`);
  btn.addEventListener('click', () => {
    const n = Math.floor(state.ms * 65536 / DAY) ^ (1 << (15 - i));
    setMs(Math.ceil(n * DAY / 65536));
    announce(`Binary ${n.toString(2).padStart(16, '0')}: ${hmsUtc(state.ms)} UTC`);
  });
  lampBox.appendChild(btn);
  lamps.push(btn);
}

// ---------- the shop-bought binary clock (binary-coded decimal) ----------
const bcd = $('bcd');
const BCD_BITS = [2, 4, 3, 4, 3, 4];
const bcdCells = BCD_BITS.map((bits, k) => {
  const col = document.createElement('div');
  col.className = `bcd-col${k % 2 ? ' pair-end' : ''}`;
  const cells = [];
  for (let r = 3; r >= 0; r--) {
    const c = document.createElement('span');
    c.className = r < bits ? 'bcd-cell' : 'bcd-cell none';
    col.appendChild(c);
    cells[r] = c;
  }
  bcd.appendChild(col);
  return cells;
});

// ---------- render the moment ----------
function render() {
  const ms = state.ms;
  const sec = Math.floor(ms / 1000);
  const t = hmsUtc(ms);
  const scrub = $('scrub');
  if (Number(scrub.value) !== sec) scrub.value = String(sec);
  scrub.setAttribute('aria-valuetext', `${t} UTC`);
  $('scrub-out').textContent = `${t} UTC`;

  const ns = emt.fromUnixMs(state.day0 + ms);
  $('r-10').textContent = emt.formatTime(ns, 3);
  $('r-10f').textContent = emt.formatClock(ns, 5);
  const h = digits(ms, 16, 4).map((d) => d.toString(16).toUpperCase());
  $('r-16').textContent = `${h[0]}_${h.slice(1).join('')}`;
  const d12 = digits(ms, 12, 4).map((d) => DIG12[d]);
  $('r-12').textContent = `${d12[0]}_${d12.slice(1).join('')}`;
  const d20 = digits(ms, 20, 4).map((d) => DIG20[d]);
  $('r-20').textContent = `${d20[0]}_${d20.slice(1).join('')}`;
  $('r-60').textContent = digits(ms, 60, 3).map((d) => pad(d)).join('·');
  const bits = Math.floor(ms * 65536 / DAY).toString(2).padStart(16, '0');
  $('r-2').textContent = bits;
  lamps.forEach((l, i) => l.setAttribute('aria-pressed', bits[i] === '1' ? 'true' : 'false'));

  const f = ms / DAY;
  for (const d of dials) {
    d.hand.setAttribute('transform', `rotate(${(f * 360).toFixed(3)})`);
    d.fine.setAttribute('transform', `rotate(${(mod(f * d.b, 1) * 360).toFixed(3)})`);
  }
  const hh = Math.floor(sec / 3600), mm = Math.floor(sec / 60) % 60, ss = sec % 60;
  [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10, Math.floor(ss / 10), ss % 10].forEach((v, i) => {
    bcdCells[i].forEach((c, r) => c.classList.toggle('on', ((v >> r) & 1) === 1));
  });
  $('bcd-read').textContent = `${t} UTC as six columns of decimal digits, each written in binary. It looks binary, but underneath it is still 24 × 60 × 60.`;
  renderClock();
}

function setMs(ms, mode = 'manual') {
  state.ms = mod(Math.round(ms), DAY);
  setMode(mode);
  render();
}
function setMode(mode) {
  state.mode = mode;
  clearInterval(liveTimer); cancelAnimationFrame(rafId);
  $('now').setAttribute('aria-pressed', String(mode === 'live'));
  $('play').setAttribute('aria-pressed', String(mode === 'play'));
  $('play').textContent = mode === 'play' ? 'Stop' : 'Run fast';
  if (mode === 'live') {
    const tick = () => { const n = Date.now(); state.day0 = Math.floor(n / DAY) * DAY; state.ms = n % DAY; render(); };
    tick();
    liveTimer = setInterval(tick, 250);
  } else if (mode === 'play') {
    let last = performance.now();
    const step = (now) => { // one hour of the day per second
      state.ms = Math.round(mod(state.ms + (now - last) * 3600, DAY));
      last = now;
      render();
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }
}

$('scrub').addEventListener('input', (e) => setMs(Number(e.target.value) * 1000));
$('now').addEventListener('click', () => setMode('live'));
$('play').addEventListener('click', () => setMode(state.mode === 'play' ? 'manual' : 'play'));
$('noon').addEventListener('click', () => setMs(DAY / 2));
$('midnight').addEventListener('click', () => setMs(0));
$('emt-in').addEventListener('input', (e) => {
  const v = e.target.value.trim(), err = $('emt-in-err');
  if (!v) { e.target.removeAttribute('aria-invalid'); err.textContent = ''; return; }
  try {
    const ns = emt.parseTime(v);
    e.target.removeAttribute('aria-invalid');
    err.textContent = '';
    setMs(Number(ns / 1_000_000n));
  } catch {
    e.target.setAttribute('aria-invalid', 'true');
    err.textContent = 'Write a time of day as three digits and emt, for example 534emt or 250.5emt.';
  }
});

// ---------- design your own day ----------
const MAX_LEVELS = 6;
const design = { levels: [24, 60, 60], parallel: false };

/** Exact decimal of num/den (BigInt): integer part, non-repeating and repeating digits. */
function exactDecimal(num, den) {
  const int = num / den;
  let r = num % den;
  const seen = new Map(), ds = [];
  while (r !== 0n && !seen.has(r) && ds.length < 40) {
    seen.set(r, ds.length);
    r *= 10n;
    ds.push((r / den).toString());
    r %= den;
  }
  if (r === 0n) return { int, fixed: ds.join(''), rep: '', cut: false };
  if (seen.has(r)) { const at = seen.get(r); return { int, fixed: ds.slice(0, at).join(''), rep: ds.slice(at).join(''), cut: false }; }
  return { int, fixed: ds.join(''), rep: '', cut: true };
}
function decimalNode(d) {
  const span = document.createElement('span');
  span.className = 'dec';
  span.append(d.int.toString() + (d.fixed || d.rep ? '.' : '') + d.fixed);
  if (d.rep) {
    const shown = d.rep.slice(0, 12);
    const rep = document.createElement('span');
    rep.className = 'rep';
    rep.textContent = shown;
    span.append(rep);
    if (shown !== d.rep) span.append('…');
    const vh = document.createElement('span');
    vh.className = 'vh';
    vh.textContent = ' (the overlined digits repeat forever)';
    span.append(vh);
  }
  if (d.cut) span.append('…');
  span.append(' s');
  return span;
}

function about(s) {
  if (s >= 86400) return 'a whole day';
  if (s >= 3600) { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return `${h} h${m ? ` ${m} min` : ''}`; }
  if (s >= 120) { const m = Math.floor(s / 60), r = Math.round(s % 60); return `${m} min${r ? ` ${r} s` : ''}`; }
  if (s >= 50) return 'about a minute';
  if (s >= 3) return `${Math.round(s)} seconds`;
  if (s >= 0.6) return 'about a heartbeat';
  if (s >= 0.1) return 'about a blink';
  return 'too quick to see';
}
const fracWords = (n, d) => { // a mixed number like 8⅓
  const g = (a, b) => (b ? g(b, a % b) : a);
  const k = g(n, d); n /= k; d /= k;
  const w = Math.floor(n / d), r = n % d;
  const VULGAR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '1/6': '⅙', '1/8': '⅛' };
  if (!r) return String(w);
  return `${w || ''}${VULGAR[`${r}/${d}`] || `${w ? ' ' : ''}${r}/${d}`}`;
};

function counts() {
  if (design.parallel) return design.levels.slice();
  let c = 1;
  return design.levels.map((l) => (c *= l));
}

const levelBox = $('levels');
function buildLevels() {
  levelBox.replaceChildren();
  design.levels.forEach((v, i) => {
    const row = document.createElement('div');
    row.className = 'lab-control level';
    const id = `level-${i}`;
    const lab = document.createElement('label');
    lab.htmlFor = id;
    lab.textContent = i === 0 || design.parallel ? `Level ${i + 1}: units in a day` : `Level ${i + 1}: parts of each level-${i} unit`;
    const inp = document.createElement('input');
    inp.type = 'number'; inp.id = id; inp.min = '2'; inp.max = '1000'; inp.step = '1'; inp.value = String(v);
    inp.inputMode = 'numeric';
    inp.addEventListener('input', () => {
      const n = Number(inp.value);
      if (Number.isInteger(n) && n >= 2 && n <= 1000) {
        inp.removeAttribute('aria-invalid');
        design.levels[i] = n;
        renderDesign();
      } else inp.setAttribute('aria-invalid', 'true');
    });
    row.append(lab, inp);
    levelBox.appendChild(row);
  });
  $('add-level').disabled = design.levels.length >= MAX_LEVELS;
  $('remove-level').disabled = design.levels.length <= 1;
  $('parallel').checked = design.parallel;
}

function renderDesign(updateUrl = true) {
  const cs = counts();
  const tbody = $('design-table');
  tbody.replaceChildren();
  let allWhole = true, allFinite = true;
  cs.forEach((c, i) => {
    const d = exactDecimal(86400n, BigInt(c));
    const whole = 86400 % c === 0;
    allWhole &&= whole;
    allFinite &&= !d.rep && !d.cut;
    const tr = document.createElement('tr');
    [`Level ${i + 1}`, c.toLocaleString('en-US'), null, whole ? 'yes' : 'no', about(86400 / c)].forEach((txt, k) => {
      const td = document.createElement('td');
      if (k === 2) { td.className = 'mono len'; td.appendChild(decimalNode(d)); } else td.textContent = txt;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  const smallest = Math.max(...cs);
  const sd = exactDecimal(86400n, BigInt(smallest));
  const v = $('verdict');
  v.replaceChildren();
  const strong = document.createElement('strong');
  const small = decimalNode(sd);
  small.id = 'smallest';
  if (allWhole) {
    strong.textContent = 'Neat:';
    v.append(strong, ' every unit is a whole number of seconds. The smallest is ', small, '.');
  } else if (allFinite) {
    strong.textContent = 'Workable:';
    v.append(strong, ' every unit is a finite decimal of a second, but the smallest, ', small, ', is not a whole number of them.');
  } else {
    strong.textContent = 'Awkward:';
    v.append(strong, ' the smallest unit is ', small, ', a decimal that never ends.');
  }
  if (86400 / smallest < 0.01) v.append(' That is finer than any wall clock needs.');
  if (design.parallel && cs.length > 1) {
    const bad = [];
    for (let i = 1; i < cs.length; i++) if (cs[i] % cs[i - 1]) bad.push(`each level-${i} unit holds ${fracWords(cs[i], cs[i - 1])} level-${i + 1} units`);
    v.append(bad.length ? ` The levels do not nest: ${bad.join('; ')}.` : ' Each level happens to fit a whole number of times into the one before.');
  }
  const widths = design.levels.map((l) => String(l - 1).length);
  $('design-facts').textContent = design.parallel
    ? `Each level is read separately: ${design.levels.map((l, i) => `level ${i + 1} needs ${widths[i]} digit${widths[i] > 1 ? 's' : ''}`).join(', ')}.`
    : `A reading needs ${widths.reduce((a, b) => a + b, 0)} digits.`;
  const q = `?u=${design.levels.join(',')}${design.parallel ? '&p=1' : ''}`;
  $('share').href = `/lab/bases/${q}`;
  if (updateUrl) try { history.replaceState(null, '', q); } catch { /* sandboxed */ }
  drawClock();
  renderClock();
}

// The design's clock: nested levels get one hand each (shortest for the largest unit, like an
// hour hand); parallel levels share one hand and get a ring of ticks each, so their mismatch shows.
const clock = $('design-clock');
let clockHands = [];
function drawClock() {
  clock.replaceChildren();
  svgEl('circle', { r: 100, class: 'dc-face' }, clock);
  const L = design.levels;
  if (design.parallel) {
    L.forEach((n, i) => {
      const r1 = 100 - i * 14;
      if (i) svgEl('circle', { r: r1, class: 'dc-ring' }, clock);
      ticks(clock, n, r1 - 9, r1, `dc-tick lvl${i % 3}`);
    });
    clockHands = [{ el: svgEl('line', { x1: 0, y1: 8, x2: 0, y2: -96, class: 'dc-hand last' }, clock), scale: 1 }];
  } else {
    ticks(clock, L[0], 90, 100, 'dc-tick lvl0');
    if (L[0] <= 24) {
      for (let i = 0; i < L[0]; i++) {
        const p = xy(78, (i / L[0]) * 2 * Math.PI);
        svgEl('text', { x: p.x, y: p.y, class: 'dc-num' }, clock).textContent = String(i);
      }
    }
    if (L.length > 1 && L[0] * L[1] <= 120) ticks(clock, L[0] * L[1], 96, 100, 'dc-tick lvl1');
    let scale = 1;
    clockHands = L.map((n, i) => {
      const len = L.length === 1 ? 90 : 50 + (i / (L.length - 1)) * 44;
      const el = svgEl('line', { x1: 0, y1: 8, x2: 0, y2: (-len).toFixed(1), class: `dc-hand${i === L.length - 1 && L.length > 1 ? ' last' : ''}`, 'stroke-width': Math.max(1.2, 4.2 - i * 1) }, clock);
      const h = { el, scale };
      scale *= n;
      return h;
    });
  }
  svgEl('circle', { r: 4, class: 'dc-hub' }, clock);
}
function renderClock() {
  if (!clockHands.length) return;
  const f = state.ms / DAY;
  for (const h of clockHands) h.el.setAttribute('transform', `rotate(${(mod(f * h.scale, 1) * 360).toFixed(3)})`);
  const cs = counts();
  let read;
  if (design.parallel) {
    read = cs.map((c) => `${Number(BigInt(state.ms) * BigInt(c) / DAYn)} of ${c}`).join(' · ');
  } else {
    read = cs.map((c, i) => String(Number(BigInt(state.ms) * BigInt(c) / DAYn) % design.levels[i])
      .padStart(String(design.levels[i] - 1).length, '0')).join(':');
  }
  $('design-read').textContent = read;
}

document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
  design.levels = b.dataset.preset.split(',').map(Number);
  design.parallel = b.dataset.parallel === '1';
  buildLevels();
  renderDesign();
  announce(`Design set to ${b.textContent}`);
}));
$('add-level').addEventListener('click', () => {
  if (design.levels.length >= MAX_LEVELS) return;
  design.levels.push(10);
  buildLevels();
  renderDesign();
  $(`level-${design.levels.length - 1}`).focus();
  announce(`Level ${design.levels.length} added, ten parts`);
});
$('remove-level').addEventListener('click', () => {
  if (design.levels.length <= 1) return;
  design.levels.pop();
  buildLevels();
  renderDesign();
  announce(`Level removed; ${design.levels.length} left`);
  if ($('remove-level').disabled) $('add-level').focus();
});
$('parallel').addEventListener('change', (e) => { design.parallel = e.target.checked; buildLevels(); renderDesign(); });

// A design from the address bar: ?u=16,16,16 (&p=1 for levels that each divide the whole day).
{
  const q = new URLSearchParams(location.search);
  const u = (q.get('u') || '').split(',').map(Number);
  if (u.length <= MAX_LEVELS && u.every((n) => Number.isInteger(n) && n >= 2 && n <= 1000)) {
    design.levels = u;
    design.parallel = q.get('p') === '1';
  }
}
buildLevels();
renderDesign(false);
setMode('live');
