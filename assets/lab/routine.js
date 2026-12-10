// A day on the world clock: a routine on a 24-hour ring, the same routine on the EMT ring,
// and a three-city meeting planner. Every EMT value is written by ../emt.js.
import { emt, setTime, tzOffsetMin, localZone } from '../common.js';
import { svgEl, svgPoint, draggable, mod, pad, announce } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const STORE = 'emt-lab-routine';

// ---------- places ----------
const CITIES = [
  ['America/Los_Angeles', 'Los Angeles'], ['America/Chicago', 'Chicago'], ['America/New_York', 'New York'],
  ['America/Sao_Paulo', 'São Paulo'], ['Europe/London', 'London'], ['Europe/Berlin', 'Berlin'],
  ['Africa/Lagos', 'Lagos'], ['Africa/Nairobi', 'Nairobi'], ['Asia/Kolkata', 'Delhi'],
  ['Asia/Shanghai', 'Beijing'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland'],
];
const cityName = (z) => (CITIES.find((c) => c[0] === z) || [z, z.split('/').pop().replace(/_/g, ' ')])[1];
const validZone = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };

// ---------- activities ----------
const KINDS = {
  sleep: { label: 'Sleep', track: 0, from: 'Bed', to: 'Wake up' },
  work: { label: 'Work', track: 0, from: 'Start work', to: 'Finish work' },
  school: { label: 'School', track: 0, from: 'School starts', to: 'School ends' },
  meal: { label: 'Meal', track: 1, from: 'Eat', to: 'Finish eating' },
  commute: { label: 'Commute', track: 1, from: 'Set off', to: 'Arrive' },
  exercise: { label: 'Exercise', track: 1, from: 'Start exercising', to: 'Stop exercising' },
  custom: { label: 'Something else', track: 1, from: 'Start', to: 'Stop' },
};
const h = (hh, mm = 0) => hh * 60 + mm;
const PRESETS = {
  office: [['sleep', h(23), h(7)], ['commute', h(8, 15), h(9), 'Set off for work'], ['work', h(9), h(17)], ['meal', h(12), h(12, 45), 'Lunch'],
    ['commute', h(17), h(17, 45), 'Head home'], ['exercise', h(18), h(18, 45)], ['meal', h(19), h(19, 45), 'Dinner']],
  nurse: [['work', h(19), h(7, 30), 'Night shift'], ['commute', h(7, 30), h(8, 15), 'Head home'], ['sleep', h(8, 30), h(16)],
    ['meal', h(17), h(17, 30), 'Breakfast'], ['commute', h(18, 15), h(19), 'Set off for the hospital'], ['meal', h(0), h(0, 30), 'Meal break']],
  student: [['sleep', h(0, 30), h(8)], ['school', h(9), h(15, 30), 'Classes'], ['meal', h(12, 30), h(13, 15), 'Lunch'],
    ['exercise', h(16), h(17, 30), 'Practice'], ['meal', h(19), h(19, 30), 'Dinner'], ['custom', h(20), h(22), 'Homework']],
};
let uid = 0;
const mkArc = ([kind, start, end, label]) => ({ id: ++uid, kind, start, end, label: label || '' });
const arcName = (a) => a.label || KINDS[a.kind].label;
const isMain = (a) => KINDS[a.kind].track === 0;

// ---------- state ----------
const state = { zone: 'America/Chicago', date: '2026-01-15', preset: 'office', arcs: PRESETS.office.map(mkArc) };

// ---------- time arithmetic ----------
const dateParts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return [y, m - 1, d]; };
/** Unix ms for a local clock time (minutes after midnight) on a date in a zone. */
function localToMs(zone, iso, min) {
  const [y, m, d] = dateParts(iso);
  const wall = Date.UTC(y, m, d) + min * 60000;
  let t = wall - tzOffsetMin(zone, new Date(wall)) * 60000;
  t = wall - tzOffsetMin(zone, new Date(t)) * 60000;
  return t;
}
const emtOf = (ms) => emt.formatTime(emt.fromUnixMs(ms), 3);
const fmtClock = (min) => new Date(Date.UTC(2000, 0, 1, 0, mod(Math.round(min), 1440))).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const shiftIso = (iso, months) => { const [y, m, d] = dateParts(iso); return new Date(Date.UTC(y, m + months, d)).toISOString().slice(0, 10); };
const fmtDay = (iso) => { const [y, m, d] = dateParts(iso); return new Date(Date.UTC(y, m, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }); };
const inside = (min, a, b) => (a <= b ? min >= a && min < b : min >= a || min < b);
function statusAt(min, arcs) {
  const hit = (k) => arcs.find((a) => a.kind === k && inside(min, a.start, a.end));
  if (hit('sleep')) return 'asleep';
  const w = hit('work') || hit('school');
  if (w) return `at ${w.kind === 'school' ? 'school' : 'work'}`;
  const o = arcs.find((a) => !isMain(a) && inside(min, a.start, a.end));
  if (!o) return 'free';
  return o.kind === 'meal' ? 'eating' : o.kind === 'commute' ? 'travelling' : o.kind === 'exercise' ? 'exercising' : `busy (${arcName(o).toLowerCase()})`;
}

// ---------- ring drawing ----------
const C = 120, R0 = 94, R1 = 76, RL = 111;
const pt = (r, frac) => [C + r * Math.sin(frac * 2 * Math.PI), C - r * Math.cos(frac * 2 * Math.PI)];
const f2 = (n) => Math.round(n * 100) / 100;
function arcD(r, f0, f1) {
  let sweep = mod(f1 - f0, 1);
  if (sweep < 1e-4) sweep = 1e-4;
  if (sweep > 0.9999) sweep = 0.9999;
  const [x0, y0] = pt(r, f0), [x1, y1] = pt(r, f0 + sweep);
  return `M${f2(x0)} ${f2(y0)}A${r} ${r} 0 ${sweep > 0.5 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}`;
}
function face(svg, kind) {
  svg.replaceChildren();
  svgEl('circle', { cx: C, cy: C, r: 102, class: 'rt-face' }, svg);
  const n = kind === 'emt' ? 100 : 96;
  for (let i = 0; i < n; i++) {
    const major = kind === 'emt' ? i % 10 === 0 : i % 4 === 0;
    const [x0, y0] = pt(102, i / n), [x1, y1] = pt(major ? 96 : 99.5, i / n);
    svgEl('line', { x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), class: major ? 'rt-tick major' : 'rt-tick' }, svg);
  }
  const labels = kind === 'emt' ? [...Array(10)].map((_, i) => [i / 10, `.${i}`]) : [0, 3, 6, 9, 12, 15, 18, 21].map((hr) => [hr / 24, String(hr)]);
  for (const [f, t] of labels) {
    const [x, y] = pt(RL, f);
    svgEl('text', { x: f2(x), y: f2(y), class: 'rt-num' }, svg).textContent = t;
  }
  return svg;
}

const ringLocal = $('ring-local'), ringEmt = $('ring-emt'), ringMeet = $('ring-meet');
let built = '';
const handles = new Map(); // `${id}:${end}` -> { local: g, emt: g }
const arcPaths = new Map(); // id -> { local: path, emt: path }
let flipLocal = null;

const offsetAt = (min) => tzOffsetMin(state.zone, new Date(localToMs(state.zone, state.date, min)));
const offsetFrac = () => offsetAt(720) / 1440;
const emtFracOf = (min) => mod(localToMs(state.zone, state.date, min), DAY) / DAY;

function moveEnd(arc, end, min) {
  arc[end] = mod(Math.round(min / 5) * 5, 1440);
  state.preset = '';
  render();
}

function buildRings() {
  face(ringLocal, 'local');
  face(ringEmt, 'emt');
  handles.clear(); arcPaths.clear();
  flipLocal = svgEl('line', { class: 'rt-flip-line' }, ringLocal);
  svgEl('line', { x1: C, y1: C - 104, x2: C, y2: C - 64, class: 'rt-flip-line' }, ringEmt);
  for (const svg of [ringLocal, ringEmt]) {
    const isEmt = svg === ringEmt;
    for (const a of state.arcs) {
      const r = isMain(a) ? R0 : R1;
      const p = svgEl('path', { class: `rt-arc k-${a.kind}`, 'stroke-width': isMain(a) ? 13 : 9 }, svg);
      svgEl('title', {}, p).textContent = arcName(a);
      const e = arcPaths.get(a.id) || {}; e[isEmt ? 'emt' : 'local'] = p; arcPaths.set(a.id, e);
    }
    for (const a of state.arcs) {
      for (const end of ['start', 'end']) {
        const g = svgEl('g', { class: `rt-handle grab k-${a.kind}` }, svg);
        svgEl('circle', { r: 11, class: 'focus-ring' }, g);
        svgEl('circle', { r: isMain(a) ? 5.5 : 4.5, class: 'knob' }, g);
        if (isEmt) g.setAttribute('aria-hidden', 'true');
        else {
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'slider');
          g.setAttribute('aria-label', `${arcName(a)}: ${(end === 'start' ? KINDS[a.kind].from : KINDS[a.kind].to).toLowerCase()}`);
          g.setAttribute('aria-valuemin', '0');
          g.setAttribute('aria-valuemax', '1435');
        }
        draggable(g, svg, {
          onDrag: (p) => {
            const f = mod(Math.atan2(p.x - C, -(p.y - C)) / (2 * Math.PI), 1);
            moveEnd(a, end, isEmt ? (f - offsetFrac()) * 1440 : f * 1440);
          },
          onKey: isEmt ? undefined : (k) => {
            if (k === 'home') return moveEnd(a, end, 0);
            if (k === 'end') return moveEnd(a, end, 1435);
            moveEnd(a, end, a[end] + (Math.abs(k) >= 10 ? Math.sign(k) * 60 : k * 5));
          },
          onEnd: () => announce(`${arcName(a)} ${end === 'start' ? 'starts' : 'ends'} at ${fmtClock(a[end])}, ${emtOf(localToMs(state.zone, state.date, a[end]))}`),
        });
        const hs = handles.get(`${a.id}:${end}`) || {}; hs[isEmt ? 'emt' : 'local'] = g; handles.set(`${a.id}:${end}`, hs);
      }
    }
  }
}
function placeHandle(g, r, f) { const [x, y] = pt(r, f); g.setAttribute('transform', `translate(${f2(x)} ${f2(y)})`); }

// ---------- the editor list ----------
const list = $('rt-arcs');
const toTimeInput = (min) => `${pad(Math.floor(mod(min, 1440) / 60))}:${pad(mod(min, 1440) % 60)}`;
const fromTimeInput = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(v); return m ? (Number(m[1]) * 60 + Number(m[2])) % 1440 : null; };
function buildList() {
  list.replaceChildren();
  for (const a of state.arcs) {
    const li = document.createElement('li');
    li.className = `rt-arc-row k-${a.kind}`;
    li.innerHTML = `<span class="sw" aria-hidden="true"></span><input class="rt-name" id="nm-${a.id}" type="text" maxlength="24">` +
      `<span class="rt-times"><input class="rt-time" id="st-${a.id}" type="time" step="300"><span aria-hidden="true">to</span>` +
      `<input class="rt-time" id="en-${a.id}" type="time" step="300"></span><button class="btn small rt-del" type="button">Remove</button>`;
    const nm = li.querySelector('.rt-name'), st = li.querySelector(`#st-${a.id}`), en = li.querySelector(`#en-${a.id}`);
    nm.value = arcName(a);
    nm.setAttribute('aria-label', `Name of this ${KINDS[a.kind].label.toLowerCase()} activity`);
    st.setAttribute('aria-label', `${arcName(a)} starts`);
    en.setAttribute('aria-label', `${arcName(a)} ends`);
    nm.addEventListener('change', () => { a.label = nm.value.trim(); render(true); });
    const onTime = (inp, end) => inp.addEventListener('input', () => { const m = fromTimeInput(inp.value); if (m !== null) { a[end] = m; state.preset = ''; render(); } });
    onTime(st, 'start'); onTime(en, 'end');
    const del = li.querySelector('.rt-del');
    del.setAttribute('aria-label', `Remove ${arcName(a)}`);
    del.addEventListener('click', () => { state.arcs = state.arcs.filter((x) => x !== a); render(true); $('rt-add').focus(); });
    list.appendChild(li);
  }
}

// ---------- render part 1 ----------
function emtCode(ms) {
  const text = emtOf(ms);
  const c = document.createElement('code');
  setTime(c, text, text.slice(0, 3));
  return c;
}

function render(rebuild = false) {
  const key = state.arcs.map((a) => `${a.id}${a.kind}${a.label}`).join('|');
  if (rebuild || key !== built) { buildRings(); buildList(); built = key; }
  const other = shiftIso(state.date, 6);
  for (const a of state.arcs) {
    const r = isMain(a) ? R0 : R1;
    const ps = arcPaths.get(a.id);
    ps.local.setAttribute('d', arcD(r, a.start / 1440, a.end / 1440));
    const e0 = emtFracOf(a.start);
    ps.emt.setAttribute('d', arcD(r, e0, e0 + mod(a.end - a.start, 1440) / 1440));
    for (const end of ['start', 'end']) {
      const hs = handles.get(`${a.id}:${end}`);
      placeHandle(hs.local, r, a[end] / 1440);
      placeHandle(hs.emt, r, emtFracOf(a[end]));
      hs.local.setAttribute('aria-valuenow', a[end]);
      hs.local.setAttribute('aria-valuetext', `${fmtClock(a[end])}, ${emtOf(localToMs(state.zone, state.date, a[end]))}`);
    }
    const st = $(`st-${a.id}`), en = $(`en-${a.id}`);
    if (st && document.activeElement !== st) st.value = toTimeInput(a.start);
    if (en && document.activeElement !== en) en.value = toTimeInput(a.end);
  }
  // The date change: 00:00 UTC, drawn on the local ring.
  const flipMin = mod(Math.round(offsetFrac() * 1440), 1440);
  const [x0, y0] = pt(104, flipMin / 1440), [x1, y1] = pt(64, flipMin / 1440);
  Object.entries({ x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1) }).forEach(([k, v]) => flipLocal.setAttribute(k, v));
  const city = cityName(state.zone);
  $('rt-flip').innerHTML = `Your EMT date changes at <strong>${fmtClock(flipMin)}</strong> on your clock, while you are ${statusAt(flipMin, state.arcs)}: the same moment, <code>000emt</code>, as for everyone else on Earth.`;

  // The table of new numbers, in the order of the day from waking.
  const sleep = state.arcs.find((a) => a.kind === 'sleep');
  const wake = sleep ? sleep.end : 0;
  const rows = [];
  for (const a of state.arcs) {
    const k = KINDS[a.kind];
    const named = a.label && !isMain(a);
    rows.push({ min: a.start, label: named ? a.label : (isMain(a) && a.label ? `${a.label} starts` : k.from) });
    if (isMain(a)) rows.push({ min: a.end, label: a.label ? `${a.label} ends` : k.to });
  }
  rows.sort((p, q) => mod(p.min - wake, 1440) - mod(q.min - wake, 1440));
  $('th-now').textContent = `EMT, ${fmtDay(state.date)}`;
  $('th-other').textContent = `EMT, ${fmtDay(other)}`;
  const tb = $('rt-numbers').tBodies[0];
  tb.replaceChildren();
  let changed = false;
  for (const r of rows) {
    const tr = document.createElement('tr');
    const th = document.createElement('th'); th.scope = 'row'; th.textContent = r.label;
    const td0 = document.createElement('td'); td0.textContent = fmtClock(r.min);
    const a = localToMs(state.zone, state.date, r.min), b = localToMs(state.zone, other, r.min);
    const td1 = document.createElement('td'), td2 = document.createElement('td');
    td1.appendChild(emtCode(a)); td2.appendChild(emtCode(b));
    if (emtOf(a) !== emtOf(b)) { td2.classList.add('moved'); changed = true; }
    tr.append(th, td0, td1, td2);
    tb.appendChild(tr);
  }
  const offA = offsetAt(720), offB = tzOffsetMin(state.zone, new Date(localToMs(state.zone, other, 720)));
  const month = (iso) => fmtDay(iso).split(' ')[1];
  $('rt-summer-note').textContent = changed
    ? `${city} changes its clocks between ${fmtDay(state.date)} and ${fmtDay(other)}, so the same clock times land ${Math.abs(offB - offA) === 60 ? 'about 42 millidays (one hour)' : `${Math.round(Math.abs(offB - offA) / 1.44)} millidays`} ${offB > offA ? 'earlier' : 'later'} on the world clock. Under EMT no clock would change; your habits would decide whether you follow the Sun.`
    : `${city} keeps the same clock all year, so your EMT numbers are the same in ${month(state.date)} and ${month(other)}.`;

  // The sentence.
  const work = state.arcs.find((a) => a.kind === 'work' || a.kind === 'school');
  const lunch = state.arcs.find((a) => a.kind === 'meal' && /lunch/i.test(a.label)) || state.arcs.find((a) => a.kind === 'meal');
  const at = (min) => `<code>${emtOf(localToMs(state.zone, state.date, min))}</code>`;
  const bits = [];
  if (sleep) bits.push(`wake at ${at(sleep.end)}`);
  if (work) bits.push(`${work.kind === 'school' ? 'start school' : `start ${work.label ? 'your ' + work.label.toLowerCase() : 'work'}`} at ${at(work.start)}`);
  if (lunch) bits.push(`have ${lunch.label ? lunch.label.toLowerCase() : 'a meal'} at ${at(lunch.start)}`);
  if (sleep) bits.push(`go to bed at ${at(sleep.start)}`);
  $('rt-sentence').innerHTML = bits.length
    ? `In ${city} on ${fmtDay(state.date)}, you’d ${bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1) : bits[0]}.`
    : 'Add some sleep or work to see your new numbers.';

  $('rt-winter').setAttribute('aria-pressed', String(state.date.slice(5) === '01-15'));
  $('rt-summer').setAttribute('aria-pressed', String(state.date.slice(5) === '07-15'));
  for (const b of document.querySelectorAll('[data-preset]')) b.setAttribute('aria-pressed', String(b.dataset.preset === state.preset));
  save();
}

// ---------- saving and sharing (this page's own address only) ----------
const encode = () => state.arcs.map((a) => [a.kind, a.start, a.end, a.label ? encodeURIComponent(a.label).replace(/\./g, '%2E') : ''].join('.').replace(/\.$/, '')).join('~');
function decode(s) {
  const arcs = [];
  for (const part of s.split('~')) {
    const [kind, st, en, label] = part.split('.');
    const a = Number(st), b = Number(en);
    if (!Object.hasOwn(KINDS, kind) || !Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= 1440 || b >= 1440) continue;
    let lab = '';
    try { lab = label ? decodeURIComponent(label).slice(0, 24) : ''; } catch { /* ignore */ }
    arcs.push(mkArc([kind, a, b, lab]));
  }
  return arcs.slice(0, 20);
}
const query = () => new URLSearchParams({ z: state.zone, d: state.date, r: encode() }).toString();
let saveTimer = 0;
function save() {
  const qs = query();
  $('rt-share').textContent = `${location.origin}${location.pathname}?${qs}`;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE, qs); } catch { /* private mode */ }
    history.replaceState(null, '', `${location.pathname}?${qs}`);
  }, 120);
}
function load() {
  let qs = location.search.slice(1);
  if (!qs) { try { qs = localStorage.getItem(STORE) || ''; } catch { qs = ''; } }
  if (!qs) { const z = localZone(); if (validZone(z)) state.zone = z; return; }
  const q = new URLSearchParams(qs);
  const z = q.get('z');
  if (z && validZone(z)) state.zone = z;
  const d = q.get('d');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) state.date = d;
  const r = q.get('r');
  if (r) { const arcs = decode(r); if (arcs.length) { state.arcs = arcs; state.preset = ''; } }
}

// ---------- part 2: the meeting ----------
const meet = {
  date: '2026-01-15', milli: 500,
  people: [
    { zone: 'America/Chicago', awake: [h(7), h(23)], work: [h(9), h(17)] },
    { zone: 'Europe/London', awake: [h(7), h(23)], work: [h(9), h(17)] },
    { zone: 'Asia/Tokyo', awake: [h(7), h(23)], work: [h(9), h(17)] },
  ],
};
const meetMs = (milli) => { const [y, m, d] = dateParts(meet.date); return Date.UTC(y, m, d) + milli * 86_400; };
const localMinAt = (zone, ms) => mod(Math.floor(mod(ms, DAY) / 60000) + tzOffsetMin(zone, new Date(ms)), 1440);
function personStatus(p, ms) {
  const min = localMinAt(p.zone, ms);
  if (!inside(min, p.awake[0], p.awake[1])) return 'asleep';
  return inside(min, p.work[0], p.work[1]) ? 'at work' : 'free';
}
const R_MEET = [96, 82, 68];
let marker, markerLine;
const meetArcs = [];
function setMilli(m) {
  meet.milli = mod(Math.round(m), 1000);
  const inp = $('meet-emt');
  inp.value = `${pad(meet.milli, 3)}emt`;
  inp.removeAttribute('aria-invalid');
  $('meet-err').hidden = true;
  renderMeet();
}
function buildMeet() {
  face(ringMeet, 'emt');
  meetArcs.length = 0;
  meet.people.forEach((p, i) => {
    svgEl('circle', { cx: C, cy: C, r: R_MEET[i], class: 'rt-track' }, ringMeet);
    meetArcs.push({
      awake: svgEl('path', { class: 'rt-arc rt-awake', 'stroke-width': 9 }, ringMeet),
      work: svgEl('path', { class: 'rt-arc rt-work', 'stroke-width': 9 }, ringMeet),
    });
  });
  svgEl('line', { x1: C, y1: C - 104, x2: C, y2: C - 58, class: 'rt-flip-line' }, ringMeet);
  markerLine = svgEl('line', { class: 'rt-marker-line' }, ringMeet);
  marker = svgEl('g', { class: 'rt-marker grab', tabindex: '0', role: 'slider', 'aria-label': 'Meeting time', 'aria-valuemin': '0', 'aria-valuemax': '999' }, ringMeet);
  svgEl('circle', { r: 12, class: 'focus-ring' }, marker);
  svgEl('circle', { r: 7, class: 'knob' }, marker);
  draggable(marker, ringMeet, {
    onDrag: (q) => setMilli(mod(Math.atan2(q.x - C, -(q.y - C)) / (2 * Math.PI), 1) * 1000),
    onKey: (k) => setMilli(k === 'home' ? 0 : k === 'end' ? 999 : meet.milli + k),
    onEnd: () => announce(`Meeting at ${pad(meet.milli, 3)}emt`),
  });
  ringMeet.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.rt-marker')) return;
    const q = svgPoint(ringMeet, e);
    setMilli(mod(Math.atan2(q.x - C, -(q.y - C)) / (2 * Math.PI), 1) * 1000);
  });
}
function windowFracs(p, win) {
  const a = mod(localToMs(p.zone, meet.date, win[0]), DAY) / DAY;
  return [a, a + mod(win[1] - win[0], 1440) / 1440];
}
function fmtLocal(zone, ms, withDate) {
  const d = new Date(ms);
  const time = d.toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  const day = d.toLocaleDateString('en-GB', withDate ? { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' } : { timeZone: zone, weekday: 'long' });
  return `${time} ${day.replace(',', '')}`;
}
function clockChange(zone, ms) {
  // The first clock change within three weeks either side of the meeting, or null.
  const off0 = tzOffsetMin(zone, new Date(ms - 21 * DAY));
  for (let t = ms - 21 * DAY; t <= ms + 21 * DAY; t += 3600_000) if (tzOffsetMin(zone, new Date(t)) !== off0) return t;
  return null;
}
function renderMeet() {
  const ms = meetMs(meet.milli);
  meet.people.forEach((p, i) => {
    meetArcs[i].awake.setAttribute('d', arcD(R_MEET[i], ...windowFracs(p, p.awake)));
    meetArcs[i].work.setAttribute('d', arcD(R_MEET[i], ...windowFracs(p, p.work)));
  });
  const f = meet.milli / 1000;
  const [mx, my] = pt(108, f), [lx, ly] = pt(58, f);
  marker.setAttribute('transform', `translate(${f2(mx)} ${f2(my)})`);
  Object.entries({ x1: f2(lx), y1: f2(ly), x2: f2(mx), y2: f2(my) }).forEach(([k, v]) => markerLine.setAttribute(k, v));
  const text = `${pad(meet.milli, 3)}emt`;
  marker.setAttribute('aria-valuenow', meet.milli);
  marker.setAttribute('aria-valuetext', `${text}: ${meet.people.map((p) => `${cityName(p.zone)} ${fmtLocal(p.zone, ms, false)}, ${personStatus(p, ms)}`).join('; ')}`);

  const ul = $('rt-people');
  ul.replaceChildren();
  for (const p of meet.people) {
    const st = personStatus(p, ms);
    const li = document.createElement('li');
    li.className = `st-${st.replace(' ', '-')}`;
    li.innerHTML = '<span class="who"></span> <span class="when"></span> — <span class="st"></span>';
    li.querySelector('.who').textContent = cityName(p.zone);
    li.querySelector('.when').textContent = fmtLocal(p.zone, ms, false);
    li.querySelector('.st').textContent = st;
    ul.appendChild(li);
  }
  const inv = $('inv-time');
  const c = document.createElement('code'); setTime(c, text, text.slice(0, 3));
  inv.replaceChildren(c);
  const tEl = $('inv-stamp').querySelector('time');
  tEl.querySelector('code').textContent = emt.formatStamp(emt.fromUnixMs(ms), 3);
  tEl.setAttribute('datetime', new Date(ms).toISOString());
  const old = $('inv-old');
  old.replaceChildren();
  for (const p of meet.people) { const li = document.createElement('li'); li.textContent = `${fmtLocal(p.zone, ms, true)} in ${cityName(p.zone)}`; old.appendChild(li); }
  const changes = meet.people.map((p) => [p, clockChange(p.zone, ms)]).filter(([, t]) => t !== null);
  $('inv-dst').textContent = changes.length
    ? changes.map(([p, t]) => `${cityName(p.zone)} changes its clocks on ${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: p.zone })}`).join('; ') +
      '. Around a change the gaps between the cities shift by an hour, and a repeating call booked in local times stops meeting. The EMT invitation does not move.'
    : 'None of the three cities changes its clocks within three weeks of this date.';
  renderBest();
}
function bestRuns() {
  const scores = [];
  for (let m = 0; m < 1000; m++) {
    const ms = meetMs(m);
    let awake = 0, work = 0;
    for (const p of meet.people) { const s = personStatus(p, ms); if (s !== 'asleep') awake++; if (s === 'at work') work++; }
    scores.push(awake * 10 + work);
  }
  const top = Math.max(...scores);
  const runs = [];
  for (let m = 0; m < 1000; m++) {
    if (scores[m] !== top) continue;
    if (runs.length && runs.at(-1)[1] === m - 1) runs.at(-1)[1] = m; else runs.push([m, m]);
  }
  if (runs.length > 1 && runs[0][0] === 0 && runs.at(-1)[1] === 999) { const last = runs.pop(); runs[0] = [last[0] - 1000, runs[0][1]]; }
  return { top, runs };
}
const pm = (m) => `<code>${pad(mod(m, 1000), 3)}emt</code>`;
const WORDS = ['none', 'one', 'two', 'all three'];
function renderBest() {
  const { top, runs } = bestRuns();
  const awake = Math.floor(top / 10), work = top % 10;
  const span = runs.map(([a, b]) => `from ${pm(a)} to ${pm(b + 1)}`).join(' and ');
  const who = awake === 3 ? 'all three are awake' : awake === 0 ? 'nobody is awake' : `${WORDS[awake]} of the three at most can be awake`;
  const w = work ? `, ${work === 3 ? 'and all three are at work' : `with ${WORDS[work]} at work`}` : (awake ? ', though never all at work at once' : '');
  $('meet-best-text').innerHTML = `Best: ${span}: ${who}${w}.`;
}
$('meet-best').addEventListener('click', () => {
  const { runs } = bestRuns();
  const longest = runs.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p));
  setMilli(Math.floor((longest[0] + longest[1] + 1) / 2));
  announce(`Suggested ${pad(meet.milli, 3)}emt`);
});
$('meet-emt').addEventListener('input', (e) => {
  const v = e.target.value.trim();
  let milli = null;
  try { milli = Number(emt.parseTime(v) * 1000n / emt.NS_PER_DAY); } catch {
    const m = /^\.?(\d{3})$/.exec(v); if (m) milli = Number(m[1]);
  }
  const err = $('meet-err');
  if (milli === null) { e.target.setAttribute('aria-invalid', 'true'); err.hidden = false; err.textContent = 'Write a time like 625emt: three digits, then emt.'; return; }
  e.target.removeAttribute('aria-invalid'); err.hidden = true;
  meet.milli = milli; renderMeet();
});
$('meet-date').addEventListener('input', (e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { meet.date = e.target.value; renderMeet(); } });

function buildFriends() {
  const box = $('rt-friends');
  box.replaceChildren();
  meet.people.forEach((p, i) => {
    const fs = document.createElement('fieldset');
    fs.className = 'rt-friend';
    fs.innerHTML = `<legend>${['First', 'Second', 'Third'][i]} friend <span class="ring-note">(${['outer', 'middle', 'inner'][i]} ring)</span></legend>
      <div class="lab-control"><label for="fz-${i}">City</label><select id="fz-${i}">${CITIES.map(([z, c]) => `<option value="${z}">${c}</option>`).join('')}</select></div>
      <div class="rt-pair"><span class="label">Awake</span><input id="fa0-${i}" type="time" step="300" aria-label="Friend ${i + 1} wakes at"><span aria-hidden="true">to</span><input id="fa1-${i}" type="time" step="300" aria-label="Friend ${i + 1} goes to bed at"></div>
      <div class="rt-pair"><span class="label">At work</span><input id="fw0-${i}" type="time" step="300" aria-label="Friend ${i + 1} starts work at"><span aria-hidden="true">to</span><input id="fw1-${i}" type="time" step="300" aria-label="Friend ${i + 1} finishes work at"></div>
      ${i === 0 ? '<button class="btn small" type="button" id="use-mine">Use my day from above</button>' : ''}`;
    box.appendChild(fs);
    const sel = fs.querySelector(`#fz-${i}`);
    if (!CITIES.some((c) => c[0] === p.zone)) sel.insertAdjacentHTML('afterbegin', `<option value="${p.zone}">${cityName(p.zone)}</option>`);
    sel.value = p.zone;
    sel.addEventListener('change', () => { p.zone = sel.value; renderMeet(); });
    const bind = (id, arr, k) => {
      const inp = fs.querySelector(`#${id}`);
      inp.value = toTimeInput(arr[k]);
      inp.addEventListener('input', () => { const m = fromTimeInput(inp.value); if (m !== null) { arr[k] = m; renderMeet(); } });
    };
    bind(`fa0-${i}`, p.awake, 0); bind(`fa1-${i}`, p.awake, 1); bind(`fw0-${i}`, p.work, 0); bind(`fw1-${i}`, p.work, 1);
  });
  $('use-mine').addEventListener('click', () => {
    const p = meet.people[0];
    const sleep = state.arcs.find((a) => a.kind === 'sleep');
    const work = state.arcs.find((a) => a.kind === 'work' || a.kind === 'school');
    p.zone = state.zone;
    if (sleep) p.awake = [sleep.end, sleep.start];
    if (work) p.work = [work.start, work.end];
    buildFriends(); renderMeet();
    $('use-mine').focus();
    announce('The first friend now keeps your day.');
  });
}

// ---------- controls ----------
function fillZones() {
  const sel = $('rt-zone');
  sel.replaceChildren();
  const zones = [...CITIES];
  if (!zones.some((c) => c[0] === state.zone)) zones.unshift([state.zone, `${cityName(state.zone)} (your zone)`]);
  for (const [z, c] of zones) { const o = document.createElement('option'); o.value = z; o.textContent = c; sel.appendChild(o); }
  sel.value = state.zone;
}
$('rt-zone').addEventListener('change', (e) => { state.zone = e.target.value; render(); });
$('rt-date').addEventListener('input', (e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { state.date = e.target.value; render(); } });
const setDate = (iso) => { state.date = iso; $('rt-date').value = iso; render(); };
$('rt-winter').addEventListener('click', () => setDate(`${state.date.slice(0, 4)}-01-15`));
$('rt-summer').addEventListener('click', () => setDate(`${state.date.slice(0, 4)}-07-15`));
for (const b of document.querySelectorAll('[data-preset]')) {
  b.addEventListener('click', () => { state.preset = b.dataset.preset; state.arcs = PRESETS[state.preset].map(mkArc); render(true); });
}
$('rt-add').addEventListener('click', () => {
  const kind = $('rt-add-kind').value;
  const used = new Set(state.arcs.map((a) => a.start));
  let start = h(10);
  while (used.has(start)) start = mod(start + 60, 1440);
  const a = mkArc([kind, start, mod(start + 60, 1440)]);
  state.arcs.push(a); state.preset = '';
  render(true);
  $(`st-${a.id}`)?.focus();
  announce(`Added ${arcName(a)} from ${fmtClock(a.start)} to ${fmtClock(a.end)}`);
});

load();
fillZones();
$('rt-date').value = state.date;
buildMeet();
buildFriends();
render(true);
renderMeet();
