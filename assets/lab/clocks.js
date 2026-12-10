// One moment, many clocks. A single instant (Unix ms) and a place; every card reads the instant
// its own way, and every card can set it. EMT values come only from ../emt.js.
import { emt, setStamp, tzOffsetMin, localZone } from '../common.js';
import { sunTimes, meanSolarMin } from './sun.js';
import { svgEl, draggable, mod, pad, clamp, RAD, announce } from './kit.js';

const DAY = 86_400_000, HOUR = 3_600_000;
const $ = (id) => document.getElementById(id);

const PLACES = {
  paris: { name: 'Paris', lat: 48.8566, lon: 2.3522, zone: 'Europe/Paris' },
  greenwich: { name: 'Greenwich', lat: 51.4779, lon: 0, zone: 'Europe/London' },
  venice: { name: 'Venice', lat: 45.4408, lon: 12.3155, zone: 'Europe/Rome' },
  babylon: { name: 'Babylon', lat: 32.5422, lon: 44.4209, zone: 'Asia/Baghdad' },
  xian: { name: 'Xi’an', lat: 34.3416, lon: 108.9398, zone: 'Asia/Shanghai' },
  istanbul: { name: 'Istanbul', lat: 41.0082, lon: 28.9784, zone: 'Europe/Istanbul' },
  kyoto: { name: 'Kyoto', lat: 35.0116, lon: 135.7681, zone: 'Asia/Tokyo' },
  chicago: { name: 'Chicago', lat: 41.8781, lon: -87.6298, zone: 'America/Chicago' },
  tromso: { name: 'Tromsø', lat: 69.6496, lon: 18.956, zone: 'Europe/Oslo' },
};
const BRANCHES = [['子', 'zǐ'], ['丑', 'chǒu'], ['寅', 'yín'], ['卯', 'mǎo'], ['辰', 'chén'], ['巳', 'sì'],
  ['午', 'wǔ'], ['未', 'wèi'], ['申', 'shēn'], ['酉', 'yǒu'], ['戌', 'xū'], ['亥', 'hài']];

let t = Date.now();
let place = { ...PLACES.paris };

// ---------- the Sun's events around an instant ----------

function sunEvents(ms) {
  const ev = [];
  for (const d of [-1, 0, 1]) {
    const s = sunTimes(ms + d * DAY, place.lat, place.lon);
    if (s.rise == null) return { polar: s.polar };
    ev.push({ k: 'rise', t: s.rise }, { k: 'set', t: s.set });
  }
  ev.sort((a, b) => a.t - b.t);
  const last = (k, off = 0) => ev.filter((e) => e.k === k && e.t + off <= ms + 1).pop();
  const next = (k, after, off = 0) => ev.find((e) => e.k === k && e.t + off > after + 1);
  return { ev, last, next, polar: null };
}

/** The seasonal-hour cycle holding `ms`: sunrise R0, sunset S0, next sunrise R1. */
function seasonalCycle(ms) {
  const s = sunEvents(ms);
  if (s.polar) return { polar: s.polar };
  const R0 = s.last('rise'); if (!R0) return { polar: 'day' };
  const S0 = s.next('set', R0.t), R1 = S0 && s.next('rise', S0.t);
  if (!S0 || !R1) return { polar: 'day' };
  return { R0: R0.t, S0: S0.t, R1: R1.t };
}
/** Equal hours counted from the last sunrise (Babylonian) or sunset (Italian, Ottoman). */
function fromEvent(ms, kind, offMin = 0) {
  const s = sunEvents(ms);
  if (s.polar) return { polar: s.polar };
  const off = offMin * 60000;
  const a = s.last(kind, off), b = a && s.next(kind, a.t + off, off);
  if (!a || !b) return { polar: 'day' };
  return { start: a.t + off, end: b.t + off };
}

// ---------- readings ----------

const zoneOff = (ms) => tzOffsetMin(place.zone, new Date(ms));
const wall = (ms) => new Date(ms + zoneOff(ms) * 60000); // read with getUTC*
const hmsOf = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
const meanDayStart = (ms) => Math.floor((ms + place.lon * 240000) / DAY) * DAY - place.lon * 240000;
const hm = (h) => { const m = Math.floor(h * 60 + 1e-9); return `${Math.floor(m / 60)} h ${pad(m % 60)} min`; };
const minutesLong = (ms) => `${Math.floor(ms / 60000)} min ${pad(Math.floor(ms / 1000) % 60)} s`;
const ordinal = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');

function read(ms) {
  const r = {};
  const w = wall(ms);
  r.local24 = hmsOf(w);
  const h12 = w.getUTCHours() % 12 || 12;
  r.local12 = `${h12}:${pad(w.getUTCMinutes())}:${pad(w.getUTCSeconds())} ${w.getUTCHours() < 12 ? 'a.m.' : 'p.m.'}`;
  r.date = `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
  r.localMin = w.getUTCHours() * 60 + w.getUTCMinutes() + w.getUTCSeconds() / 60;
  r.utc = hmsOf(new Date(ms));
  r.utcFrac = mod(ms, DAY) / DAY;
  // French decimal time from local mean midnight.
  const mf = meanSolarMin(ms, place.lon) / 1440;
  const fs = Math.floor(mf * 100000 + 1e-7);
  r.fr = [Math.floor(fs / 10000), Math.floor(fs / 100) % 100, fs % 100];
  r.frFrac = mf;
  // Swatch beats: midnight at UTC+1.
  r.beats = mod(ms + HOUR, DAY) / 86400;
  r.seasonal = seasonalCycle(ms);
  r.ital = fromEvent(ms, 'set', $('ital-half')?.checked ? 30 : 0);
  r.turca = fromEvent(ms, 'set', 0);
  r.bab = fromEvent(ms, 'rise', 0);
  r.lmt = meanSolarMin(ms, place.lon); // Chinese hours: local mean solar time
  r.jd = ms / DAY + 2440587.5;
  r.unix = ms / 1000;
  return r;
}

// ---------- drawing helpers ----------

/** A thin bar showing where in its own day the moment falls. */
function mini(svg, frac, { segs = [], ticks = 0, label = '' } = {}) {
  svg.replaceChildren();
  svgEl('rect', { class: 'track', x: 0, y: 4, width: 200, height: 8, rx: 1 }, svg);
  for (const [a, b, cls] of segs) svgEl('rect', { class: cls, x: (a * 200).toFixed(2), y: 4, width: Math.max(0, (b - a) * 200).toFixed(2), height: 8 }, svg);
  for (let i = 1; i < ticks; i++) svgEl('line', { class: 'tk', x1: (i * 200 / ticks).toFixed(2), x2: (i * 200 / ticks).toFixed(2), y1: 4, y2: 12 }, svg);
  if (frac != null) {
    const x = clamp(frac, 0, 1) * 200;
    svgEl('path', { class: 'mark', d: `M${x.toFixed(2)} 0V16` }, svg);
    svgEl('circle', { class: 'mark-dot', cx: x.toFixed(2), cy: 8, r: 3 }, svg);
  }
  svg.setAttribute('aria-label', label);
}

// ---------- the EMT dial ----------

const dial = $('emt-dial');
const R = 92;
let hand;
function buildDial() {
  dial.replaceChildren();
  svgEl('circle', { class: 'face', cx: 0, cy: 0, r: R }, dial);
  for (let i = 0; i < 100; i++) {
    const a = i * 3.6 * RAD, big = i % 10 === 0;
    const r0 = big ? R - 12 : R - 6;
    svgEl('line', { class: big ? 'tick big' : 'tick', x1: (r0 * Math.sin(a)).toFixed(2), y1: (-r0 * Math.cos(a)).toFixed(2), x2: (R * Math.sin(a)).toFixed(2), y2: (-R * Math.cos(a)).toFixed(2) }, dial);
    if (big) {
      const rn = R - 23;
      const tx = svgEl('text', { class: 'num', x: (rn * Math.sin(a)).toFixed(2), y: (-rn * Math.cos(a)).toFixed(2) }, dial);
      tx.textContent = `.${i / 10}`;
    }
  }
  hand = svgEl('g', { class: 'hand grab', tabindex: 0, role: 'slider', 'aria-label': 'Earth Metric Time hand: drag it, or use the arrow keys, one milliday per step',
    'aria-valuemin': 0, 'aria-valuemax': 999 }, dial);
  svgEl('line', { x1: 0, y1: 10, x2: 0, y2: -(R - 14) }, hand);
  svgEl('circle', { class: 'hit', cx: 0, cy: -(R - 30), r: 18 }, hand);
  svgEl('circle', { class: 'sun', cx: 0, cy: -(R - 30), r: 6 }, hand);
  svgEl('circle', { class: 'focus-ring', cx: 0, cy: -(R - 30), r: 12 }, hand);
  svgEl('circle', { class: 'hub', cx: 0, cy: 0, r: 3.5 }, dial);
  draggable(hand, dial, {
    onDrag: ({ x, y }) => {
      const frac = mod(Math.atan2(x, -y) / RAD / 360, 1);
      set(Math.floor(t / DAY) * DAY + (Math.round(frac * 1000) % 1000) * 86400, hand);
    },
    onKey: (k) => {
      const md = Math.floor(mod(t, DAY) / 86400 + 1e-9);
      const n = k === 'home' ? 0 : k === 'end' ? 999 : mod(md + k, 1000);
      set(Math.floor(t / DAY) * DAY + n * 86400, hand);
    },
  });
}

// ---------- render everything ----------

let source = null;
const val = (id, v) => { const el = $(id); if (el && el !== source && el.value !== String(v)) el.value = v; };
const txt = (id, v) => { const el = $(id); if (el && el.textContent !== v) el.textContent = v; };
function fmtOff(min) {
  if (min === 0) return 'UTC';
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + pad(a % 60) : ''}`;
}

function render() {
  const r = read(t);
  const ns = emt.fromUnixMs(t);
  // place and master
  txt('zone-name', `${place.zone}, ${fmtOff(zoneOff(t))}`);
  val('lat', place.lat); val('lon', place.lon);
  val('date', r.date);
  const scrub = $('scrub');
  if (scrub !== source) scrub.value = Math.floor(r.localMin);
  scrub.setAttribute('aria-valuetext', `${r.local24.slice(0, 5)} in ${place.name}`);
  txt('scrub-out', r.local24.slice(0, 5));
  // modern
  val('local24', r.local24); txt('local12', r.local12); val('utc', r.utc);
  txt('local-name', place.name);
  mini($('mini-modern'), r.localMin / 1440, { ticks: 24, label: `${r.local24} of a 24-hour day` });
  // EMT
  const md = Math.floor(r.utcFrac * 1000 + 1e-9);
  hand.setAttribute('transform', `rotate(${(r.utcFrac * 360).toFixed(3)})`);
  hand.setAttribute('aria-valuenow', md);
  hand.setAttribute('aria-valuetext', emt.spokenAt(ns));
  val('emt-in', emt.formatTime(ns, 3));
  if (source !== $('emt-in')) { $('emt-in').removeAttribute('aria-invalid'); txt('emt-err', ''); }
  txt('emt-time', emt.formatClock(ns, 5));
  setStamp($('emt-stamp'), ns, 5);
  // French
  val('fr-h', r.fr[0]); val('fr-m', pad(r.fr[1])); val('fr-s', pad(r.fr[2]));
  txt('fr-read', `${r.fr[0]} h ${pad(r.fr[1])} min ${pad(r.fr[2])} s`);
  txt('fr-place', place.name);
  mini($('mini-fr'), r.frFrac, { ticks: 10, label: `${r.fr[0]} decimal hours into the day` });
  // Swatch
  const b = Math.floor(r.beats + 1e-9);
  txt('beat-read', `@${pad(b, 3)}`);
  txt('beat-centi', `.${pad(Math.floor((r.beats - b) * 100 + 1e-7), 2)}`);
  val('beat-in', `@${pad(b, 3)}`);
  mini($('mini-beat'), r.beats / 1000, { ticks: 10, label: `beat ${b} of 1000` });
  // Seasonal
  const c = r.seasonal;
  const seasSl = $('seas-slider');
  if (c.polar) {
    txt('seas-read', c.polar === 'day' ? 'Midnight sun' : 'Polar night');
    txt('seas-sub', c.polar === 'day' ? 'no sunset, so no seasonal hours' : 'no sunrise, so no seasonal hours');
    txt('seas-len', 'Daylight and darkness cannot each be cut in twelve here today.');
    seasSl.disabled = true;
    mini($('mini-seas'), null, { label: 'not defined today' });
  } else {
    seasSl.disabled = false;
    const day = t < c.S0;
    const v = day ? 12 * (t - c.R0) / (c.S0 - c.R0) : 12 + 12 * (t - c.S0) / (c.R1 - c.S0);
    const n = Math.floor(v % 12) + 1;
    txt('seas-read', `${ordinal(n)} hour of the ${day ? 'day' : 'night'}`);
    txt('seas-sub', `${Math.floor((v % 1) * 100)}% of the way through it`);
    txt('seas-len', `Here, today: a day hour lasts ${minutesLong((c.S0 - c.R0) / 12)}, a night hour ${minutesLong((c.R1 - c.S0) / 12)}.`);
    if (seasSl !== source) seasSl.value = v.toFixed(2);
    seasSl.setAttribute('aria-valuetext', `${ordinal(n)} hour of the ${day ? 'day' : 'night'}`);
    const ds = (c.S0 - c.R0) / (c.R1 - c.R0);
    const segs = [];
    for (let i = 0; i < 12; i++) segs.push([ds * i / 12, ds * (i + 0.92) / 12, 'day']);
    for (let i = 0; i < 12; i++) segs.push([ds + (1 - ds) * i / 12, ds + (1 - ds) * (i + 0.92) / 12, 'night']);
    mini($('mini-seas'), (t - c.R0) / (c.R1 - c.R0), { segs, label: `${ordinal(n)} of twelve ${day ? 'day' : 'night'} hours` });
  }
  // Italian / Babylonian
  for (const [key, slider, readId, subId, miniId, word] of [['ital', 'ital-slider', 'ital-read', 'ital-sub', 'mini-ital', 'sunset'], ['bab', 'bab-slider', 'bab-read', 'bab-sub', 'mini-bab', 'sunrise']]) {
    const e = r[key], sl = $(slider);
    if (e.polar) {
      txt(readId, `No ${word} today`); txt(subId, 'the count has nothing to start from'); sl.disabled = true;
      mini($(miniId), null, { label: 'not defined today' });
      continue;
    }
    sl.disabled = false;
    const h = (t - e.start) / HOUR;
    txt(readId, `${Math.floor(h)}:${pad(Math.floor((h % 1) * 60 + 1e-9))}`);
    txt(subId, `hours and minutes since ${word}${key === 'ital' && $('ital-half').checked ? ' plus half an hour' : ''}: the ${ordinal(Math.min(24, Math.floor(h) + 1))} hour`);
    if (sl !== source) sl.value = clamp(h, 0, 24).toFixed(3);
    sl.setAttribute('aria-valuetext', `${hm(h)} since ${word}`);
    mini($(miniId), (t - e.start) / (e.end - e.start), { ticks: 24, label: `${hm(h)} since ${word}` });
  }
  if (r.turca.polar) txt('turca-read', '—');
  else { const h = (t - r.turca.start) / HOUR; txt('turca-read', `${Math.floor(h) % 12 || 12}:${pad(Math.floor((h % 1) * 60 + 1e-9))}`); }
  // Chinese
  const song = $('song').checked;
  const shiIdx = Math.floor(mod(r.lmt + (song ? 0 : 60), 1440) / 120);
  const shiStart = mod(shiIdx * 120 - (song ? 0 : 60), 1440);
  const intoShi = mod(r.lmt - shiStart, 1440);
  const [hanzi, py] = BRANCHES[shiIdx];
  $('shi-read').innerHTML = `<span lang="zh">${hanzi}</span> ${py}`;
  txt('shi-sub', `the ${ordinal(shiIdx + 1)} double-hour, ${Math.floor(intoShi)} of its 120 minutes gone`);
  document.querySelectorAll('#shi-buttons button').forEach((bt, i) => bt.setAttribute('aria-pressed', String(i === shiIdx)));
  const ke100 = r.lmt / 14.4, ke96 = r.lmt / 15;
  txt('ke100', `${ke100.toFixed(2)} of 100`);
  txt('ke96', `${ke96.toFixed(2)} of 96`);
  txt('ke-in-shi', `${(intoShi / 14.4).toFixed(2)} of 8⅓`);
  val('ke-in', Math.floor(ke100));
  const shiSegs = []; for (let i = 0; i < 12; i++) shiSegs.push([i / 12, (i + 0.94) / 12, i === shiIdx ? 'now' : 'shi']);
  mini($('mini-shi'), mod(r.lmt + (song ? 0 : 60), 1440) / 1440, { segs: shiSegs, label: `double-hour ${shiIdx + 1} of 12` });
  mini($('mini-ke'), r.lmt / 1440, { ticks: 100, label: `ke ${Math.floor(ke100)} of 100` });
  // JD, MJD, Unix
  val('jd-in', r.jd.toFixed(5));
  val('mjd-in', (r.jd - 2400000.5).toFixed(5));
  val('unix-in', String(Math.floor(r.unix)));
  txt('mjd-emt', emt.formatMjd(ns, 5));
  mini($('mini-jd'), mod(r.jd, 1), { ticks: 2, label: 'how far through the Julian day, which begins at noon' });
}

function set(ms, from = null) {
  if (!Number.isFinite(ms)) return;
  t = Math.round(ms);
  source = from;
  try { render(); } finally { source = null; }
}

// ---------- inputs ----------

const parseHms = (s) => {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(s.trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2], se = +(m[3] || 0);
  return h < 24 && mi < 60 && se < 60 ? (h * 3600 + mi * 60 + se) * 1000 : null;
};
function invalid(input, errId, msg) { input.setAttribute('aria-invalid', 'true'); if (errId) txt(errId, msg); }
function valid(input, errId) { input.removeAttribute('aria-invalid'); if (errId) txt(errId, ''); }

function wire() {
  $('place').addEventListener('change', (e) => {
    const k = e.target.value;
    place = k === 'mine' ? { name: 'your zone', lat: place.lat, lon: place.lon, zone: localZone() } : { ...PLACES[k] };
    set(t);
    announce(`Place: ${place.name}`);
  });
  for (const id of ['lat', 'lon']) $(id).addEventListener('input', (e) => {
    const v = Number(e.target.value), lim = id === 'lat' ? 89.9 : 180;
    if (e.target.value === '' || !Number.isFinite(v) || Math.abs(v) > lim) return invalid(e.target, 'place-err', 'Latitude runs from −89.9 to 89.9, longitude from −180 to 180.');
    valid(e.target, 'place-err');
    place = { ...place, [id]: v, name: place.name.endsWith('(moved)') ? place.name : `${place.name} (moved)` };
    set(t, e.target);
  });
  $('scrub').addEventListener('input', (e) => {
    const r = read(t);
    set(t + (Number(e.target.value) - r.localMin) * 60000, e.target);
  });
  $('date').addEventListener('change', (e) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value);
    if (!m) return;
    const r = read(t);
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3]) + r.localMin * 60000;
    set(guess - zoneOff(guess) * 60000, e.target);
  });
  $('now').addEventListener('click', () => { stop(); set(Date.now()); });
  $('play').addEventListener('click', () => (playing ? stop() : play()));
  $('local24').addEventListener('input', (e) => {
    const s = parseHms(e.target.value); if (s == null) return;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(read(t).date);
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3]) + s;
    set(guess - zoneOff(guess - zoneOff(guess) * 60000) * 60000, e.target);
  });
  $('utc').addEventListener('input', (e) => {
    const s = parseHms(e.target.value); if (s == null) return;
    set(Math.floor(t / DAY) * DAY + s, e.target);
  });
  $('emt-in').addEventListener('input', (e) => {
    const s = e.target.value.trim();
    try {
      const ns = /@|^mjd|^MJD|emt\d/.test(s) ? emt.parse(s) : BigInt(Math.floor(t / DAY)) * emt.NS_PER_DAY + emt.parseTime(s);
      valid(e.target, 'emt-err');
      set(Number(ns / 1_000_000n), e.target);
    } catch {
      invalid(e.target, 'emt-err', 'Write a time such as 534emt, or a whole stamp such as 2026@346.534.');
    }
  });
  for (const id of ['fr-h', 'fr-m', 'fr-s']) $(id).addEventListener('input', (e) => {
    const h = Number($('fr-h').value), m = Number($('fr-m').value), s = Number($('fr-s').value);
    const good = [h, m, s].every(Number.isInteger) && h >= 0 && h <= 9 && m >= 0 && m <= 99 && s >= 0 && s <= 99;
    if (!good) return invalid(e.target, 'fr-err', 'Ten hours (0–9), a hundred minutes (0–99), a hundred seconds (0–99).');
    valid(e.target, 'fr-err');
    set(meanDayStart(t) + (h * 10000 + m * 100 + s) * 864, e.target);
  });
  $('beat-in').addEventListener('input', (e) => {
    const m = /^@?\s*(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(e.target.value.trim());
    if (!m || +m[1] > 999) return invalid(e.target, 'beat-err', 'Write a beat from @000 to @999.');
    valid(e.target, 'beat-err');
    const beats = +m[1] + (m[2] ? +m[2].padEnd(2, '0') / 100 : 0);
    set(Math.floor((t + HOUR) / DAY) * DAY - HOUR + Math.round(beats * 86400), e.target);
  });
  $('seas-slider').addEventListener('input', (e) => {
    const c = seasonalCycle(t); if (c.polar) return;
    const v = Number(e.target.value);
    set(v < 12 ? c.R0 + v / 12 * (c.S0 - c.R0) : c.S0 + (v - 12) / 12 * (c.R1 - c.S0), e.target);
  });
  $('ital-slider').addEventListener('input', (e) => {
    const r = fromEvent(t, 'set', $('ital-half').checked ? 30 : 0); if (r.polar) return;
    set(Math.min(r.end - 1000, r.start + Number(e.target.value) * HOUR), e.target);
  });
  $('ital-half').addEventListener('change', () => set(t));
  $('bab-slider').addEventListener('input', (e) => {
    const r = fromEvent(t, 'rise', 0); if (r.polar) return;
    set(Math.min(r.end - 1000, r.start + Number(e.target.value) * HOUR), e.target);
  });
  const box = $('shi-buttons');
  box.replaceChildren();
  BRANCHES.forEach(([hz, py], i) => {
    const bt = document.createElement('button');
    bt.type = 'button'; bt.className = 'btn small shi';
    bt.innerHTML = `<span lang="zh">${hz}</span> ${py}`;
    bt.setAttribute('aria-label', `Go to the start of the ${ordinal(i + 1)} double-hour, ${py}`);
    bt.addEventListener('click', () => {
      const song = $('song').checked;
      // the start of that double-hour in the current local mean day; the traditional zǐ begins
      // at 23:00 the evening before
      let ms = meanDayStart(t) + i * 120 * 60000;
      if (!song) ms -= HOUR;
      set(ms, bt);
    });
    box.appendChild(bt);
  });
  $('song').addEventListener('change', () => set(t));
  $('ke-in').addEventListener('input', (e) => {
    const k = Number(e.target.value);
    if (e.target.value === '' || !Number.isFinite(k) || k < 0 || k >= 100) return invalid(e.target, 'ke-err', 'A ke from 0 to 99.');
    valid(e.target, 'ke-err');
    set(meanDayStart(t) + k * 864000, e.target);
  });
  const num = (id, toMs) => $(id).addEventListener('input', (e) => {
    const v = Number(e.target.value.trim());
    if (e.target.value.trim() === '' || !Number.isFinite(v)) return invalid(e.target, 'jd-err', 'A number, please.');
    const ms = toMs(v);
    if (Math.abs(ms) > 8.64e15) return invalid(e.target, 'jd-err', 'That is beyond the range of this page’s clocks.');
    valid(e.target, 'jd-err');
    set(ms, e.target);
  });
  num('jd-in', (v) => (v - 2440587.5) * DAY);
  num('mjd-in', (v) => (v - 40587) * DAY);
  num('unix-in', (v) => v * 1000);
}

// ---------- play ----------

let playing = false, raf = 0, lastFrame = 0;
const SPEED = 1200; // twenty minutes of the day per second
function frame(now) {
  if (!playing) return;
  if (lastFrame) set(t + (now - lastFrame) * SPEED);
  lastFrame = now;
  raf = requestAnimationFrame(frame);
}
function play() {
  playing = true; lastFrame = 0;
  $('play').setAttribute('aria-pressed', 'true'); $('play').textContent = 'Pause';
  raf = requestAnimationFrame(frame);
}
function stop() {
  playing = false; cancelAnimationFrame(raf);
  $('play').setAttribute('aria-pressed', 'false'); $('play').textContent = 'Run fast';
}

buildDial();
wire();
document.documentElement.classList.add('clocks-live');
stop();
set(t);
// Play never starts by itself, so prefers-reduced-motion needs nothing more here.
