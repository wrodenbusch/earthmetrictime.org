// Experiment 1: a horizontal sundial. Drag the Sun along today's path; the gnomon's shadow is
// projected from the Sun's real direction (sun.js, NOAA equations) onto a plate whose hour lines
// are ruled by tan θ = sin φ · tan H. Readouts compare the dial with mean time, the zone clock,
// UTC and EMT (EMT from ../emt.js only).
import { emt, tzOffsetMin, zoneOffsets, localZone, setTime, setStamp } from '../common.js';
import { position, sunTimes } from './sun.js';
import { svgEl, draggable, svgPoint, mod, clamp, pad, RAD, hms, signedMinutes } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;

const PLACES = {
  chicago: { name: 'Chicago', lat: 41.8781, lon: -87.6298, zone: 'America/Chicago',
    note: 'Chicago keeps Central time, the clock of the meridian 90° west, though the city stands at 87.6° west.' },
  greenwich: { name: 'Greenwich', lat: 51.4779, lon: -0.0015, zone: 'Europe/London',
    note: 'The prime meridian itself. In winter a Greenwich clock differs from the sundial only by the equation of time.' },
  bristol: { name: 'Bristol', lat: 51.4545, lon: -2.5879, zone: 'Europe/London',
    note: 'Bristol is 2.6° west of Greenwich, so its own mean time runs about ten minutes behind London’s. Its Corn Exchange clock still has two minute hands, eleven minutes apart.' },
  madrid: { name: 'Madrid', lat: 40.4168, lon: -3.7038, zone: 'Europe/Madrid',
    note: 'Madrid lies west of Greenwich yet keeps Central European time: Spain moved to Berlin’s time in 1940 and never moved back.' },
  kashgar: { name: 'Kashgar', lat: 39.4704, lon: 75.9898, zone: 'Asia/Shanghai',
    note: 'Officially on Beijing time, the clock of 120° east, 44° east of Kashgar. Many residents keep an unofficial local clock two hours behind.' },
  reykjavik: { name: 'Reykjavík', lat: 64.1466, lon: -21.9426, zone: 'Atlantic/Reykjavik',
    note: 'Iceland keeps UTC all year, though Reykjavík stands 22° west of Greenwich.' },
  quito: { name: 'Quito', lat: -0.1807, lon: -78.4678, zone: 'America/Guayaquil',
    note: 'On the equator the Sun climbs almost straight overhead, and a flat dial’s hour lines crowd together.' },
  sydney: { name: 'Sydney', lat: -33.8688, lon: 151.2093, zone: 'Australia/Sydney',
    note: 'In the southern hemisphere the gnomon points to the south celestial pole and the shadow turns the other way.' },
  tromso: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, zone: 'Europe/Oslo',
    note: 'Inside the Arctic Circle: in midwinter the Sun stays below the horizon all day; in midsummer it never sets.' },
};

const S = { key: 'chicago', place: PLACES.chicago, lat: 41.9, year: 2026, doy: 344, clockMin: 703 };

// ---------- time arithmetic ----------
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const dayStart = () => Date.UTC(S.year, 0, S.doy);
const offsetOn = (start) => tzOffsetMin(S.place.zone, new Date(start + 12 * 3600_000)); // noon offset: analemma only

// The zone on the chosen local day: the offset before and after a daylight-saving switch, and the
// UTC instant of the switch (minutes after dayStart), found once per day by bisection. Offsets come
// from the browser's zone rules at the actual instant, so both sides of a switch are right.
let zoneDay = { key: '' };
function zoneModel() {
  const key = `${S.place.zone}|${S.year}|${S.doy}`;
  if (zoneDay.key === key) return zoneDay;
  const start = dayStart(), at = (min) => tzOffsetMin(S.place.zone, new Date(start + min * 60000));
  const noon = at(720);
  let a = -noon, b = 1440 - noon; // local midnight to local midnight, in UTC minutes after dayStart
  const o0 = at(a), o1 = at(b);
  if (o0 !== o1) { while (b - a > 0.5) { const m = (a + b) / 2; if (at(m) === o0) a = m; else b = m; } b = Math.round(b); }
  zoneDay = { key, o0, o1, sw: o0 === o1 ? Infinity : b };
  return zoneDay;
}
/** Wall-clock minutes on the chosen day -> { utc: minutes after dayStart, kind: 'ok' | 'skipped' | 'repeated' }. */
function wallToUtc(wall) {
  const { o0, o1, sw } = zoneModel();
  const t0 = wall - o0, t1 = wall - o1, v0 = t0 < sw, v1 = t1 >= sw;
  if (v0 && v1) return { utc: t0, kind: 'repeated' }; // the hour that happens twice: take the first
  if (v0) return { utc: t0, kind: 'ok' };
  if (v1) return { utc: t1, kind: 'ok' };
  return { utc: t0, kind: 'skipped' }; // a clock time that never happens: read it on the old offset (02:30 → 03:30)
}
const utcToWall = (utcMin) => { const { o0, o1, sw } = zoneModel(); return utcMin + (utcMin < sw ? o0 : o1); };
const offsetAt = (ms) => { const { o0, o1, sw } = zoneModel(); return (ms - dayStart()) / 60000 < sw ? o0 : o1; };
const instant = () => dayStart() + wallToUtc(S.clockMin).utc * 60000;
const atWall = (wall) => dayStart() + wallToUtc(wall).utc * 60000;
function setInstant(ms) { S.clockMin = clamp(utcToWall((ms - dayStart()) / 60000), 0, 1439.99); }
const dayLabel = (y, d) => new Date(Date.UTC(y, 0, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const zoneName = (ms) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: S.place.zone, timeZoneName: 'short' }).formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value || '';
  } catch { return ''; }
};
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compass = (az) => COMPASS[Math.round(mod(az, 360) / 45) % 8];
const latText = (lat) => `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'N' : 'S'}`;
const minSec = (min) => signedMinutes(min);
const durText = (min) => `${Math.floor(min / 60)} h ${pad(Math.round(min % 60))} min`;
const wrap720 = (m) => mod(m + 720, 1440) - 720;

// ---------- the sky ----------
const sky = $('sky'), dial = $('dial'), eotSvg = $('eot');
const W = 720, HZ = 210;
let TOP = 90, K = 190 / 90; // the altitude axis is scaled to the day's highest Sun (see scaleSky)
const centreAz = () => (S.lat >= 0 ? 180 : 0);
const skyX = (az) => 360 + mod(az - centreAz() + 180, 360) * 2 - 360; // 2 px per degree of azimuth
const skyY = (alt) => HZ - alt * K;

svgEl('rect', { x: 0, y: 0, width: W, height: 300, class: 'sd-skybg' }, sky);
const gGrid = svgEl('g', { class: 'sd-grid' }, sky);
const gAna = svgEl('g', { class: 'sd-ana' }, sky);
const pathBelow = svgEl('path', { class: 'sd-path below' }, sky);
const pathAbove = svgEl('path', { class: 'sd-path' }, sky);
const sunG = svgEl('g', { class: 'sd-sun grab', tabindex: '0', role: 'slider', 'aria-label': 'The Sun: drag along its path to change the time', 'aria-valuemin': '0', 'aria-valuemax': '1439' }, sky);
const pathHit = svgEl('path', { class: 'sd-path-hit' }, sunG);
const ring = svgEl('circle', { r: 22, class: 'focus-ring' }, sunG);
const sunDot = svgEl('circle', { r: 13, class: 'sd-sundot' }, sunG);
svgEl('rect', { x: 0, y: HZ, width: W, height: 300 - HZ, class: 'sd-ground' }, sky);
svgEl('line', { x1: 0, x2: W, y1: HZ, y2: HZ, class: 'sd-horizon' }, sky);
const gLabels = svgEl('g', { class: 'sd-labels' }, sky);
const nightNote = svgEl('text', { x: W / 2, y: 268, class: 'sd-skynote' }, sky);

function drawGrid() {
  gGrid.replaceChildren(); gLabels.replaceChildren();
  const step = TOP <= 40 ? 10 : TOP <= 70 ? 15 : 30;
  for (let a = step; a <= TOP; a += step) {
    svgEl('line', { x1: 0, x2: W, y1: skyY(a), y2: skyY(a), class: 'sd-alt' }, gGrid);
    svgEl('text', { x: 6, y: skyY(a) - 5, class: 'sd-altlab' }, gGrid).textContent = `${a}°`;
  }
  const names = S.lat >= 0 ? [[90, 'E'], [180, 'S'], [270, 'W']] : [[270, 'W'], [0, 'N'], [90, 'E']];
  for (const [az, name] of names) {
    const x = skyX(az);
    svgEl('line', { x1: x, x2: x, y1: HZ, y2: HZ + 8, class: 'sd-horizon' }, gLabels);
    svgEl('text', { x, y: HZ + 24, class: 'sd-compass' }, gLabels).textContent = name;
  }
  const edge = S.lat >= 0 ? 'N' : 'S';
  svgEl('text', { x: 12, y: HZ + 24, class: 'sd-compass' }, gLabels).textContent = edge;
  svgEl('text', { x: W - 12, y: HZ + 24, class: 'sd-compass' }, gLabels).textContent = edge;
}

let samples = []; // [{m, x, y, alt}] every 2 minutes of clock time on the chosen day
let pathKey = '';
function drawPath() {
  const key = `${S.key}|${S.lat}|${S.year}|${S.doy}`;
  if (key === pathKey) return;
  pathKey = key;
  scaleSky();
  drawGrid();
  samples = [];
  let dA = '', dB = '', prev = null;
  for (let m = 0; m <= 1440; m += 2) {
    if (wallToUtc(m).kind === 'skipped') continue; // clock times that never happen today
    const p = position(atWall(m), S.lat, S.place.lon);
    const x = skyX(p.az), y = skyY(p.alt);
    samples.push({ m, x, y, alt: p.alt });
    const jump = !prev || Math.abs(x - prev.x) > 300;
    const pt = `${x.toFixed(1)} ${y.toFixed(1)}`;
    dB += `${jump ? 'M' : 'L'}${pt}`;
    if (p.alt >= 0) dA += `${jump || prev.alt < 0 ? 'M' : 'L'}${pt}`;
    prev = { x, alt: p.alt };
  }
  pathAbove.setAttribute('d', dA); pathBelow.setAttribute('d', dB); pathHit.setAttribute('d', dB);
  drawDial();
}

// Fit the altitude axis to the day: highest altitude plus a margin, never less than 30°.
function scaleSky() {
  let max = -90;
  for (let m = 0; m <= 1440; m += 10) max = Math.max(max, position(atWall(m), S.lat, S.place.lon).alt);
  TOP = Math.min(90, Math.max(30, Math.ceil((max + 6) / 10) * 10));
  K = 190 / TOP;
}

function drawAnalemma() {
  gAna.replaceChildren();
  if (!$('analemma').checked) return;
  const days = isLeap(S.year) ? 366 : 365;
  for (let d = 1; d <= days; d += 3) {
    const start = Date.UTC(S.year, 0, d);
    const p = position(start + (S.clockMin - offsetOn(start)) * 60000, S.lat, S.place.lon);
    svgEl('circle', { cx: skyX(p.az).toFixed(1), cy: skyY(p.alt).toFixed(1), r: 2.4, class: 'sd-anadot' }, gAna);
  }
}

draggable(sunG, sky, {
  onDrag: (pt) => {
    let best = samples[0], bd = Infinity;
    for (const s of samples) { const d = (s.x - pt.x) ** 2 + (s.y - pt.y) ** 2; if (d < bd) { bd = d; best = s; } }
    S.clockMin = Math.min(best.m, 1439);
    render();
  },
  onKey: (k) => {
    if (k === 'home') S.clockMin = 0; else if (k === 'end') S.clockMin = 1439;
    else S.clockMin = clamp(Math.round(S.clockMin) + k * 5, 0, 1439);
    render();
  },
});

// ---------- the dial ----------
const PLATE = 150, O = { x: 0, y: 72 }, FOOT = 86; // base of the style on screen; the style's horizontal reach
const defs = svgEl('defs', {}, dial);
const clip = svgEl('clipPath', { id: 'sd-plate-clip' }, defs);
svgEl('circle', { r: PLATE }, clip);
svgEl('circle', { r: PLATE + 9, class: 'sd-rim' }, dial);
svgEl('circle', { r: PLATE, class: 'sd-plate' }, dial);
const gLines = svgEl('g', { class: 'sd-lines', 'clip-path': 'url(#sd-plate-clip)' }, dial);
const shadow = svgEl('polygon', { class: 'sd-shadow', 'clip-path': 'url(#sd-plate-clip)', points: '' }, dial);
const shadowLine = svgEl('line', { id: 'shadow-line', class: 'sd-shadowline', 'clip-path': 'url(#sd-plate-clip)' }, dial);
const gnomon = svgEl('line', { class: 'sd-gnomon' }, dial);
svgEl('circle', { cx: O.x, cy: O.y, r: 3.2, class: 'sd-base' }, dial);
const poleLab = svgEl('text', { x: 0, y: -PLATE - 16, class: 'sd-pole' }, dial);
const dialNote = svgEl('text', { x: 0, y: -40, class: 'sd-dialnote' }, dial);

// World (east, north) -> screen, pole side up.
const toScreen = (e, n) => (S.lat >= 0 ? { x: O.x + e, y: O.y - n } : { x: O.x - e, y: O.y + n });
// Hour-line direction in world coordinates for hour angle H (degrees, + afternoon).
function hourDir(H) {
  const th = Math.atan2(Math.abs(Math.sin(S.lat * RAD)) * Math.sin(H * RAD), Math.cos(H * RAD));
  return S.lat >= 0 ? { e: Math.sin(th), n: Math.cos(th) } : { e: Math.sin(th), n: -Math.cos(th) };
}
// Distance along a unit ray from the style's base to a circle of radius r about the plate centre.
function toEdge(dx, dy, r) {
  const b = O.x * dx + O.y * dy, c = O.x * O.x + O.y * O.y - r * r;
  return -b + Math.sqrt(b * b - c);
}
function drawDial() {
  gLines.replaceChildren();
  // Rule only the hours the Sun can be up at this latitude: up to its hour angle at the summer solstice.
  const c = -Math.tan(Math.abs(S.lat) * RAD) * Math.tan(23.44 * RAD);
  const maxH = c <= -1 ? 180 : Math.acos(c) / RAD + 7.5;
  for (let h = -12; h < 12; h += 0.5) {
    if (Math.abs(h * 15) > maxH) continue;
    const d = hourDir(h * 15), s = toScreen(d.e, d.n), dx = s.x - O.x, dy = s.y - O.y;
    const whole = Number.isInteger(h);
    const len = toEdge(dx, dy, PLATE - (whole ? 18 : 8));
    svgEl('line', { x1: O.x, y1: O.y, x2: (O.x + dx * len).toFixed(2), y2: (O.y + dy * len).toFixed(2), class: whole ? 'sd-hour' : 'sd-half' }, gLines);
    if (whole) {
      const lr = toEdge(dx, dy, PLATE - 9);
      svgEl('text', { x: (O.x + dx * lr).toFixed(2), y: (O.y + dy * lr).toFixed(2), class: 'sd-num' }, gLines).textContent = String(mod(12 + h, 24));
    }
  }
  const f = toScreen(0, FOOT);
  gnomon.setAttribute('x1', O.x); gnomon.setAttribute('y1', O.y);
  gnomon.setAttribute('x2', f.x); gnomon.setAttribute('y2', f.y);
  poleLab.textContent = S.lat >= 0 ? 'NORTH' : 'SOUTH';
}
function drawShadow(p) {
  if (p.alt <= 0) {
    shadow.setAttribute('points', '');
    for (const [a, v] of [['x1', O.x], ['y1', O.y], ['x2', O.x], ['y2', O.y]]) shadowLine.setAttribute(a, v);
    dial.classList.add('night');
    dialNote.textContent = 'The Sun is below the horizon';
    return;
  }
  dial.classList.remove('night');
  dialNote.textContent = '';
  // The style runs from the base O to its tip T = (0, ±FOOT, FOOT·tan|φ|); its foot is F = (0, ±FOOT, 0).
  // A point is shadowed onto the plate along the Sun's direction s: P − s·(P_up / s_up).
  const sg = S.lat >= 0 ? 1 : -1;
  const h = FOOT * Math.tan(Math.abs(S.lat) * RAD);
  const sE = Math.cos(p.alt * RAD) * Math.sin(p.az * RAD), sN = Math.cos(p.alt * RAD) * Math.cos(p.az * RAD), sU = Math.sin(p.alt * RAD);
  const k = h / sU;
  const tip = toScreen(-sE * k, sg * FOOT - sN * k), foot = toScreen(0, sg * FOOT);
  const lim = (v) => clamp(v, -5000, 5000).toFixed(2);
  shadow.setAttribute('points', `${O.x},${O.y} ${lim(tip.x)},${lim(tip.y)} ${foot.x},${foot.y}`);
  shadowLine.setAttribute('x1', O.x); shadowLine.setAttribute('y1', O.y);
  shadowLine.setAttribute('x2', lim(tip.x)); shadowLine.setAttribute('y2', lim(tip.y));
}

// ---------- equation of time chart ----------
const EX = (d) => 30 + (d - 1) / 365 * 320, EY = (m) => 78 - m * 3.6;
const eotMarker = svgEl('g', { class: 'sd-eot-mark' });
function drawEot() {
  eotSvg.replaceChildren();
  svgEl('rect', { x: 30, y: 10, width: 320, height: 130, class: 'sd-eot-hit' }, eotSvg);
  for (const m of [-15, -10, -5, 5, 10, 15]) svgEl('line', { x1: 30, x2: 350, y1: EY(m), y2: EY(m), class: 'sd-eot-grid' }, eotSvg);
  svgEl('line', { x1: 30, x2: 350, y1: EY(0), y2: EY(0), class: 'sd-eot-zero' }, eotSvg);
  for (const m of [-15, 0, 15]) svgEl('text', { x: 25, y: EY(m) + 3.5, class: 'sd-eot-lab end' }, eotSvg).textContent = `${m > 0 ? '+' : m < 0 ? '−' : ''}${Math.abs(m)}`;
  'JFMAMJJASOND'.split('').forEach((c, i) => {
    const d = (Date.UTC(S.year, i, 15) - Date.UTC(S.year, 0, 1)) / DAY + 1;
    svgEl('text', { x: EX(d), y: 156, class: 'sd-eot-lab' }, eotSvg).textContent = c;
  });
  svgEl('text', { x: 34, y: 20, class: 'sd-eot-lab start' }, eotSvg).textContent = 'Sun fast (minutes)';
  svgEl('text', { x: 34, y: 136, class: 'sd-eot-lab start' }, eotSvg).textContent = 'Sun slow';
  let d = '';
  const days = isLeap(S.year) ? 366 : 365;
  for (let i = 1; i <= days; i += 2) d += `${i === 1 ? 'M' : 'L'}${EX(i).toFixed(1)} ${EY(position(Date.UTC(S.year, 0, i, 12), 0, 0).eot).toFixed(1)}`;
  svgEl('path', { d, class: 'sd-eot-curve' }, eotSvg);
  eotSvg.appendChild(eotMarker);
  eotMarker.replaceChildren();
  svgEl('line', { y1: 10, y2: 140, class: 'sd-eot-day' }, eotMarker);
  svgEl('circle', { r: 4.5, class: 'sd-eot-dot' }, eotMarker);
}
function drawEotMarker() {
  const e = position(Date.UTC(S.year, 0, S.doy, 12), 0, 0).eot;
  const [line, dot] = eotMarker.children;
  line.setAttribute('x1', EX(S.doy)); line.setAttribute('x2', EX(S.doy));
  dot.setAttribute('cx', EX(S.doy)); dot.setAttribute('cy', EY(e));
}
eotSvg.addEventListener('pointerdown', (e) => {
  const pt = svgPoint(eotSvg, e);
  S.doy = clamp(Math.round((pt.x - 30) / 320 * 365 + 1), 1, isLeap(S.year) ? 366 : 365);
  render();
});

// ---------- readouts ----------
const code = (t) => { const c = document.createElement('code'); c.textContent = t; return c; };
const strong = (t) => { const s = document.createElement('strong'); s.textContent = t; return s; };
function durWords(min) {
  const m = Math.round(min);
  const h = Math.floor(m / 60), r = m % 60;
  return [h ? `${h} hour${h > 1 ? 's' : ''}` : '', r ? `${r} minute${r > 1 ? 's' : ''}` : ''].filter(Boolean).join(' ') || 'less than a minute';
}

function render() {
  drawPath();
  const ms = instant();
  const p = position(ms, S.lat, S.place.lon);
  const off = offsetAt(ms);
  const { standard } = zoneOffsets(S.place.zone, S.year);
  const mean = mod(mod(ms, DAY) / 60000 + 4 * S.place.lon, 1440);
  const utcMin = mod(ms, DAY) / 60000;

  // The Sun in the sky
  const x = skyX(p.az).toFixed(1), y = skyY(p.alt).toFixed(1);
  sunDot.setAttribute('cx', x); sunDot.setAttribute('cy', y);
  ring.setAttribute('cx', x); ring.setAttribute('cy', y);
  sky.dataset.light = p.alt > 0 ? 'day' : p.alt > -6 ? 'twilight' : 'night';
  nightNote.textContent = p.alt > 0 ? '' : p.alt > -6 ? 'Twilight: the Sun is just below the horizon' : 'Night: the Sun is below the horizon';
  sunG.setAttribute('aria-valuenow', String(Math.round(S.clockMin)));
  sunG.setAttribute('aria-valuetext', `${hms(S.clockMin)} clock time. The Sun is ${Math.abs(p.alt).toFixed(0)} degrees ${p.alt >= 0 ? 'above' : 'below'} the horizon, towards the ${compass(p.az)}.`);
  drawAnalemma();
  drawShadow(p);
  drawEotMarker();

  // Controls
  $('time').value = String(Math.round(S.clockMin));
  $('time-out').textContent = hms(S.clockMin);
  const wk = wallToUtc(S.clockMin).kind, hint = $('dst-hint');
  hint.hidden = wk === 'ok';
  if (wk === 'skipped') hint.textContent = `Clocks spring forward today: ${hms(S.clockMin)} never happens here, so it is read as ${hms(utcToWall(wallToUtc(S.clockMin).utc))}, an hour later on the new offset.`;
  else if (wk === 'repeated') hint.textContent = `Clocks fall back today: ${hms(S.clockMin)} happens twice. This is the first time, before the change; the second comes an hour later.`;
  $('time').setAttribute('aria-valuetext', `${hms(S.clockMin)} ${zoneName(ms)}`);
  $('day').max = String(isLeap(S.year) ? 366 : 365);
  $('day').value = String(S.doy);
  $('day-out').textContent = dayLabel(S.year, S.doy);
  $('day').setAttribute('aria-valuetext', `${dayLabel(S.year, S.doy)} ${S.year}`);
  $('lat').value = String(S.lat);
  $('lat-out').textContent = latText(S.lat);
  $('lat').setAttribute('aria-valuetext', `${Math.abs(S.lat).toFixed(1)} degrees ${S.lat >= 0 ? 'north' : 'south'}`);
  for (const b of document.querySelectorAll('[data-place]')) b.setAttribute('aria-pressed', String(b.dataset.place === S.key));
  const moved = Math.abs(S.lat - S.place.lat) > 0.25;
  $('place-note').textContent = S.place.note + (moved ? ` (Latitude moved to ${latText(S.lat)}; the longitude and the clock are still ${S.place.name}’s.)` : '');

  // Readings
  const sundial = p.tst;
  $('r-sundial').textContent = p.alt > 0 ? hms(sundial) : `no shadow (would read ${hms(sundial)})`;
  $('r-mean').textContent = hms(mean);
  $('r-clock').textContent = `${hms(utcToWall((ms - dayStart()) / 60000))} ${zoneName(ms)}`;
  $('r-utc').textContent = hms(utcMin);
  const ns = emt.fromUnixMs(Math.round(ms));
  const emtEl = $('r-emt');
  const c = code('');
  emtEl.replaceChildren(c);
  setTime(c, emt.formatTime(ns, 3), emt.formatClock(ns, 3).slice(1));
  setStamp($('r-stamp'), ns, 3);
  $('r-alt').textContent = `${p.alt.toFixed(1)}° · ${compass(p.az)} (${p.az.toFixed(0)}°)`;

  const t = sunTimes(atWall(720), S.lat, S.place.lon);
  const toClock = (u) => utcToWall((u - dayStart()) / 60000);
  if (t.polar) {
    $('r-rise').textContent = t.polar === 'night' ? 'The Sun does not rise today' : 'The Sun does not set today';
    $('r-daylen').textContent = t.polar === 'night' ? 'Polar night: no daylight at all.' : 'Midnight sun: daylight all day and all night.';
  } else {
    $('r-rise').textContent = `${hms(toClock(t.rise))} – ${hms(toClock(t.set))}`;
    $('r-daylen').textContent = `${durText((t.set - t.rise) / 60000)} of daylight.`;
  }
  $('go-rise').disabled = !!t.polar; $('go-set').disabled = !!t.polar;

  // Why they disagree: clock − sundial = 4·(zone meridian − longitude) + DST − EoT
  const lonTerm = standard - 4 * S.place.lon, dst = off - standard, eotTerm = -p.eot;
  const total = lonTerm + dst + eotTerm;
  const scale = Math.max(30, ...[lonTerm, dst, eotTerm, total].map(Math.abs)) * 1.05;
  const bar = (id, v) => {
    const b = $(id), w = Math.abs(v) / scale * 50;
    b.style.left = `${v >= 0 ? 50 : 50 - w}%`; b.style.width = `${w}%`;
    b.classList.toggle('neg', v < 0);
  };
  bar('b-lon', lonTerm); bar('b-dst', dst); bar('b-eot', eotTerm); bar('b-tot', total);
  $('v-lon').textContent = minSec(lonTerm);
  $('v-dst').textContent = minSec(dst);
  $('v-eot').textContent = minSec(eotTerm);
  $('v-tot').textContent = minSec(total);

  const noonNs = emt.fromUnixMs(Math.round(t.noon));
  $('emt-line').replaceChildren(
    'Earth Metric Time ignores all three: it counts the day at Greenwich, so ', code('.500'),
    ' is 12:00 UTC, the moment the average Sun crosses longitude 0. Here, today’s solar noon comes at ', code(emt.formatTime(noonNs, 3)), '.');

  const ahead = wrap720(S.clockMin - sundial);
  const v = $('verdict');
  v.replaceChildren();
  if (p.alt <= 0) v.append(`The Sun is down in ${S.place.name}, so the dial casts no shadow. Clocks read `, strong(hms(S.clockMin)), '.');
  else if (Math.abs(ahead) < 0.5) v.append('Right now the sundial and the clock agree, at ', strong(hms(sundial)), ': the three causes happen to cancel.');
  else v.append(`In ${S.place.name} on ${dayLabel(S.year, S.doy)} the sundial reads `, strong(hms(sundial)), ' while clocks read ', strong(hms(S.clockMin)),
    `: the clock is ${durWords(Math.abs(ahead))} ${ahead > 0 ? 'ahead of' : 'behind'} the Sun.`);
  writeUrl();
}

// ---------- controls ----------
$('time').addEventListener('input', (e) => { S.clockMin = Number(e.target.value); render(); });
$('day').addEventListener('input', (e) => { S.doy = Number(e.target.value); render(); });
$('lat').addEventListener('input', (e) => { S.lat = Number(e.target.value); render(); });
$('analemma').addEventListener('change', render);
$('places').addEventListener('click', (e) => {
  const b = e.target.closest('[data-place]');
  if (!b) return;
  const keepUtc = instant();
  pick(b.dataset.place);
  setInstant(keepUtc); // the same instant, read on the new place's clock
  render();
});
function pick(key) {
  S.key = key; S.place = PLACES[key];
  S.lat = Math.round(S.place.lat * 10) / 10;
  if (Math.abs(S.lat) < 0.2) S.lat = S.place.lat < 0 ? -0.2 : 0.2; // a flat dial is undefined exactly on the equator
}
const sunEvent = (which) => {
  const u = sunTimes(atWall(720), S.lat, S.place.lon)[which];
  if (u != null) { setInstant(u); render(); }
};
$('go-noon').addEventListener('click', () => sunEvent('noon'));
$('go-rise').addEventListener('click', () => sunEvent('rise'));
$('go-set').addEventListener('click', () => sunEvent('set'));
$('go-now').addEventListener('click', () => { setNow(); render(); });

function setNow() {
  const now = Date.now();
  const local = new Date(now + tzOffsetMin(S.place.zone, new Date(now)) * 60000);
  S.year = local.getUTCFullYear();
  S.doy = Math.round((Date.UTC(S.year, local.getUTCMonth(), local.getUTCDate()) - Date.UTC(S.year, 0, 1)) / DAY) + 1;
  S.clockMin = local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60;
}

// ---------- the URL: ?place=chicago&date=2026-12-10&t=11:43[&lat=..] ----------
function readUrl() {
  const q = new URLSearchParams(location.search);
  const key = q.get('place');
  if (key && PLACES[key]) pick(key);
  else {
    const mine = Object.keys(PLACES).find((k) => PLACES[k].zone === localZone());
    pick(mine || 'chicago');
  }
  setNow();
  const lat = Number(q.get('lat'));
  if (q.has('lat') && Number.isFinite(lat)) S.lat = clamp(lat, -75, 75);
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.get('date') || '');
  if (d) {
    S.year = Number(d[1]);
    S.doy = Math.round((Date.UTC(S.year, Number(d[2]) - 1, Number(d[3])) - Date.UTC(S.year, 0, 1)) / DAY) + 1;
  }
  const tm = /^(\d{1,2}):(\d{2})$/.exec(q.get('t') || '');
  if (tm) S.clockMin = clamp(Number(tm[1]) * 60 + Number(tm[2]), 0, 1439);
}
let urlTimer = 0;
function writeUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const q = new URLSearchParams({ place: S.key, date: new Date(Date.UTC(S.year, 0, S.doy)).toISOString().slice(0, 10), t: hms(S.clockMin) });
    if (Math.abs(S.lat - S.place.lat) > 0.25) q.set('lat', S.lat.toFixed(1));
    history.replaceState(null, '', `?${q}`);
  }, 250);
}

readUrl();
drawEot();
render();
