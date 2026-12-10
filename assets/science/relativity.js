// /science/relativity/: the light clock, the height toy and the orbit (GPS) toy.
import '../common.js';
import { el, reduceMotion, human } from './sci.js';

const $ = (id) => document.getElementById(id);
const C = 299792458;                 // m/s, exact
const GM = 3.986004418e14;           // m^3/s^2, Earth (IERS/WGS 84)
const LG = 6.969290134e-10;          // rate of a clock on the geoid relative to TT's coordinate rate (IAU 2000 L_G)
const G0 = 9.80665;                  // m/s^2, standard gravity (near-surface rate shift g h / c^2)
const RE = 6378137;                  // m, Earth's equatorial radius (WGS 84), for altitude
const DAY = 86400;

// ---------- 1. the light clock ----------
{
  const fig = $('lightclock'), slider = $('beta');
  if (fig && slider) {
    fig.closest('.toy').dataset.ready = '';
    const W = 600, H = 210, top = 34, bot = 164, Lh = bot - top;
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const restX = 52, startX = 150, endX = W - 30;
    const mirror = (x) => [el('line', { x1: x - 18, x2: x + 18, y1: top, y2: top, class: 'ink', 'stroke-width': 3 }), el('line', { x1: x - 18, x2: x + 18, y1: bot, y2: bot, class: 'ink', 'stroke-width': 3 })];
    const rest = el('g', {}); rest.append(...mirror(restX));
    const restPh = el('circle', { cx: restX, r: 5, class: 'accent-fill' });
    const mov = el('g', {}); mov.append(...mirror(0));
    const movPh = el('circle', { r: 5, class: 'accent-fill' });
    const trail = el('polyline', { points: '', class: 'accent-ink', 'stroke-width': 1, opacity: 0.6 });
    fig.append(
      el('text', { x: restX, y: H - 12, 'text-anchor': 'middle', class: 'serif' }, 'at rest'),
      el('text', { x: (startX + endX) / 2, y: H - 12, 'text-anchor': 'middle', class: 'serif' }, 'moving →'),
      el('line', { x1: 105, x2: 105, y1: 20, y2: H - 30, class: 'hair-ink' }),
      rest, restPh, trail, mov, movPh,
    );
    const k = 260; // px per second for light, on screen
    let t = 0, last = 0, restTicks = 0, movTicks = 0, movX = startX, pts = [], prevRestHalf = 0, prevMovHalf = 0, movPhase = 0;
    const beta = () => Number(slider.value) / 1000;
    const gamma = (b) => 1 / Math.sqrt(1 - b * b);
    function readouts() {
      const b = beta(), g = gamma(b);
      $('lc-v').textContent = b === 0 ? 'standing still' : `${(b * 100).toFixed(1)}% of light speed`;
      $('lc-g').textContent = g.toFixed(3);
      $('lc-say').textContent = b === 0
        ? 'Both clocks tick together.'
        : `The moving clock’s light has a longer, slanted path, but light has only one speed — so each of its ticks takes ${g.toFixed(2)} times as long. Seen from here, its time runs slow by that factor.`;
      slider.setAttribute('aria-valuetext', $('lc-v').textContent);
    }
    function frame(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
      const b = beta();
      // rest clock: light goes up and down, one tick per round trip
      const restPos = (t * k) % (2 * Lh), restHalf = Math.floor(t * k / Lh);
      restPh.setAttribute('cy', restPos < Lh ? bot - restPos : top + (restPos - Lh));
      if (Math.floor(restHalf / 2) > Math.floor(prevRestHalf / 2)) restTicks++;
      prevRestHalf = restHalf;
      // moving clock: vertical speed c·sqrt(1-b²), horizontal speed b·c
      movPhase += dt * k * Math.sqrt(1 - b * b);
      movX += dt * k * b;
      if (movX > endX) { movX = startX; pts = []; }
      const mp = movPhase % (2 * Lh), movHalf = Math.floor(movPhase / Lh);
      if (Math.floor(movHalf / 2) > Math.floor(prevMovHalf / 2)) movTicks++;
      prevMovHalf = movHalf;
      const y = mp < Lh ? bot - mp : top + (mp - Lh);
      mov.setAttribute('transform', `translate(${movX} 0)`);
      movPh.setAttribute('cx', movX); movPh.setAttribute('cy', y);
      pts.push(`${movX.toFixed(1)},${y.toFixed(1)}`); if (pts.length > 400) pts.shift();
      trail.setAttribute('points', b > 0 ? pts.join(' ') : '');
      $('lc-rest').textContent = restTicks; $('lc-mov').textContent = movTicks;
      requestAnimationFrame(frame);
    }
    slider.addEventListener('input', () => { readouts(); restTicks = movTicks = 0; t = 0; movPhase = 0; prevRestHalf = prevMovHalf = 0; movX = startX; pts = []; });
    readouts();
    if (!reduceMotion()) requestAnimationFrame(frame);
    else {
      // still picture: the slanted path drawn once
      mov.setAttribute('transform', `translate(${startX} 0)`);
      $('lc-rest').textContent = '–'; $('lc-mov').textContent = '–';
      restPh.setAttribute('cy', bot); movPh.setAttribute('cx', startX); movPh.setAttribute('cy', bot);
    }
  }
}

// ---------- 2. higher clocks run faster ----------
{
  const slider = $('height');
  if (slider) {
    slider.closest('.toy').dataset.ready = '';
    const H = (v) => Math.pow(10, v / 100); // slider −300..400 -> 1 mm .. 10 km
    function upd() {
      const h = H(Number(slider.value));
      const frac = G0 * h / (C * C);
      $('h-val').textContent = h < 1 ? `${(h * 100).toFixed(h < 0.1 ? 1 : 0)} cm` : h < 1000 ? `${h.toFixed(h < 10 ? 1 : 0)} m` : `${(h / 1000).toFixed(h < 1e4 ? 2 : 1)} km`;
      const [mant, ex] = frac.toExponential(1).split('e');
      $('h-frac').innerHTML = `${mant} parts in 10<sup>${-Number(ex)}</sup>`;
      $('h-day').textContent = human(frac * DAY);
      $('h-life').textContent = human(frac * 80 * 365.25 * DAY);
      slider.setAttribute('aria-valuetext', $('h-val').textContent);
    }
    slider.addEventListener('input', upd);
    document.querySelectorAll('[data-height]').forEach((b) => b.addEventListener('click', () => {
      slider.value = Math.round(Math.log10(Number(b.dataset.height)) * 100); upd();
    }));
    upd();
  }
}

// ---------- 3. a clock in orbit ----------
{
  const slider = $('alt'), fig = $('orbit-fig');
  if (slider && fig) {
    fig.closest('.toy').dataset.ready = '';
    const altOf = (v) => Math.pow(10, v / 1000) * 1000;  // slider 2300..4700 -> ~200 km .. 50 000 km
    const W = 600, H = 250, L = 52, R = 14, T = 16, B = 34;
    const lo = 2.3, hi = 4.7; // log10 km
    const X = (km) => L + (Math.log10(km) - lo) / (hi - lo) * (W - L - R);
    const Y = (us) => T + (50 - us) / 80 * (H - T - B);
    // rates relative to a clock on the ground (on the geoid), in microseconds per day
    const grav = (r) => (LG - GM / (r * C * C)) * DAY * 1e6;
    const speed = (r) => -(GM / (2 * r * C * C)) * DAY * 1e6;
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const us of [40, 20, 0, -20]) {
      fig.append(el('line', { x1: L, x2: W - R, y1: Y(us), y2: Y(us), class: 'hair-ink', 'stroke-width': us ? 0.5 : 1 }));
      fig.append(el('text', { x: L - 6, y: Y(us) + 4, 'text-anchor': 'end' }, (us > 0 ? '+' : us < 0 ? '−' : '') + Math.abs(us)));
    }
    fig.append(el('text', { x: 4, y: T - 4 }, 'µs a day'));
    for (const km of [300, 1000, 3000, 10000, 30000]) fig.append(el('text', { x: X(km), y: H - 14, 'text-anchor': 'middle' }, km >= 1000 ? `${km / 1000}k km` : `${km} km`));
    const path = (fn) => { let d = ''; for (let i = 0; i <= 200; i++) { const km = Math.pow(10, lo + (hi - lo) * i / 200); d += `${i ? 'L' : 'M'}${X(km).toFixed(1)} ${Y(fn(RE + km * 1000)).toFixed(1)}`; } return d; };
    fig.append(
      el('path', { d: path(grav), class: 'muted-ink', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }),
      el('path', { d: path(speed), class: 'muted-ink', 'stroke-width': 1.2, 'stroke-dasharray': '1 3' }),
      el('path', { d: path((r) => grav(r) + speed(r)), class: 'ink', 'stroke-width': 2 }),
    );
    for (const [km, name] of [[420, 'ISS'], [20200, 'GPS'], [35786, 'geostationary']]) {
      fig.append(el('line', { x1: X(km), x2: X(km), y1: T, y2: H - B, class: 'hair-ink', 'stroke-dasharray': '2 3' }));
      const geo = name === 'geostationary';
      fig.append(el('text', { x: X(km) + (name === 'GPS' ? -4 : 4), y: geo ? H - B - 6 : T + 10, 'text-anchor': name === 'GPS' ? 'end' : 'start', class: 'ink-text' }, geo ? 'GEO' : name));
    }
    fig.append(el('text', { x: X(260), y: Y(grav(RE + 260e3)) - 8, class: 'serif' }, 'height: faster'));
    fig.append(el('text', { x: X(1200), y: Y(speed(RE + 1200e3)) + 16, class: 'serif' }, 'speed: slower'));
    const dot = el('circle', { r: 6.5, class: 'accent-fill' });
    fig.append(dot);
    function upd() {
      const km = altOf(Number(slider.value)) / 1000;
      const r = RE + km * 1000;
      const g = grav(r), s = speed(r), net = g + s;
      dot.setAttribute('cx', X(km)); dot.setAttribute('cy', Y(net));
      const period = 2 * Math.PI * Math.sqrt(r ** 3 / GM);
      $('o-alt').textContent = `${Math.round(km).toLocaleString('en-US')} km`;
      $('o-speed').textContent = `${(Math.sqrt(GM / r) / 1000).toFixed(2)} km/s`;
      $('o-period').textContent = period < 7200 ? `${Math.round(period / 60)} min` : `${(period / 3600).toFixed(1)} h`;
      $('o-grav').textContent = `+${g.toFixed(1)} µs`;
      $('o-vel').textContent = `−${Math.abs(s).toFixed(1)} µs`;
      $('o-net').textContent = `${net >= 0 ? '+' : '−'}${Math.abs(net).toFixed(1)} µs a day`;
      $('o-km').textContent = `${(Math.abs(net) * 1e-6 * C / 1000).toFixed(1)} km`;
      slider.setAttribute('aria-valuetext', `${$('o-alt').textContent} altitude: ${$('o-net').textContent}`);
    }
    slider.addEventListener('input', upd);
    document.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => {
      slider.value = Math.round(Math.log10(Number(b.dataset.alt)) * 1000); upd();
    }));
    upd();
  }
}
