// Chase the date: the Earth from above the North Pole, the Sun going round, the midnight
// meridian and the date line, and a plane whose local date jumps when it crosses the line.
// EMT values come from ../emt.js only; the Sun's declination from ./sun.js.
import { emt, tzOffsetMin } from '../common.js';
import { LAND, EARTH_R, EARTH_LAT_MIN } from '../earth.js';
import { solar } from './sun.js';
import { svgEl, draggable, mod, clamp, pad, f2, RAD, announce, prefersReducedMotion } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const R = 100;                 // Earth disc radius (the land path's own units)
const R_SUN = 113;             // the Sun's ring
const svg = $('dl-map');
if (svg) init();

function init() {
  // ---------- places (real zones from the IANA database, via the browser) ----------
  const PLACES = [
    { id: 'london', name: 'London', lat: 51.5, lon: -0.13, zone: 'Europe/London' },
    { id: 'chicago', name: 'Chicago', lat: 41.88, lon: -87.63, zone: 'America/Chicago' },
    { id: 'tokyo', name: 'Tokyo', lat: 35.68, lon: 139.69, zone: 'Asia/Tokyo' },
    { id: 'delhi', name: 'Delhi', lat: 28.61, lon: 77.21, zone: 'Asia/Kolkata' },
    { id: 'manila', name: 'Manila', lat: 14.6, lon: 120.98, zone: 'Asia/Manila' },
    { id: 'auckland', name: 'Auckland', lat: -36.85, lon: 174.76, zone: 'Pacific/Auckland' },
    { id: 'suva', name: 'Suva, Fiji', lat: -18.14, lon: 178.44, zone: 'Pacific/Fiji' },
    { id: 'tonga', name: 'Nukuʻalofa, Tonga', lat: -21.14, lon: -175.2, zone: 'Pacific/Tongatapu' },
    { id: 'apia', name: 'Apia, Samoa', lat: -13.83, lon: -171.76, zone: 'Pacific/Apia' },
    { id: 'pago', name: 'Pago Pago, American Samoa', lat: -14.28, lon: -170.7, zone: 'Pacific/Pago_Pago' },
    { id: 'kiritimati', name: 'Kiritimati, Kiribati', lat: 1.87, lon: -157.4, zone: 'Pacific/Kiritimati' },
    { id: 'baker', name: 'Baker Island (uninhabited)', lat: 0.19, lon: -176.48, zone: 'Etc/GMT+12' },
    { id: 'honolulu', name: 'Honolulu', lat: 21.31, lon: -157.86, zone: 'Pacific/Honolulu' },
    { id: 'sitka', name: 'Sitka, Alaska', lat: 57.05, lon: -135.33, zone: 'America/Sitka' },
    { id: 'bigdiomede', name: 'Big Diomede (Russia)', lat: 65.78, lon: -169.05, zone: 'Asia/Anadyr' },
    { id: 'littlediomede', name: 'Little Diomede (USA)', lat: 65.75, lon: -168.93, zone: 'America/Nome' },
  ];
  const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));

  // ---------- state ----------
  const now = Date.now();
  const state = {
    dayMs: Math.floor(now / DAY) * DAY,       // the UTC date shown, at 00:00 UTC
    minute: Math.floor((now % DAY) / 60000),  // minutes after 00:00 UTC
    lat: byId.london.lat, lon: byId.london.lon, start: 'london',
    ledger: { fwd: 0, back: 0, lines: 0, travelled: 0 },
  };
  const t = () => state.dayMs + state.minute * 60000;

  // ---------- formatting ----------
  const fmtCache = new Map();
  const fmt = (zone, opts) => {
    const k = zone + JSON.stringify(opts);
    if (!fmtCache.has(k)) fmtCache.set(k, new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...opts }));
    return fmtCache.get(k);
  };
  const dateKey = (zone, ms) => {
    const o = {};
    for (const p of fmt(zone, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ms)) o[p.type] = p.value;
    return `${o.year.padStart(6, '0')}-${o.month}-${o.day}`;
  };
  const longDate = (zone, ms) => fmt(zone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ms).replace(',', '');
  const shortDate = (zone, ms) => fmt(zone, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(ms).replace(',', '');
  const clock = (zone, ms) => fmt(zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
  const nautZone = (z) => (z === 0 ? 'UTC' : `Etc/GMT${z < 0 ? '+' : '-'}${Math.abs(z)}`);
  const fmtOff = (min) => {
    if (min === 0) return 'UTC';
    const a = Math.abs(min);
    return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + pad(a % 60) : ''}`;
  };
  const wrapLon = (lon) => { const l = mod(lon + 180, 360) - 180; return l === -180 ? 180 : l; };
  const lonText = (lon) => {
    const l = wrapLon(lon);
    if (Math.abs(Math.abs(l) - 180) < 0.05) return '180°';
    const a = Math.round(Math.abs(l) * 10) / 10;
    return a === 0 ? '0°' : `${a}° ${l < 0 ? 'W' : 'E'}`;
  };

  // ---------- the model ----------
  // Nautical zones: zone z covers longitudes 15z ± 7.5°; zones ±12 are half-width and meet at 180°.
  const ZONES = [];
  for (let z = -12; z <= 12; z++) ZONES.push({ z, from: Math.max(-180, 15 * z - 7.5), to: Math.min(180, 15 * z + 7.5) });
  const zoneOfLon = (lon) => clamp(Math.round(wrapLon(lon) / 15), -12, 12);

  /** Shares of the Earth's longitude on each date, by nautical zone, newest first. */
  function shares(ms) {
    const m = new Map();
    for (const zn of ZONES) {
      const key = dateKey(nautZone(zn.z), ms);
      const e = m.get(key) || { key, label: longDate(nautZone(zn.z), ms), deg: 0 };
      e.deg += zn.to - zn.from;
      m.set(key, e);
    }
    return [...m.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  }

  // Every zone the browser knows, plus UTC−12, which no inhabited place keeps.
  let ALL = [];
  try { ALL = Intl.supportedValuesOf('timeZone'); } catch { ALL = PLACES.map((p) => p.zone); }
  ALL = [...new Set([...ALL, 'Etc/GMT+12', 'Pacific/Kiritimati'])];
  /** The calendar dates on the world's clocks at an instant, newest first. */
  function realDates(ms) {
    const m = new Map();
    for (const z of ALL) {
      let key;
      try { key = dateKey(z, ms); } catch { continue; }
      const e = m.get(key) || { key, label: longDate(z, ms), zones: [] };
      e.zones.push(z);
      m.set(key, e);
    }
    return [...m.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  }

  /** The zone the plane keeps: a real place's zone when it is at one, else the nautical zone. */
  function planeZone() {
    let best = null, bestD = Infinity;
    for (const p of PLACES) {
      const dLon = Math.abs(mod(p.lon - state.lon + 180, 360) - 180);
      const dLat = Math.abs(p.lat - state.lat);
      if (dLon <= 2 && dLat <= 8) {
        const d = dLon + dLat / 4;
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    if (best) return { zone: best.zone, how: `the zone of ${best.name}`, place: best };
    const z = zoneOfLon(state.lon);
    return { zone: nautZone(z), how: `the nautical zone for ${lonText(state.lon)}`, place: null };
  }
  const offsetOf = (zone, ms) => tzOffsetMin(zone, new Date(ms));

  // ---------- drawing ----------
  // Angles are degrees clockwise from the top; longitude 180° is at the top, Greenwich at the bottom.
  const angOfLon = (lon) => 180 - lon;
  const P = (r, deg) => [r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
  const rOfLat = (lat) => (90 - Math.max(lat, EARTH_LAT_MIN)) / (90 - EARTH_LAT_MIN) * R;
  const proj = (lat, lon) => P(rOfLat(lat), angOfLon(lon));
  const K = R / EARTH_R;

  svg.setAttribute('viewBox', '-126 -126 252 252');
  svg.replaceChildren();
  const defs = svgEl('defs', {}, svg);
  const clip = svgEl('clipPath', { id: 'dl-clip' }, defs);
  svgEl('circle', { r: R }, clip);
  const hatch = svgEl('pattern', { id: 'dl-hatch', width: 3.2, height: 3.2, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 3.2, class: 'dl-hatch-line' }, hatch);

  const earth = svgEl('g', { 'clip-path': 'url(#dl-clip)' }, svg);
  svgEl('circle', { class: 'dl-sea', r: R }, earth);
  const zonesG = svgEl('g', { 'aria-hidden': 'true' }, earth);
  svgEl('path', { class: 'dl-land', d: LAND, transform: `scale(${K})` }, earth);
  const night = svgEl('path', { class: 'dl-night', 'fill-rule': 'evenodd' }, earth);
  const grat = svgEl('g', { class: 'dl-grat', 'aria-hidden': 'true' }, earth);
  for (let lon = -165; lon <= 180; lon += 15) {
    const [x, y] = P(R, angOfLon(lon));
    svgEl('line', { x1: 0, y1: 0, x2: f2(x), y2: f2(y) }, grat);
  }
  for (const lat of [0, 30, 60]) svgEl('circle', { r: f2(rOfLat(lat)) }, grat);

  // The International Date Line, simplified. It has no legal definition; its bends follow the
  // choices of the countries beside it (Kiribati's 1994 bulge east to 150°W among them).
  const IDL = [[90, 180], [75, 180], [68.3, -169], [65.6, -169], [64, -169], [53, 170], [47.5, 180], [5, 180], [5, -150], [-10.5, -150],
    [-10.5, -169.5], [-14, -171.2], [-21, -172.6], [-45, -177], [-51, 180], [-60, 180]];
  svgEl('path', { class: 'dl-idl', d: 'M' + IDL.map(([la, lo]) => proj(la, lo).map(f2).join(' ')).join('L') }, earth);
  const midnight = svgEl('line', { class: 'dl-midnight', x1: 0, y1: 0 }, earth);
  svgEl('circle', { class: 'dl-rim', r: R }, svg);

  const routeLine = svgEl('circle', { class: 'dl-route' }, svg);
  const placesG = svgEl('g', { class: 'dl-places', 'aria-hidden': 'true' }, svg);
  for (const p of PLACES) {
    const [x, y] = proj(p.lat, p.lon);
    svgEl('circle', { cx: f2(x), cy: f2(y), r: 1.4 }, placesG);
  }
  const lab = (text, deg, cls) => { const [x, y] = P(R + 5.5, deg); const e = svgEl('text', { x: f2(x), y: f2(y), class: cls, 'aria-hidden': 'true' }, svg); e.textContent = text; return e; };
  lab('180°', 0, 'dl-rimtext');
  lab('0°', 180, 'dl-rimtext');
  lab('90° E', 90, 'dl-rimtext');
  lab('90° W', 270, 'dl-rimtext');
  const midLabel = svgEl('text', { class: 'dl-midtext', 'aria-hidden': 'true' }, svg);
  midLabel.textContent = 'midnight';

  // The Sun, draggable round its ring.
  const sunG = svgEl('g', { class: 'dl-sun grab', tabindex: 0, role: 'slider', 'aria-label': 'The Sun: drag it round the Earth to change the time',
    'aria-valuemin': 0, 'aria-valuemax': 1439 }, svg);
  svgEl('line', { class: 'dl-noon', x1: 0, y1: -R + 1, x2: 0, y2: -R_SUN + 6 }, sunG);
  svgEl('circle', { class: 'focus-ring', cy: -R_SUN, r: 9 }, sunG);
  svgEl('circle', { class: 'dl-sun-disc', cy: -R_SUN, r: 5.5 }, sunG);
  svgEl('circle', { class: 'dl-hit', cy: -R_SUN, r: 12 }, sunG);

  // The plane.
  const planeG = svgEl('g', { class: 'dl-plane grab', tabindex: 0, role: 'slider', 'aria-label': 'The plane: drag it, or use the arrow keys, to fly east or west',
    'aria-valuemin': -180, 'aria-valuemax': 180 }, svg);
  const planeInner = svgEl('g', {}, planeG);
  svgEl('circle', { class: 'focus-ring', r: 8 }, planeInner);
  svgEl('path', { class: 'dl-plane-body', d: 'M0 -6L1.2 -1.8L6 0.8L6 2L1.2 0.8L0.9 4.2L2.4 5.4L2.4 6.1L0 5.4L-2.4 6.1L-2.4 5.4L-0.9 4.2L-1.2 0.8L-6 2L-6 0.8L-1.2 -1.8Z' }, planeInner);
  svgEl('circle', { class: 'dl-hit', r: 10 }, planeInner);

  // Night, as in the site's dial: the terminator for a Sun at dial angle `sunDeg`.
  function nightPath(sunDeg, decl) {
    if (Math.abs(decl) < 0.2) decl = decl < 0 ? -0.2 : 0.2;
    const tt = Math.tan(decl * RAD);
    let d = '';
    for (let a = 0; a < 360; a += 3) {
      const lat = Math.atan(-Math.cos(a * RAD) / tt) / RAD;
      const [x, y] = P(rOfLat(lat), sunDeg + a);
      d += `${a ? 'L' : 'M'}${f2(x)} ${f2(y)}`;
    }
    d += 'Z';
    return decl < 0 ? d : `M-400-400H400V400H-400Z${d}`;
  }
  // The wedge of the disc between two longitudes (fromLon < toLon).
  function sector(fromLon, toLon) {
    const a0 = angOfLon(toLon), a1 = angOfLon(fromLon), rr = R + 2;
    const [x0, y0] = P(rr, a0), [x1, y1] = P(rr, a1);
    return `M0 0L${f2(x0)} ${f2(y0)}A${rr} ${rr} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}Z`;
  }

  // ---------- controls ----------
  const dateIn = $('dl-date'), timeIn = $('dl-time'), lonIn = $('dl-lon'), startSel = $('dl-start');
  for (const p of PLACES) {
    const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; startSel.append(o);
  }
  startSel.value = state.start;

  function setLon(lon, travel = true) {
    const ms = t();
    const prevOff = offsetOf(planeZone().zone, ms);
    const a = wrapLon(state.lon), b = wrapLon(lon);
    if (travel) {
      const d = mod(b - a + 180, 360) - 180;
      if (Math.abs(b - a) > 180) state.ledger.lines += 1;
      state.ledger.travelled += d;
    }
    state.lon = b;
    const newOff = offsetOf(planeZone().zone, ms);
    if (travel && newOff !== prevOff) {
      // Across the date line the clock jumps by about a day; count that apart from the zones.
      const jump = newOff - prevOff;
      if (Math.abs(jump) >= 12 * 60) state.ledger.lineJump += jump;
      else if (jump > 0) state.ledger.fwd += jump; else state.ledger.back -= jump;
    }
    render(true);
  }
  function setMinute(m) { state.minute = mod(Math.round(m), 1440); render(); }

  dateIn.addEventListener('change', () => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIn.value);
    if (!m) return;
    const d = new Date(Date.UTC(2000, Number(m[2]) - 1, Number(m[3])));
    d.setUTCFullYear(Number(m[1]));
    if (Number.isFinite(d.getTime())) { state.dayMs = d.getTime(); render(); }
  });
  timeIn.addEventListener('input', () => setMinute(Number(timeIn.value)));
  lonIn.addEventListener('input', () => { stopFlying(); setLon(Number(lonIn.value)); });
  startSel.addEventListener('change', () => {
    stopFlying();
    const p = byId[startSel.value];
    state.start = p.id; state.lat = p.lat; state.lon = p.lon;
    compare = null; $('dl-story').hidden = true;
    resetLedger();
    render();
  });
  $('dl-now').addEventListener('click', () => {
    const n = Date.now();
    state.dayMs = Math.floor(n / DAY) * DAY; state.minute = Math.floor((n % DAY) / 60000);
    render();
  });
  $('dl-reset').addEventListener('click', () => { resetLedger(); render(); });
  function resetLedger() { state.ledger = { fwd: 0, back: 0, lines: 0, travelled: 0, lineJump: 0 }; }
  resetLedger();

  draggable(sunG, svg, {
    onDrag: ({ x, y }) => setMinute(mod(Math.atan2(x, -y) / RAD, 360) / 360 * 1440),
    onKey: (k) => setMinute(k === 'home' ? 0 : k === 'end' ? 1439 : state.minute + k * 15),
  });
  draggable(planeG, svg, {
    onDrag: ({ x, y }) => { stopFlying(); setLon(180 - mod(Math.atan2(x, -y) / RAD, 360)); },
    onKey: (k) => { stopFlying(); setLon(k === 'home' ? 179 : k === 'end' ? -179 : state.lon + k); },
  });

  // ---------- flying ----------
  let flying = null;
  function stopFlying() {
    if (!flying) return;
    cancelAnimationFrame(flying.raf); clearTimeout(flying.timer);
    flying = null;
    for (const b of document.querySelectorAll('[data-fly]')) b.setAttribute('aria-pressed', 'false');
  }
  function fly(dir) {
    if (flying && flying.dir === dir) { stopFlying(); return; }
    stopFlying();
    const total = 360;
    flying = { dir, done: 0 };
    document.querySelector(`[data-fly="${dir}"]`).setAttribute('aria-pressed', 'true');
    if (prefersReducedMotion()) {
      // One time zone at a time, without gliding.
      const step = () => {
        if (!flying) return;
        const s = Math.min(15, total - flying.done);
        flying.done += s; setLon(state.lon + dir * s);
        if (flying.done >= total) { stopFlying(); return; }
        flying.timer = setTimeout(step, 700);
      };
      step();
      return;
    }
    let last = performance.now();
    const tick = (nowT) => {
      if (!flying) return;
      const s = Math.min(total - flying.done, Math.max(0, (nowT - last) / 1000 * 30)); // 30° a second
      last = nowT;
      flying.done += s; setLon(state.lon + dir * s);
      if (flying.done >= total - 1e-9) { stopFlying(); return; }
      flying.raf = requestAnimationFrame(tick);
    };
    flying.raf = requestAnimationFrame(tick);
  }
  for (const b of document.querySelectorAll('[data-fly]')) b.addEventListener('click', () => fly(Number(b.dataset.fly)));

  // ---------- stories ----------
  const STORIES = {
    samoa: { start: 'apia', utc: '2011-12-30T09:00', compare: ['apia', 'pago', 'auckland'],
      text: 'Apia, Samoa, late on Thursday 29 December 2011. Drag the Sun forward (or press the right arrow on it): Samoa’s clocks go from Thursday straight to Saturday 31 December. American Samoa, just to the east, stayed on the old side of the line.' },
    kiribati: { start: 'kiritimati', utc: '1994-12-30T12:00', compare: ['kiritimati', 'auckland'],
      text: 'Kiritimati on 30 December 1994, still on UTC−10 — almost a day behind the west of its own country. Change the date to 1 January 1995: it is now on UTC+14, a zone that had not existed before.' },
    philippines: { start: 'manila', utc: '1844-12-30T12:00', compare: ['manila', 'tokyo'],
      text: 'Manila on 30 December 1844 (UTC). For three centuries the islands had kept Mexico’s date. Change the date to 1 January 1845: Tuesday 31 December 1844 never happened there.' },
    alaska: { start: 'sitka', utc: '1867-10-18T12:00', compare: ['sitka', 'london'],
      text: 'Sitka in October 1867, at the sale of Alaska to the United States. Before it Alaska kept Russia’s date; change the date to 20 October 1867 and it keeps America’s, so the same Friday came round twice.' },
    diomede: { start: 'bigdiomede', utc: null, compare: ['bigdiomede', 'littlediomede'],
      text: 'The Diomede Islands, 3.8 km apart in the Bering Strait, with the date line between them. Compare the two clocks: Big Diomede is 21 hours ahead of Little Diomede while Alaska is on standard time.' },
    fogg: { start: 'london', utc: null, compare: null, fly: 1,
      text: 'Flying east from London once round the world, as Phileas Fogg did. Watch the ledger: each time zone puts the clock forward an hour, 24 hours in all — the extra day Fogg did not know he had gained. Crossing the date line takes it back.' },
  };
  let compare = null;
  for (const b of document.querySelectorAll('[data-story]')) {
    b.addEventListener('click', () => {
      const s = STORIES[b.dataset.story];
      stopFlying();
      const p = byId[s.start];
      state.start = p.id; state.lat = p.lat; state.lon = p.lon;
      if ([...startSel.options].some((o) => o.value === p.id)) startSel.value = p.id;
      resetLedger();
      if (s.utc) {
        const ms = Date.parse(s.utc + ':00Z');
        state.dayMs = Math.floor(ms / DAY) * DAY; state.minute = Math.floor(mod(ms, DAY) / 60000);
      }
      compare = s.compare;
      $('dl-story').textContent = s.text;
      $('dl-story').hidden = false;
      render();
      if (s.fly) fly(1);
      announce(s.text);
    });
  }

  // ---------- render ----------
  let lastPlaneDate = null;
  const hrs = (min) => `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  function render(moved = false) {
    const ms = t();
    const sunDeg = state.minute / 1440 * 360;
    const utcText = `${pad(Math.floor(state.minute / 60))}:${pad(state.minute % 60)}`;
    // Inputs
    const d = new Date(state.dayMs);
    const iso = `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    if (dateIn.value !== iso) dateIn.value = iso;
    if (Number(timeIn.value) !== state.minute) timeIn.value = state.minute;
    $('dl-time-out').textContent = `${utcText} UTC`;
    timeIn.setAttribute('aria-valuetext', `${utcText} UTC`);
    if (Math.round(Number(lonIn.value)) !== Math.round(state.lon)) lonIn.value = Math.round(state.lon);
    $('dl-lon-out').textContent = lonText(state.lon);
    lonIn.setAttribute('aria-valuetext', lonText(state.lon));

    // Sun, night, midnight meridian
    sunG.setAttribute('transform', `rotate(${f2(sunDeg)})`);
    sunG.setAttribute('aria-valuenow', state.minute);
    sunG.setAttribute('aria-valuetext', `${utcText} UTC; midday over ${lonText(180 - sunDeg)}`);
    night.setAttribute('d', nightPath(sunDeg, solar(ms).decl));
    const [mx, my] = P(R, sunDeg + 180);
    midnight.setAttribute('x2', f2(mx)); midnight.setAttribute('y2', f2(my));
    const [tx, ty] = P(R * 0.84, sunDeg + 180);
    midLabel.setAttribute('x', f2(tx)); midLabel.setAttribute('y', f2(ty));

    // Nautical-zone dates
    const sh = shares(ms);
    const keys = sh.map((s) => s.key);
    const classOf = (key) => (keys.length > 1 && key === keys[0] ? 'later' : 'earlier');
    zonesG.replaceChildren();
    for (const zn of ZONES) svgEl('path', { class: `dl-zone ${classOf(dateKey(nautZone(zn.z), ms))}`, d: sector(zn.from, zn.to) }, zonesG);
    const bar = $('dl-bar'), legend = $('dl-legend');
    bar.replaceChildren(); legend.replaceChildren();
    for (const s of [...sh].reverse()) {
      const pct = s.deg / 360 * 100;
      const seg = document.createElement('span');
      seg.className = `seg ${classOf(s.key)}`;
      seg.style.width = `${pct}%`;
      bar.append(seg);
    }
    for (const s of sh) {
      const pct = s.deg / 360 * 100;
      const li = document.createElement('li');
      li.className = classOf(s.key);
      li.dataset.share = pct.toFixed(1);
      li.innerHTML = '<span class="sw" aria-hidden="true"></span><span class="d"></span><span class="p"></span>';
      li.querySelector('.d').textContent = s.label;
      li.querySelector('.p').textContent = `${pct.toFixed(1)}%`;
      legend.append(li);
    }
    bar.setAttribute('aria-label', sh.map((s) => `${s.label}: ${(s.deg / 3.6).toFixed(1)}% of the Earth`).join('; '));

    // Real clocks
    const real = realDates(ms);
    $('dl-count').textContent = String(real.length);
    $('dl-count-words').textContent = real.length === 1 ? 'date' : 'dates';
    const rl = $('dl-real');
    rl.replaceChildren();
    real.forEach((r, i) => {
      const li = document.createElement('li');
      let ex = '';
      if (real.length > 1 && i === 0 && r.zones.includes('Pacific/Kiritimati')) ex = ' — newest, in Kiritimati (UTC+14) and its neighbours';
      if (real.length > 1 && i === real.length - 1 && r.zones.length === 1 && r.zones[0] === 'Etc/GMT+12') ex = ' — oldest, only on uninhabited Baker and Howland Islands (UTC−12)';
      li.textContent = r.label + ex;
      rl.append(li);
    });

    // The plane
    const pz = planeZone();
    const [px, py] = proj(state.lat, state.lon);
    planeG.setAttribute('transform', `translate(${f2(px)} ${f2(py)})`);
    planeInner.setAttribute('transform', `rotate(${f2(angOfLon(state.lon) - 90)})`);
    routeLine.setAttribute('r', f2(rOfLat(state.lat)));
    const pDate = longDate(pz.zone, ms), pClock = clock(pz.zone, ms), pOff = offsetOf(pz.zone, ms);
    planeG.setAttribute('aria-valuenow', Math.round(state.lon));
    planeG.setAttribute('aria-valuetext', `${lonText(state.lon)}: ${pClock}, ${pDate}`);
    $('dl-p-pos').textContent = lonText(state.lon);
    $('dl-p-zone').textContent = `${fmtOff(pOff)}, ${pz.how}`;
    $('dl-p-clock').textContent = pClock;
    $('dl-p-date').textContent = pDate;
    const ns = emt.fromUnixMs(ms);
    const stamp = emt.formatStamp(ns, 3);
    const emtEl = $('dl-p-emt');
    emtEl.querySelector('code').textContent = stamp;
    const iso8601 = new Date(ms);
    if (iso8601.getUTCFullYear() > 0 && iso8601.getUTCFullYear() < 10000) emtEl.setAttribute('datetime', iso8601.toISOString()); else emtEl.removeAttribute('datetime');
    $('dl-p-flip').textContent = `${clock(pz.zone, state.dayMs)} on the plane’s clock`;
    const L = state.ledger;
    $('dl-ledger').textContent = L.fwd || L.back || L.lines
      ? `Flown ${Math.round(Math.abs(L.travelled))}° ${L.travelled >= 0 ? 'east' : 'west'}. Clock put forward ${hrs(L.fwd)} and back ${hrs(L.back)} at the zones; date line crossed ${L.lines} ${L.lines === 1 ? 'time' : 'times'}` +
        (L.lineJump ? `, where the date jumped ${L.lineJump > 0 ? 'forward' : 'back'} a day.` : '.')
      : 'Nothing yet. Fly the plane and every clock change is counted here.';
    if (moved && lastPlaneDate && pDate !== lastPlaneDate) {
      announce(`The plane’s date changed: now ${pDate}, ${pClock}. The EMT stamp is still ${stamp}.`);
    }
    lastPlaneDate = pDate;

    // Comparison clocks for a story
    const cmp = $('dl-compare');
    cmp.replaceChildren();
    for (const id of compare || []) {
      const p = byId[id];
      const div = document.createElement('div');
      const dt = document.createElement('dt'); dt.textContent = p.name;
      const dd = document.createElement('dd'); dd.textContent = `${shortDate(p.zone, ms)}, ${clock(p.zone, ms)} (${fmtOff(offsetOf(p.zone, ms))})`;
      div.append(dt, dd); cmp.append(div);
    }
    cmp.hidden = !(compare && compare.length);

    svg.setAttribute('aria-label', `The Earth seen from above the North Pole at ${utcText} UTC on ${longDate('UTC', ms)}. ` +
      sh.map((s) => `${s.label} covers ${(s.deg / 3.6).toFixed(0)}% of the world`).join('; ') + '.');
  }

  render();
}
