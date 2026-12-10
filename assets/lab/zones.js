// Who gets dark mornings: eight cities' sunrises and sunsets across a year, on clocks the
// visitor can move, and then on one worldwide clock. Solar values from sun.js; real offsets
// from the browser's time-zone database; EMT readings from ../emt.js.
import { emt } from '../common.js';
import { sunTimes } from './sun.js';
import { svgEl, draggable, clamp, mod, pad, announce } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const CITIES = [
  { id: 'madrid', name: 'Madrid', lat: 40.4168, lon: -3.7038, zone: 'Europe/Madrid' },
  { id: 'lisbon', name: 'Lisbon', lat: 38.7223, lon: -9.1393, zone: 'Europe/Lisbon' },
  { id: 'london', name: 'London', lat: 51.5074, lon: -0.1278, zone: 'Europe/London' },
  { id: 'moscow', name: 'Moscow', lat: 55.7558, lon: 37.6173, zone: 'Europe/Moscow' },
  { id: 'kashgar', name: 'Kashgar', lat: 39.4704, lon: 75.9898, zone: 'Asia/Shanghai' },
  { id: 'beijing', name: 'Beijing', lat: 39.9042, lon: 116.4074, zone: 'Asia/Shanghai' },
  { id: 'chicago', name: 'Chicago', lat: 41.8781, lon: -87.6298, zone: 'America/Chicago' },
  { id: 'caracas', name: 'Caracas', lat: 10.4806, lon: -66.9036, zone: 'America/Caracas' },
];

// Facts and quotations from research/oddities.md and research/notes/clock-notes.md (all [verified]).
const STORIES = {
  spain: { set: { madrid: { delta: -60 } },
    text: 'Franco moved Spain to Berlin’s time in 1940 as a wartime measure, and it was never reversed. Some observers link it to Spain’s late meals and late nights. Here Madrid is put back on London’s time.' },
  portugal: { set: { lisbon: { delta: 60 } },
    text: 'In 1992 Portugal moved to Central European Time to match its trading partners. In winter the Sun rose at nine; children fell asleep in morning classes; a study found no energy saved. Portugal went back in 1996.' },
  kashgar: { set: { kashgar: { delta: -120 } },
    text: 'Officially Kashgar keeps Beijing time; many Uyghurs keep Xinjiang time, two hours behind. A tour guide: “I say to the Chinese guy, come at 4 o’clock, and to the Uighur guy, come at 2 o’clock, and then everybody will be there the same time.”' },
  usa1974: { set: { chicago: { mode: 'summer' } },
    text: 'In the oil crisis the United States kept summer time through the winter, from 6 January 1974. Support fell from 79% to 42% in one winter, and the experiment was ended early, on 27 October 1974, over dark winter mornings.' },
  uk1968: { set: { london: { mode: 'summer' } },
    text: 'From 27 October 1968 Britain kept Greenwich time plus one hour all year. In December 1970 the House of Commons voted 366 to 81 to end the experiment, which finished in October 1971.' },
  russia2011: { set: { moscow: { mode: 'summer' } },
    text: 'In 2011 Russia’s clocks did not go back in October, leaving Moscow an hour further ahead all year. On 26 October 2014 the clocks in most of the country were moved back an hour.' },
  venezuela: { set: { caracas: { delta: -30 } },
    text: 'On 9 December 2007 Hugo Chávez moved Venezuela half an hour back, to four and a half hours behind Greenwich. The change was reversed on 30 April 2016.' },
  eu: { set: { madrid: { mode: 'standard' }, lisbon: { mode: 'standard' } },
    text: 'The European Union’s 2018 consultation drew 4.6 million responses, and the Parliament backed ending the twice-yearly change. The member states have not agreed which time to keep. Here Madrid and Lisbon keep their winter time all year; Britain, outside the Union, is left as it is.' },
};

// ---------- the year: sunrise and sunset in UTC, and real offsets, computed once ----------

const YEAR = new Date().getUTCFullYear();
const NDAYS = (YEAR % 4 === 0 && (YEAR % 100 !== 0 || YEAR % 400 === 0)) ? 366 : 365;
const DEC21 = Math.round((Date.UTC(YEAR, 11, 21) - Date.UTC(YEAR, 0, 1)) / DAY);
const fmts = new Map();
function offsetAt(zone, ms) {
  let f = fmts.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    fmts.set(zone, f);
  }
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return Math.round((Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute) - Math.floor(ms / 60000) * 60000) / 60000);
}
for (const c of CITIES) {
  c.rise = []; c.set = []; c.real = [];
  for (let d = 0; d < NDAYS; d++) {
    const noon = Date.UTC(YEAR, 0, 1 + d, 12) - c.lon * 240_000; // this place's mean noon
    const t = sunTimes(noon, c.lat, c.lon);
    c.rise.push(t.rise); c.set.push(t.set);
    c.real.push(offsetAt(c.zone, noon));
  }
  c.std = Math.min(...c.real);
  c.summer = Math.max(...c.real);
  c.hasDst = c.summer !== c.std;
}

// ---------- state ----------

const state = { day: DEC21, morn: 480, eve: 1020, view: 'clock', city: {} };
const resetCities = () => { for (const c of CITIES) state.city[c.id] = { delta: 0, mode: 'now' }; };
resetCities();

/** The clock's offset from UTC (minutes) for a city on a day, under the visitor's settings. */
function offset(c, d, s = state.city[c.id]) {
  const base = s.mode === 'standard' ? c.std : s.mode === 'summer' ? (c.hasDst ? c.summer : c.std + 60) : c.real[d];
  return base + s.delta;
}
/** Minutes after local midnight of an instant on a city's clock. */
const clockMin = (ms, off) => mod(mod(ms, DAY) / 60000 + off, 1440);
/** Fraction of the UTC day: the EMT time of day. */
const utcFrac = (ms) => mod(ms, DAY) / DAY;
const hm = (min) => { const m = Math.floor(min) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const emtTime = (ms) => emt.formatTime(emt.fromUnixMs(ms), 3);
const fmtOff = (min) => {
  if (min === 0) return 'UTC';
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + pad(a % 60) : ''}`;
};
const dateLabel = (d) => { const t = new Date(Date.UTC(YEAR, 0, 1 + d)); return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`; };
const hmDur = (min) => { const a = Math.abs(min); return `${Math.floor(a / 60) ? `${Math.floor(a / 60)} h ` : ''}${a % 60 ? `${a % 60} min` : ''}`.trim() || '0 min'; };

function counts(c, s = state.city[c.id]) {
  let dm = 0, de = 0;
  for (let d = 0; d < NDAYS; d++) {
    const off = offset(c, d, s);
    if (c.rise[d] !== null && clockMin(c.rise[d], off) > state.morn) dm++;
    if (c.set[d] !== null && clockMin(c.set[d], off) < state.eve) de++;
  }
  return { dm, de };
}
const baseline = (c) => counts(c, { delta: 0, mode: 'now' });

// ---------- the map: each clock against the Sun ----------

const map = $('zn-map');
const MX0 = 34, MX1 = 346, MY0 = 22, MY1 = 206, AHEAD_MIN = -3, AHEAD_MAX = 4; // hours
const mx = (lon) => MX0 + (lon + 180) / 360 * (MX1 - MX0);
const my = (h) => MY1 - (h - AHEAD_MIN) / (AHEAD_MAX - AHEAD_MIN) * (MY1 - MY0);
/** How far a city's clock runs ahead of its local mean solar time, in hours. */
const aheadH = (c, d) => (offset(c, d) - c.lon * 4) / 60;

(function drawMapFrame() {
  for (let z = -12; z <= 12; z += 2) { // alternate nominal 15° zones
    const a = Math.max(-180, z * 15 - 7.5), b = Math.min(180, z * 15 + 7.5);
    svgEl('rect', { x: mx(a), y: MY0, width: mx(b) - mx(a), height: MY1 - MY0, class: 'zn-stripe' }, map);
  }
  for (let h = AHEAD_MIN; h <= AHEAD_MAX; h++) {
    svgEl('line', { x1: MX0, x2: MX1, y1: my(h), y2: my(h), class: h === 0 ? 'zn-zero' : 'zn-grid' }, map);
    const t = svgEl('text', { x: MX0 - 4, y: my(h), class: 'zn-axis', 'text-anchor': 'end', 'dominant-baseline': 'central' }, map);
    t.textContent = h === 0 ? '0' : `${h > 0 ? '+' : '−'}${Math.abs(h)} h`;
  }
  for (const lon of [-120, -60, 0, 60, 120]) {
    const t = svgEl('text', { x: mx(lon), y: MY1 + 13, class: 'zn-axis', 'text-anchor': 'middle' }, map);
    t.textContent = lon === 0 ? '0°' : `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}`;
  }
  const up = svgEl('text', { x: MX0 + 4, y: MY0 + 10, class: 'zn-axis zn-note' }, map);
  up.textContent = 'clock ahead of the Sun: late sunrises';
  const dn = svgEl('text', { x: MX0 + 4, y: MY1 - 5, class: 'zn-axis zn-note' }, map);
  dn.textContent = 'clock behind the Sun: early sunsets';
})();

const dots = new Map();
// Label placement: side (1 right, −1 left) and a vertical nudge, so neighbours do not collide.
const LABEL_SIDE = { madrid: 1, lisbon: -1, london: 1, moscow: 1, kashgar: -1, beijing: 1, chicago: 1, caracas: -1 };
const LABEL_DY = { madrid: 0, lisbon: -9, london: 4, moscow: -8, kashgar: 0, beijing: 8, chicago: 6, caracas: 0 };
for (const c of CITIES) {
  const g = svgEl('g', { class: 'zn-dot grab', tabindex: '0', role: 'slider', 'aria-label': `${c.name}’s clock`,
    'aria-valuemin': String(AHEAD_MIN * 60), 'aria-valuemax': String(AHEAD_MAX * 60) }, map);
  svgEl('line', { class: 'zn-stem' }, g);
  svgEl('circle', { r: 11, class: 'focus-ring' }, g);
  svgEl('circle', { r: 5.5, class: 'zn-pt' }, g);
  const t = svgEl('text', { class: 'zn-name', 'dominant-baseline': 'central', 'text-anchor': LABEL_SIDE[c.id] > 0 ? 'start' : 'end' }, g);
  t.textContent = c.name;
  dots.set(c.id, g);
  draggable(g, map, {
    onDrag: ({ y }) => {
      if (state.view === 'emt') return;
      const h = AHEAD_MIN + (MY1 - y) / (MY1 - MY0) * (AHEAD_MAX - AHEAD_MIN);
      const want = Math.round((h * 60 + c.lon * 4) / 15) * 15; // the offset the visitor is pointing at
      const s = state.city[c.id];
      const base = offset(c, state.day) - s.delta;
      const nd = clamp(want - base, -360, 360);
      if (nd !== s.delta) { s.delta = nd; update(); }
    },
    onKey: (k) => { if (typeof k === 'number' && state.view !== 'emt') shift(c, (Math.abs(k) >= 10 ? 60 : 15) * Math.sign(k)); },
  });
}

function drawMap() {
  for (const c of CITIES) {
    const g = dots.get(c.id), x = mx(c.lon), a = aheadH(c, state.day), y = my(clamp(a, AHEAD_MIN, AHEAD_MAX));
    const [stem, ring, pt, name] = g.children;
    stem.setAttribute('x1', x); stem.setAttribute('x2', x); stem.setAttribute('y1', my(0)); stem.setAttribute('y2', y);
    for (const el of [ring, pt]) { el.setAttribute('cx', x); el.setAttribute('cy', y); }
    name.setAttribute('x', x + 9 * LABEL_SIDE[c.id]); name.setAttribute('y', y + LABEL_DY[c.id]);
    const s = state.city[c.id];
    g.classList.toggle('moved', s.delta !== 0 || s.mode !== 'now');
    const mins = Math.round(a * 60);
    g.setAttribute('aria-valuenow', String(mins));
    g.setAttribute('aria-valuetext', `clock ${fmtOff(offset(c, state.day))}, ${hmDur(mins)} ${mins >= 0 ? 'ahead of' : 'behind'} the Sun on ${dateLabel(state.day)}`);
  }
  map.classList.toggle('zn-locked', state.view === 'emt');
}

// ---------- the cities ----------

const list = $('zn-cities');
list.replaceChildren();
const cards = new Map();
for (const c of CITIES) {
  const li = document.createElement('li');
  li.className = 'zn-city';
  li.id = `zn-${c.id}`;
  li.innerHTML = `
    <div class="zn-city-head"><h3>${c.name}</h3><p class="zn-clock hint" data-k="clock"></p></div>
    <div class="zn-ctl">
      <div class="lab-row" role="group" aria-label="Move ${c.name}’s clock">
        <button class="btn small" type="button" data-k="minus" aria-label="Put ${c.name}’s clock back 15 minutes">−15 min</button>
        <output class="zn-delta" data-k="delta">as now</output>
        <button class="btn small" type="button" data-k="plus" aria-label="Put ${c.name}’s clock forward 15 minutes">+15 min</button>
      </div>
      <select data-k="mode" aria-label="Summer time in ${c.name}">
        <option value="now">Summer time as now</option>
        <option value="standard">No summer time</option>
        <option value="summer">Summer time all year</option>
      </select>
    </div>
    <svg class="zn-year" viewBox="0 0 320 150" role="img" data-k="chart"><title>${c.name}: daylight across the year</title></svg>
    <dl class="lab-readout zn-read">
      <div><dt data-k="day-l">Sunrise and sunset</dt><dd data-k="rs"></dd></div>
      <div><dt>Dark mornings a year</dt><dd data-k="dm"></dd></div>
      <div><dt>Dark evenings a year</dt><dd data-k="de"></dd></div>
      <div hidden><dt>Today’s 9:00 is</dt><dd data-k="habit"></dd></div>
    </dl>`;
  list.append(li);
  const q = (k) => li.querySelector(`[data-k="${k}"]`);
  const card = { li, clock: q('clock'), delta: q('delta'), mode: q('mode'), chart: q('chart'), dayL: q('day-l'), rs: q('rs'), dm: q('dm'), de: q('de'), habit: q('habit'), minus: q('minus'), plus: q('plus') };
  if (!c.hasDst) {
    card.mode.options[0].textContent = 'No summer time (as now)';
    card.mode.options[1].remove();
  }
  card.minus.addEventListener('click', () => shift(c, -15));
  card.plus.addEventListener('click', () => shift(c, 15));
  card.mode.addEventListener('change', () => { state.city[c.id].mode = card.mode.value; update(); });
  cards.set(c.id, card);
}

function shift(c, by) {
  const s = state.city[c.id];
  s.delta = clamp(s.delta + by, -360, 360);
  update();
}

function drawChart(c, card) {
  const svg = card.chart;
  while (svg.lastChild && svg.lastChild.nodeName !== 'title') svg.lastChild.remove();
  const X0 = 40, X1 = 316, Y0 = 6, Y1 = 132;
  const w = (X1 - X0) / NDAYS;
  const yOf = (frac) => Y0 + frac * (Y1 - Y0); // midnight at the top
  const emtView = state.view === 'emt';
  svgEl('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, class: 'zn-night' }, svg);
  const labels = emtView ? ['.000', '.250', '.500', '.750', '.000'] : ['00:00', '06:00', '12:00', '18:00', '24:00'];
  for (let i = 0; i <= 4; i++) {
    const t = svgEl('text', { x: X0 - 3, y: yOf(i / 4), class: 'zn-axis', 'text-anchor': 'end', 'dominant-baseline': 'central' }, svg);
    t.textContent = labels[i];
  }
  const parts = { day: '', dm: '', de: '' };
  const band = (a, b, d, key) => { // a, b: fractions of the day; the band may wrap past midnight
    if (b < a) { band(a, 1, d, key); band(0, b, d, key); return; }
    const x = X0 + d * w, y0 = yOf(a), y1 = yOf(b);
    parts[key] += `M${x.toFixed(2)} ${y0.toFixed(2)}h${(w + 0.2).toFixed(2)}V${Math.max(y1, y0 + 0.3).toFixed(2)}h${(-w - 0.2).toFixed(2)}Z`;
  };
  for (let d = 0; d < NDAYS; d++) {
    if (c.rise[d] === null) continue;
    const off = offset(c, d);
    const r = emtView ? utcFrac(c.rise[d]) : clockMin(c.rise[d], off) / 1440;
    const s = emtView ? utcFrac(c.set[d]) : clockMin(c.set[d], off) / 1440;
    band(r, s, d, 'day');
    if (!emtView) {
      const m = state.morn / 1440, e = state.eve / 1440;
      if (r > m) band(m, r, d, 'dm');
      if (s < e) band(s, e, d, 'de');
    }
  }
  svgEl('path', { d: parts.day, class: 'zn-day' }, svg);
  if (parts.dm) svgEl('path', { d: parts.dm, class: 'zn-dm' }, svg);
  if (parts.de) svgEl('path', { d: parts.de, class: 'zn-de' }, svg);
  for (let i = 1; i < 4; i++) svgEl('line', { x1: X0, x2: X1, y1: yOf(i / 4), y2: yOf(i / 4), class: 'zn-grid' }, svg);
  if (!emtView) for (const v of [state.morn, state.eve]) svgEl('line', { x1: X0, x2: X1, y1: yOf(v / 1440), y2: yOf(v / 1440), class: 'zn-thr' }, svg);
  for (let m = 0; m < 12; m++) {
    const d = Math.round((Date.UTC(YEAR, m, 15) - Date.UTC(YEAR, 0, 1)) / DAY);
    const t = svgEl('text', { x: X0 + (d + 0.5) * w, y: Y1 + 12, class: 'zn-axis', 'text-anchor': 'middle' }, svg);
    t.textContent = MONTHS[m][0];
  }
  const xd = X0 + (state.day + 0.5) * w;
  svgEl('line', { x1: xd, x2: xd, y1: Y0 - 2, y2: Y1 + 2, class: 'zn-today' }, svg);
}

function update() {
  const d = state.day;
  const emtView = state.view === 'emt';
  $('zn-day-out').textContent = dateLabel(d);
  $('zn-morn-out').textContent = hm(state.morn);
  $('zn-eve-out').textContent = hm(state.eve);
  let tdm = 0, tde = 0, bdm = 0, bde = 0, moved = false;
  for (const c of CITIES) {
    const card = cards.get(c.id), s = state.city[c.id];
    const off = offset(c, d);
    const cnt = counts(c), base = baseline(c);
    tdm += cnt.dm; tde += cnt.de; bdm += base.dm; bde += base.de;
    if (s.delta !== 0 || s.mode !== 'now') moved = true;
    const a = Math.round(aheadH(c, d) * 60);
    card.clock.textContent = emtView
      ? 'Reads the same worldwide clock as every other city.'
      : `Clock ${fmtOff(off)} on ${dateLabel(d)}: ${Math.abs(a) < 5 ? 'about level with the Sun' : `${hmDur(a)} ${a > 0 ? 'ahead of' : 'behind'} the Sun`}.`;
    card.delta.textContent = s.delta === 0 ? 'as now' : `${s.delta > 0 ? '+' : '−'}${hmDur(s.delta)}`;
    card.mode.value = s.mode;
    card.mode.disabled = emtView; card.minus.disabled = emtView; card.plus.disabled = emtView;
    card.dayL.textContent = `Sunrise and sunset, ${dateLabel(d)}`;
    if (c.rise[d] === null) { card.rs.textContent = 'the Sun does not rise or set'; delete card.rs.dataset.riseFrac; }
    else if (emtView) {
      card.rs.textContent = `${emtTime(c.rise[d])} – ${emtTime(c.set[d])}`;
      card.rs.dataset.riseFrac = utcFrac(c.rise[d]).toFixed(5);
    } else {
      card.rs.textContent = `${hm(clockMin(c.rise[d], off))} – ${hm(clockMin(c.set[d], off))}`;
      delete card.rs.dataset.riseFrac;
    }
    const diff = (n, b) => n === b ? '' : ` (${n > b ? '+' : '−'}${Math.abs(n - b)})`;
    card.dm.textContent = emtView ? 'up to each town' : `${cnt.dm}${diff(cnt.dm, base.dm)}`;
    card.de.textContent = emtView ? 'up to each town' : `${cnt.de}${diff(cnt.de, base.de)}`;
    card.dm.dataset.n = String(cnt.dm);
    card.habit.parentElement.hidden = !emtView;
    if (emtView) {
      const nine = (o) => emt.formatTime(emt.fromUnixMs(Date.UTC(YEAR, 0, 1, 9, 0) - o * 60000), 3);
      card.habit.textContent = c.hasDst ? `${nine(c.std)} winter · ${nine(c.summer)} summer` : nine(c.std);
    }
    drawChart(c, card);
  }
  drawMap();
  const v = $('zn-verdict');
  if (emtView) {
    v.textContent = 'On one worldwide clock there is no offset to move: every city reads the same number at the same instant, and each chart shows the Sun as it is. Whether a morning is dark now depends only on when each town chooses to open its schools and offices.';
  } else if (moved) {
    v.textContent = `With your clocks, these eight cities have ${tdm} dark mornings and ${tde} dark evenings a year between them, against ${bdm} and ${bde} with today’s.`;
  } else {
    v.textContent = `With today’s clocks, these eight cities have ${tdm} dark mornings and ${tde} dark evenings a year between them.`;
  }
  $('zn-view-clock').setAttribute('aria-pressed', String(!emtView));
  $('zn-view-emt').setAttribute('aria-pressed', String(emtView));
}

// ---------- controls ----------

const dayInput = $('zn-day');
dayInput.max = String(NDAYS - 1);
dayInput.value = String(state.day);
dayInput.addEventListener('input', () => { state.day = Math.min(NDAYS - 1, Number(dayInput.value)); update(); });
$('zn-morn').addEventListener('input', (e) => { state.morn = Number(e.target.value); update(); });
$('zn-eve').addEventListener('input', (e) => { state.eve = Number(e.target.value); update(); });
$('zn-view-clock').addEventListener('click', () => { state.view = 'clock'; update(); announce('Each city on its own clock'); });
$('zn-view-emt').addEventListener('click', () => { state.view = 'emt'; update(); announce('All eight cities on one worldwide clock'); });
$('zn-reset').addEventListener('click', () => { resetCities(); state.view = 'clock'; $('zn-story').textContent = 'Every clock is back where it is today.'; update(); });
for (const b of document.querySelectorAll('[data-story]')) {
  b.addEventListener('click', () => {
    const st = STORIES[b.dataset.story];
    resetCities();
    state.view = 'clock';
    for (const [id, s] of Object.entries(st.set)) Object.assign(state.city[id], s);
    state.day = DEC21; dayInput.value = String(DEC21);
    update();
    const changed = Object.keys(st.set).map((id) => {
      const c = CITIES.find((x) => x.id === id), n = counts(c), base = baseline(c);
      return `${c.name} now: ${n.dm} dark mornings (was ${base.dm}), ${n.de} dark evenings (was ${base.de}).`;
    }).join(' ');
    $('zn-story').textContent = `${st.text} ${changed}`;
  });
}

update();
