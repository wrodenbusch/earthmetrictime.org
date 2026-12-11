// Home page, "Your day on the worldwide clock": one local day at a chosen place, with the sky
// (night, twilight, day) worked out from the Sun, an ordinary day's events laid over it, and the
// Earth Metric Time of each. Nothing leaves the browser; "Use my location" asks only on click.
import { emt, localZone, tzOffsetMin, fmtOffset, fmtClockMinutes, setTime } from './common.js';
import { sunTimes, position } from './lab/sun.js';

const $ = (id) => document.getElementById(id);
const SVGNS = 'http://www.w3.org/2000/svg';
const mod = (a, n) => ((a % n) + n) % n;

// Representative cities: name, latitude, longitude (east positive), IANA zone.
const CITIES = [
  ['Honolulu', 21.31, -157.86, 'Pacific/Honolulu'], ['Anchorage', 61.22, -149.9, 'America/Anchorage'],
  ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], ['Vancouver', 49.28, -123.12, 'America/Vancouver'],
  ['Phoenix', 33.45, -112.07, 'America/Phoenix'], ['Denver', 39.74, -104.99, 'America/Denver'],
  ['Mexico City', 19.43, -99.13, 'America/Mexico_City'], ['Chicago', 41.88, -87.63, 'America/Chicago'],
  ['New York', 40.71, -74.01, 'America/New_York'], ['Toronto', 43.65, -79.38, 'America/Toronto'],
  ['Bogotá', 4.71, -74.07, 'America/Bogota'], ['Lima', -12.05, -77.04, 'America/Lima'],
  ['Halifax', 44.65, -63.57, 'America/Halifax'], ['Santiago', -33.45, -70.67, 'America/Santiago'],
  ['Buenos Aires', -34.6, -58.38, 'America/Argentina/Buenos_Aires'], ['São Paulo', -23.55, -46.63, 'America/Sao_Paulo'],
  ['St. John’s', 47.56, -52.71, 'America/St_Johns'], ['Nuuk', 64.18, -51.69, 'America/Nuuk'],
  ['Reykjavík', 64.15, -21.94, 'Atlantic/Reykjavik'], ['Lisbon', 38.72, -9.14, 'Europe/Lisbon'],
  ['London', 51.51, -0.13, 'Europe/London'], ['Dublin', 53.35, -6.26, 'Europe/Dublin'],
  ['Madrid', 40.42, -3.7, 'Europe/Madrid'], ['Paris', 48.86, 2.35, 'Europe/Paris'],
  ['Amsterdam', 52.37, 4.9, 'Europe/Amsterdam'], ['Berlin', 52.52, 13.4, 'Europe/Berlin'],
  ['Rome', 41.9, 12.5, 'Europe/Rome'], ['Stockholm', 59.33, 18.07, 'Europe/Stockholm'],
  ['Tromsø', 69.65, 18.96, 'Europe/Oslo'], ['Warsaw', 52.23, 21.01, 'Europe/Warsaw'],
  ['Athens', 37.98, 23.73, 'Europe/Athens'], ['Helsinki', 60.17, 24.94, 'Europe/Helsinki'],
  ['Kyiv', 50.45, 30.52, 'Europe/Kyiv'], ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'],
  ['Moscow', 55.76, 37.62, 'Europe/Moscow'], ['Cairo', 30.04, 31.24, 'Africa/Cairo'],
  ['Lagos', 6.52, 3.38, 'Africa/Lagos'], ['Nairobi', -1.29, 36.82, 'Africa/Nairobi'],
  ['Johannesburg', -26.2, 28.05, 'Africa/Johannesburg'], ['Casablanca', 33.57, -7.59, 'Africa/Casablanca'],
  ['Riyadh', 24.71, 46.68, 'Asia/Riyadh'], ['Tehran', 35.69, 51.39, 'Asia/Tehran'],
  ['Dubai', 25.2, 55.27, 'Asia/Dubai'], ['Karachi', 24.86, 67.0, 'Asia/Karachi'],
  ['Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'],
  ['Kathmandu', 27.72, 85.32, 'Asia/Kathmandu'], ['Dhaka', 23.81, 90.41, 'Asia/Dhaka'],
  ['Bangkok', 13.76, 100.5, 'Asia/Bangkok'], ['Jakarta', -6.21, 106.85, 'Asia/Jakarta'],
  ['Singapore', 1.35, 103.82, 'Asia/Singapore'], ['Kashgar', 39.47, 75.99, 'Asia/Shanghai'],
  ['Beijing', 39.9, 116.41, 'Asia/Shanghai'], ['Shanghai', 31.23, 121.47, 'Asia/Shanghai'],
  ['Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'], ['Manila', 14.6, 120.98, 'Asia/Manila'],
  ['Seoul', 37.57, 126.98, 'Asia/Seoul'], ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'],
  ['Perth', -31.95, 115.86, 'Australia/Perth'], ['Adelaide', -34.93, 138.6, 'Australia/Adelaide'],
  ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Auckland', -36.85, 174.76, 'Pacific/Auckland'],
  ['Apia', -13.83, -171.77, 'Pacific/Apia'], ['Longyearbyen', 78.22, 15.65, 'Arctic/Longyearbyen'],
].map(([name, lat, lon, zone]) => ({ name, lat, lon, zone }));

const EVENTS = [
  { id: 'wake', name: 'Wake up' }, { id: 'breakfast', name: 'Breakfast' },
  { id: 'school', name: 'School starts' }, { id: 'work', name: 'Work starts' },
  { id: 'lunch', name: 'Lunch' }, { id: 'schoolout', name: 'School ends' },
  { id: 'workend', name: 'Work ends' }, { id: 'dinner', name: 'Dinner' }, { id: 'bed', name: 'Bedtime' },
];
const SUN = { sunrise: 'Sunrise', noon: 'Midday sun', sunset: 'Sunset' };
const h = (hh, mm = 0) => hh * 60 + mm;
const PRESETS = {
  typical: { label: 'A typical day', t: { wake: h(6, 45), breakfast: h(7, 15), school: h(8, 15), work: h(9), lunch: h(12, 30), schoolout: h(15, 15), workend: h(17), dinner: h(18, 30), bed: h(22, 30) } },
  late: { label: 'Late meals (Spain, Argentina)', t: { wake: h(7, 30), breakfast: h(8), school: h(9), work: h(9), lunch: h(14, 30), schoolout: h(17), workend: h(19), dinner: h(21, 30), bed: h(23, 45) } },
  early: { label: 'Early start (farm or shift)', t: { wake: h(5), breakfast: h(5, 30), school: h(7, 45), work: h(6), lunch: h(11, 30), schoolout: h(14, 45), workend: h(14, 30), dinner: h(17, 30), bed: h(21, 30) } },
};
const img = (id) => `/assets/day/${id}-240.webp`;

// ---------- state ----------
const state = { place: null, preset: 'typical', t: { ...PRESETS.typical.t } };
try {
  const s = JSON.parse(localStorage.getItem('home-day') || 'null');
  if (s && s.t) for (const e of EVENTS) if (Number.isInteger(s.t[e.id]) && s.t[e.id] >= 0 && s.t[e.id] < 1440) state.t[e.id] = s.t[e.id];
  if (s && PRESETS[s.preset]) state.preset = s.preset;
  if (s && s.city && CITIES.some((c) => c.name === s.city)) state.place = { ...CITIES.find((c) => c.name === s.city), kind: 'city' };
} catch { /* nothing saved */ }
const save = () => {
  try { localStorage.setItem('home-day', JSON.stringify({ t: state.t, preset: state.preset, city: state.place && state.place.kind === 'city' ? state.place.name : null })); } catch { /* private mode */ }
};

/** The place for the visitor's time zone: a listed city in that zone, else a rough guess from the offset. */
function placeForZone(zone) {
  const c = CITIES.find((x) => x.zone === zone);
  if (c) return { ...c, kind: 'zone' };
  const off = tzOffsetMin(zone, new Date());
  return { name: zone.split('/').pop().replace(/_/g, ' '), lat: 40, lon: off / 4, zone, kind: 'guess' };
}
if (!state.place) state.place = placeForZone(localZone());

// ---------- controls ----------
const sel = $('yd-place');
const presetSel = $('yd-preset');
const ZONE_OPT = '__zone';
function fillPlaces() {
  sel.replaceChildren();
  const z = placeForZone(localZone());
  sel.add(new Option(`Your time zone (${z.name})`, ZONE_OPT));
  if (state.place.kind === 'geo') sel.add(new Option('Your location', '__geo'));
  for (const c of [...CITIES].sort((a, b) => a.name.localeCompare(b.name))) sel.add(new Option(c.name, c.name));
  sel.value = state.place.kind === 'city' ? state.place.name : state.place.kind === 'geo' ? '__geo' : ZONE_OPT;
}
fillPlaces();
for (const [k, p] of Object.entries(PRESETS)) presetSel.add(new Option(p.label, k));
presetSel.value = state.preset;

sel.addEventListener('change', () => {
  if (sel.value === ZONE_OPT) state.place = placeForZone(localZone());
  else if (sel.value !== '__geo') state.place = { ...CITIES.find((c) => c.name === sel.value), kind: 'city' };
  save(); render();
});
presetSel.addEventListener('change', () => {
  state.preset = presetSel.value;
  state.t = { ...PRESETS[state.preset].t };
  save(); render();
});
const geoBtn = $('yd-geo');
if (!('geolocation' in navigator)) geoBtn.hidden = true;
geoBtn.addEventListener('click', () => {
  $('yd-geo-note').textContent = 'Asking your browser…';
  navigator.geolocation.getCurrentPosition((p) => {
    state.place = { name: 'your location', lat: p.coords.latitude, lon: p.coords.longitude, zone: localZone(), kind: 'geo' };
    $('yd-geo-note').textContent = 'Used here only; nothing is sent anywhere.';
    fillPlaces(); render();
  }, () => { $('yd-geo-note').textContent = 'Location not available; pick a city instead.'; }, { maximumAge: 3600e3, timeout: 15000 });
});

// ---------- the day ----------
const W = 1000; // viewBox width for 1440 minutes
const X = (min) => (min / 1440) * W;
const LANE_Y = [8, 62, 116]; // top of each picture lane
const PIC = 46;
const BAND_TOP = 186, BAND_H = 56;

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

/** Local midnight (Unix ms) of today at a zone, and the zone's offset then. */
function localMidnight(zone, nowMs) {
  const off = tzOffsetMin(zone, new Date(nowMs));
  const local = nowMs + off * 60000;
  const mid = Math.floor(local / 86400000) * 86400000 - off * 60000;
  return { mid, off };
}
const emtAt = (ms) => emt.formatClock(emt.fromUnixMs(ms), 3); // ".534", truncated (SPEC §2)
const clock = (min) => fmtClockMinutes(Math.round(min));

let drag = null;
const svg = $('yd-svg');

function render() {
  const p = state.place;
  const now = Date.now();
  const { mid, off } = localMidnight(p.zone, now);
  const msAt = (min) => mid + min * 60000;
  const minOf = (ms) => (ms - mid) / 60000;
  const sun = sunTimes(msAt(720), p.lat, p.lon);
  const sunEv = [];
  if (sun.rise !== null) sunEv.push({ id: 'sunrise', name: SUN.sunrise, min: minOf(sun.rise) });
  sunEv.push({ id: 'noon', name: SUN.noon, min: minOf(sun.noon) });
  if (sun.set !== null) sunEv.push({ id: 'sunset', name: SUN.sunset, min: minOf(sun.set) });
  const all = [...EVENTS.map((e) => ({ ...e, min: state.t[e.id], user: true })), ...sunEv.filter((e) => e.min >= 0 && e.min < 1440)]
    .sort((a, b) => a.min - b.min);

  // Place line.
  const where = p.kind === 'geo' ? `your location (${p.lat.toFixed(1)}°, ${p.lon.toFixed(1)}°)`
    : p.kind === 'guess' ? `${p.name} (position estimated from your time zone)` : p.name;
  $('yd-where').textContent = where;
  $('yd-zone').textContent = `${p.zone.replace(/_/g, ' ')}, ${fmtOffset(off)}`;
  const flip = mod(off, 1440); // local minute when UTC midnight (.000) arrives
  $('yd-flip').textContent = clock(flip);
  const polar = sun.polar === 'day' ? 'The Sun does not set here today.' : sun.polar === 'night' ? 'The Sun does not rise here today.' : '';
  $('yd-sun').textContent = polar || `The Sun rises at ${clock(minOf(sun.rise))} (${emtAt(sun.rise)}) and sets at ${clock(minOf(sun.set))} (${emtAt(sun.set)}).`;

  // ----- picture -----
  svg.replaceChildren();
  el('title', {}, svg).textContent = `One day in ${where}, local midnight to midnight, with the sky, the Earth Metric Time scale and ${all.length} moments of an ordinary day.`;
  // Sky band, sampled every 10 minutes.
  const sky = el('g', { class: 'yd-sky' }, svg);
  for (let m = 0; m < 1440; m += 10) {
    const alt = position(msAt(m + 5), p.lat, p.lon).alt;
    const cls = alt > 0 ? 'day' : alt > -6 ? 'civil' : alt > -12 ? 'naut' : 'night';
    el('rect', { x: X(m), y: BAND_TOP, width: X(10) + 0.4, height: BAND_H, class: cls }, sky);
  }
  el('rect', { x: 0, y: BAND_TOP, width: W, height: BAND_H, class: 'yd-frame' }, svg);
  // Local clock scale above the band.
  const loc = el('g', { class: 'yd-local' }, svg);
  for (let hh = 0; hh <= 24; hh += 1) {
    el('line', { x1: X(hh * 60), x2: X(hh * 60), y1: BAND_TOP - (hh % 3 ? 4 : 8), y2: BAND_TOP }, loc);
    if (hh % 3 === 0 && hh < 24) el('text', { x: X(hh * 60) + 2, y: BAND_TOP - 11 }, loc).textContent = clock(hh * 60);
  }
  // EMT scale below the band: decidays, with .000 marked.
  const em = el('g', { class: 'yd-emt' }, svg);
  for (let k = 0; k < 100; k++) {
    const m = mod(flip + k * 14.4, 1440);
    const big = k % 10 === 0;
    el('line', { x1: X(m), x2: X(m), y1: BAND_TOP + BAND_H, y2: BAND_TOP + BAND_H + (big ? 9 : 4) }, em);
    if (big && X(m) < W - 30) el('text', { x: X(m) + 2, y: BAND_TOP + BAND_H + 22 }, em).textContent = `.${k / 10}00`;
  }
  el('line', { x1: X(flip), x2: X(flip), y1: BAND_TOP - 2, y2: BAND_TOP + BAND_H + 26, class: 'yd-flipline' }, svg);
  el('text', { x: X(flip) + (X(flip) > W - 140 ? -4 : 4), y: BAND_TOP + BAND_H + 40, class: 'yd-fliplabel', 'text-anchor': X(flip) > W - 140 ? 'end' : 'start' }, svg)
    .textContent = 'EMT date changes';
  // Now marker.
  const nowMin = minOf(now);
  if (nowMin >= 0 && nowMin < 1440) {
    el('line', { x1: X(nowMin), x2: X(nowMin), y1: BAND_TOP, y2: BAND_TOP + BAND_H, class: 'yd-now' }, svg);
    el('text', { x: X(nowMin), y: BAND_TOP + BAND_H / 2 + 4, class: 'yd-nowlabel', 'text-anchor': 'middle' }, svg).textContent = 'now';
  }
  // Pictures in lanes.
  const laneEnd = LANE_Y.map(() => -Infinity);
  for (const e of all) {
    const x = X(e.min);
    let lane = laneEnd.findIndex((end) => x - PIC / 2 > end + 2);
    if (lane < 0) lane = laneEnd.indexOf(Math.min(...laneEnd));
    laneEnd[lane] = x + PIC / 2;
    const g = el('g', { class: `yd-ev ${e.user ? 'user' : 'sun'}`, 'data-id': e.id, transform: `translate(${x} 0)` }, svg);
    el('line', { x1: 0, x2: 0, y1: LANE_Y[lane] + PIC, y2: BAND_TOP + BAND_H, class: 'yd-stem' }, g);
    el('circle', { cx: 0, cy: LANE_Y[lane] + PIC / 2, r: PIC / 2 + 1.5, class: 'yd-ring' }, g);
    const clip = `yd-c-${e.id}`;
    el('circle', { cx: 0, cy: LANE_Y[lane] + PIC / 2, r: PIC / 2 }, el('clipPath', { id: clip }, g));
    el('image', { href: img(e.id), x: -PIC / 2, y: LANE_Y[lane], width: PIC, height: PIC, 'clip-path': `url(#${clip})`, preserveAspectRatio: 'xMidYMid slice' }, g);
    el('title', {}, g).textContent = `${e.name}: ${clock(e.min)}, ${emtAt(msAt(e.min))}`;
  }

  // ----- list -----
  const list = $('yd-list');
  list.replaceChildren();
  for (const e of all) {
    const li = document.createElement('li');
    li.className = `yd-card ${e.user ? 'user' : 'sun'}`;
    li.dataset.id = e.id;
    li.innerHTML = `<img src="${img(e.id)}" alt="" width="64" height="64" loading="lazy"><span class="yd-name"></span><span class="yd-local"></span><span class="yd-emt"></span>`;
    li.querySelector('.yd-name').textContent = e.name;
    const lt = li.querySelector('.yd-local');
    if (e.user) {
      const inp = document.createElement('input');
      inp.type = 'time'; inp.step = 300; inp.required = true;
      inp.value = `${String(Math.floor(e.min / 60)).padStart(2, '0')}:${String(e.min % 60).padStart(2, '0')}`;
      inp.setAttribute('aria-label', `${e.name}, local time`);
      inp.addEventListener('change', () => {
        const m = /^(\d\d):(\d\d)/.exec(inp.value);
        if (!m) return;
        state.t[e.id] = (+m[1] * 60 + +m[2]) % 1440;
        save(); render();
        const again = list.querySelector(`[data-id="${e.id}"] input`);
        if (again) again.focus();
      });
      lt.appendChild(inp);
    } else lt.textContent = clock(e.min);
    const ms = msAt(e.min);
    const t = emtAt(ms);
    const out = document.createElement('code');
    setTime(out, t, t.slice(1));
    li.querySelector('.yd-emt').appendChild(out);
    list.appendChild(li);
  }
}

// Drag a picture along the day to move that event (5-minute steps).
svg.addEventListener('pointerdown', (ev) => {
  const g = ev.target.closest('.yd-ev.user');
  if (!g) return;
  drag = { id: g.dataset.id };
  svg.setPointerCapture(ev.pointerId);
  ev.preventDefault();
});
svg.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const r = svg.getBoundingClientRect();
  const min = mod(Math.round(((ev.clientX - r.left) / r.width) * 1440 / 5) * 5, 1440);
  if (min !== state.t[drag.id]) { state.t[drag.id] = min; render(); }
});
const end = () => { if (drag) { drag = null; save(); } };
svg.addEventListener('pointerup', end);
svg.addEventListener('pointercancel', end);

render();
// Keep "now" and the date current; once a minute is plenty.
setInterval(() => { if (!drag && !$('yd-list').contains(document.activeElement)) render(); }, 60000);
