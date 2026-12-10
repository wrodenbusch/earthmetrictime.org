// /science/earth/: solar vs sidereal day, the analemma and equation of time, noon by longitude,
// the eclipse drift of a slowing Earth, and the leap-second staircase.
import { emt } from '../common.js';
import { el, reduceMotion } from './sci.js';

const $ = (id) => document.getElementById(id);
const SIDEREAL = 86164.0905; // s, mean sidereal day
const SOLAR = 86400;          // s, mean solar day
const fmtMS = (min) => {      // minutes -> "12 min 34 s"
  const s = Math.round(Math.abs(min) * 60);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
};

// ---------- 1. a day is not one turn ----------
{
  const fig = $('sidereal');
  const slider = $('sid-t');
  if (fig && slider) {
    fig.closest('.toy').dataset.ready = '';
    const W = 600, H = 300, cx = 170, cy = 150, R = 115, r = 26;
    // In the drawing the Earth goes round the Sun 15 times faster than in life, so the gap
    // between the two days can be seen. The solar day stays 24 h; the drawn year is 365.24/15 days
    // and the drawn turn against the stars is 24 h × Y/(Y+1). The real figures are in the text.
    const EXAG = 15, YEAR_D = 365.2422 / EXAG, SID_D = 86400 * YEAR_D / (YEAR_D + 1);
    fig.setAttribute('viewBox', `30 22 330 256`);
    const orbit = el('circle', { cx, cy, r: R, class: 'hair-ink', 'stroke-dasharray': '2 4' });
    const sun = el('circle', { cx, cy, r: 16, class: 'amber-fill' });
    const earthG = el('g', {});
    const ghost = el('circle', { r, class: 'hair-ink' });
    const earth = el('circle', { r, class: 'bone-fill ink', 'stroke-width': 1.2 });
    const night = el('path', { class: 'indigo-fill', opacity: 0.8 });
    const stick = el('line', { class: 'accent-ink', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
    const tip = el('circle', { r: 4, class: 'accent-fill' });
    const toSun = el('line', { class: 'amber-ink', 'stroke-dasharray': '3 3', 'stroke-width': 1 });
    const toStar = el('line', { class: 'muted-ink', 'stroke-dasharray': '3 3', 'stroke-width': 1 });
    earthG.append(toSun, toStar, ghost, earth, night, stick, tip);
    fig.append(orbit, sun, earthG);
    // Start: Earth to the right of the Sun, the stick pointing at the Sun (local noon). A distant
    // star chosen to lie in the same direction stays in that direction (straight left) for ever.
    function draw(hours) {
      const t = hours * 3600;
      const orbitAng = (t / (YEAR_D * 86400)) * 2 * Math.PI; // anticlockwise seen from the north
      const spin = (t / SID_D) * 2 * Math.PI;                 // anticlockwise, relative to the stars
      const ex = cx + R * Math.cos(-orbitAng), ey = cy + R * Math.sin(-orbitAng);
      ghost.setAttribute('cx', cx + R); ghost.setAttribute('cy', cy);
      ghost.setAttribute('opacity', hours > 0.5 ? 0.6 : 0);
      earth.setAttribute('cx', ex); earth.setAttribute('cy', ey);
      // stick starts pointing at the Sun (angle pi, i.e. left), and turns with the spin
      const a = Math.PI - spin;
      const sx = ex + Math.cos(a) * (r + 14), sy = ey + Math.sin(a) * (r + 14);
      stick.setAttribute('x1', ex + Math.cos(a) * (r - 2)); stick.setAttribute('y1', ey + Math.sin(a) * (r - 2));
      stick.setAttribute('x2', sx); stick.setAttribute('y2', sy);
      tip.setAttribute('cx', sx); tip.setAttribute('cy', sy);
      // night half: away from the Sun
      const sunAng = Math.atan2(cy - ey, cx - ex);
      const p1 = [ex + r * Math.cos(sunAng + Math.PI / 2), ey + r * Math.sin(sunAng + Math.PI / 2)];
      const p2 = [ex + r * Math.cos(sunAng - Math.PI / 2), ey + r * Math.sin(sunAng - Math.PI / 2)];
      night.setAttribute('d', `M${p1[0]} ${p1[1]} A ${r} ${r} 0 0 1 ${p2[0]} ${p2[1]} Z`);
      toSun.setAttribute('x1', ex); toSun.setAttribute('y1', ey); toSun.setAttribute('x2', cx); toSun.setAttribute('y2', cy);
      // the star direction is fixed: the direction the stick pointed at the start (straight left)
      toStar.setAttribute('x1', ex); toStar.setAttribute('y1', ey); toStar.setAttribute('x2', ex - 70); toStar.setAttribute('y2', ey);
      const h = Math.floor(hours), m = Math.floor((hours - h) * 60), s = Math.round(((hours - h) * 60 - m) * 60);
      $('sid-clock').textContent = `${h} h ${String(m).padStart(2, '0')} min ${String(s).padStart(2, '0')} s`;
      const turned = spin / (2 * Math.PI) * 360;
      $('sid-turn').textContent = `${turned.toFixed(1)}°`;
      let say;
      if (Math.abs(t - SID_D) < 60) say = 'One full turn against the stars. But the Earth has moved along its orbit, so the Sun is not yet back overhead. (In the drawing this happens about an hour early; on the real Earth, 3 min 56 s early, at 23 h 56 min 4 s.)';
      else if (Math.abs(t - SOLAR) < 60) say = 'Twenty-four hours: the Sun is overhead again, after a little more than one full turn. On the real Earth the extra is about one degree of turning, or 3 min 56 s.';
      else if (t < SID_D) say = 'The Earth spins and, much more slowly, moves along its orbit.';
      else say = 'Past a full turn against the stars, still catching up with the Sun.';
      $('sid-say').textContent = say;
    }
    slider.addEventListener('input', () => draw(Number(slider.value) / 1000));
    $('sid-star').addEventListener('click', () => { slider.value = Math.round(SID_D / 3.6); draw(SID_D / 3600); });
    $('sid-sun').addEventListener('click', () => { slider.value = 24000; draw(24); });
    draw(Number(slider.value) / 1000);
  }
}

// ---------- 2. the equation of time and the analemma ----------
// NOAA's approximation (from Spencer, 1971): good to about half a minute — fine for a picture.
function sunAt(doy) {
  const g = (2 * Math.PI / 365) * (doy - 1);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return { eot, dec: dec * 180 / Math.PI };
}
const dateOf = (doy) => new Date(Date.UTC(2026, 0, doy)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const doyNow = () => { const n = new Date(); return Math.min(365, Math.floor((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - Date.UTC(n.getUTCFullYear(), 0, 1)) / 864e5) + 1); };

let setNoonDay = () => {};
{
  const ana = $('analemma'), eotFig = $('eot'), slider = $('eot-day');
  if (ana && eotFig && slider) {
    ana.closest('.toy').dataset.ready = '';
    // analemma: x = equation of time (minutes, sundial ahead to the right), y = declination
    const AW = 260, AH = 380, ax = (m) => AW / 2 + m * 6.5, ay = (d) => AH / 2 - d * 7.2;
    ana.setAttribute('viewBox', `0 0 ${AW} ${AH}`);
    ana.append(
      el('line', { x1: ax(0), x2: ax(0), y1: 10, y2: AH - 10, class: 'hair-ink' }),
      el('line', { x1: 10, x2: AW - 10, y1: ay(0), y2: ay(0), class: 'hair-ink' }),
      el('text', { x: AW - 8, y: ay(0) - 6, 'text-anchor': 'end' }, 'equator'),
      el('text', { x: ax(0) + 5, y: 22 }, 'north'),
      el('text', { x: ax(-15), y: AH - 4, 'text-anchor': 'middle' }, '−15'),
      el('text', { x: ax(15), y: AH - 4, 'text-anchor': 'middle' }, '+15 min'),
    );
    let d = '';
    for (let i = 1; i <= 366; i++) { const s = sunAt(Math.min(i, 365)); d += `${i > 1 ? 'L' : 'M'}${ax(s.eot).toFixed(1)} ${ay(s.dec).toFixed(1)}`; }
    ana.append(el('path', { d: d + 'Z', class: 'ink', 'stroke-width': 1.5 }));
    const sunDot = el('circle', { r: 7, class: 'accent-fill' });
    ana.append(sunDot);
    // equation of time through the year
    const EW = 420, EH = 200, L = 34, R = 8, T = 14, B = 26;
    const ex = (doy) => L + (doy - 1) / 364 * (EW - L - R), ey = (m) => T + (17 - m) / 34 * (EH - T - B);
    eotFig.setAttribute('viewBox', `0 0 ${EW} ${EH}`);
    for (const m of [-15, -10, -5, 0, 5, 10, 15]) {
      eotFig.append(el('line', { x1: L, x2: EW - R, y1: ey(m), y2: ey(m), class: 'hair-ink', 'stroke-width': m ? 0.5 : 1 }));
      eotFig.append(el('text', { x: L - 5, y: ey(m) + 4, 'text-anchor': 'end' }, (m > 0 ? '+' : m < 0 ? '−' : '') + Math.abs(m)));
    }
    const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    months.forEach((mn, i) => {
      const doy = (Date.UTC(2026, i, 15) - Date.UTC(2026, 0, 1)) / 864e5 + 1;
      eotFig.append(el('text', { x: ex(doy), y: EH - 8, 'text-anchor': 'middle' }, mn));
    });
    let e = '';
    for (let i = 1; i <= 365; i++) e += `${i > 1 ? 'L' : 'M'}${ex(i).toFixed(1)} ${ey(sunAt(i).eot).toFixed(1)}`;
    eotFig.append(el('path', { d: e, class: 'ink', 'stroke-width': 1.5 }));
    const eDot = el('circle', { r: 5.5, class: 'accent-fill' });
    const eLine = el('line', { y1: T, y2: EH - B, class: 'accent-ink', 'stroke-dasharray': '3 3' });
    eotFig.append(eLine, eDot);
    function upd() {
      const doy = Number(slider.value);
      const s = sunAt(doy);
      sunDot.setAttribute('cx', ax(s.eot)); sunDot.setAttribute('cy', ay(s.dec));
      eDot.setAttribute('cx', ex(doy)); eDot.setAttribute('cy', ey(s.eot));
      eLine.setAttribute('x1', ex(doy)); eLine.setAttribute('x2', ex(doy));
      $('eot-date').textContent = dateOf(doy);
      $('eot-val').textContent = Math.abs(s.eot) < 0.25 ? 'in step' : `${s.eot > 0 ? 'ahead' : 'behind'} by ${fmtMS(s.eot)}`;
      $('eot-dec').textContent = `${Math.abs(s.dec).toFixed(1)}° ${s.dec >= 0 ? 'north' : 'south'}`;
      slider.setAttribute('aria-valuetext', dateOf(doy));
      setNoonDay(doy, s.eot);
    }
    slider.value = doyNow();
    slider.addEventListener('input', upd);
    $('eot-today').addEventListener('click', () => { slider.value = doyNow(); upd(); });
    // expose for the noon toy, which is initialised below
    setTimeout(upd, 0);
  }
}

// ---------- 3. noon by longitude ----------
{
  const slider = $('lon');
  const strip = $('lon-strip');
  if (slider && strip) {
    strip.closest('.toy').dataset.ready = '';
    let eot = sunAt(doyNow()).eot, doy = doyNow(), zone = null;
    const W = Math.max(300, Math.round(strip.getBoundingClientRect().width || 600)), H = 70, X = (lon) => 30 + (lon + 180) / 360 * (W - 60);
    strip.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (let lon = -180; lon <= 180; lon += 15) {
      strip.append(el('line', { x1: X(lon), x2: X(lon), y1: 24, y2: lon % 45 ? 36 : 42, class: 'hair-ink' }));
      if (lon % (W < 480 ? 180 : 90) === 0 || (W < 480 && lon === 0)) strip.append(el('text', { x: X(lon), y: 58, 'text-anchor': 'middle' }, lon === 0 ? '0°' : `${Math.abs(lon)}° ${lon < 0 ? 'W' : 'E'}`));
    }
    strip.append(el('line', { x1: X(-180), x2: X(180), y1: 30, y2: 30, class: 'ink' }));
    const m = el('g', {});
    m.append(el('circle', { cy: 30, r: 7, class: 'accent-fill' }), el('line', { y1: 8, y2: 30, class: 'accent-ink', 'stroke-width': 1.5 }));
    strip.append(m);
    const clockFmt = (zoneId, ms) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zoneId }).format(new Date(ms));
    function upd() {
      const lon = Number(slider.value) / 10;
      m.setAttribute('transform', `translate(${X(lon)} 0)`);
      m.firstChild.setAttribute('cx', 0); m.lastChild.setAttribute('x1', 0); m.lastChild.setAttribute('x2', 0);
      const fracUTC = 0.5 - lon / 360 - eot / 1440;            // solar noon as a fraction of the UTC day
      const f = ((fracUTC % 1) + 1) % 1;
      const mins = f * 1440;
      const hh = Math.floor(mins / 60), mm = Math.floor(mins % 60);
      $('lon-val').textContent = lon === 0 ? '0° (Greenwich)' : `${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'west' : 'east'}`;
      $('lon-utc').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} UTC`;
      const milli = String(Math.floor(f * 1000)).padStart(3, '0');
      const emtEl = $('lon-emt');
      emtEl.replaceChildren(Object.assign(document.createElement('span'), { textContent: `${milli}emt` }));
      emtEl.firstChild.setAttribute('aria-hidden', 'true');
      emtEl.append(Object.assign(document.createElement('span'), { className: 'vh', textContent: emt.spoken(milli) }));
      // a preset city's own clock at that instant, for the date shown above
      const ms = Date.UTC(new Date().getUTCFullYear(), 0, doy) + f * 864e5;
      $('lon-local').textContent = zone ? `${clockFmt(zone.id, ms)} on ${zone.name}’s clocks` : '—';
      slider.setAttribute('aria-valuetext', $('lon-val').textContent);
    }
    slider.addEventListener('input', () => { zone = null; document.querySelectorAll('[data-lon]').forEach((b) => b.setAttribute('aria-pressed', 'false')); upd(); });
    document.querySelectorAll('[data-lon]').forEach((b) => b.addEventListener('click', () => {
      slider.value = Math.round(Number(b.dataset.lon) * 10);
      zone = { id: b.dataset.zone, name: b.textContent.trim() };
      document.querySelectorAll('[data-lon]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      upd();
    }));
    setNoonDay = (d, e) => { doy = d; eot = e; upd(); };
    upd();
  }
}

// ---------- 4. where ancient eclipses fell ----------
{
  const slider = $('dt-year'), fig = $('dt-fig');
  if (slider && fig) {
    fig.closest('.toy').dataset.ready = '';
    // A day lengthening steadily by 1.78 ms per century (Stephenson et al. 2016) makes the
    // accumulated difference between Earth-rotation time and uniform time a parabola:
    //   ΔT ≈ ½ · 0.00178 s/day/century · 36 525 days/century · t²  ≈ 32.5 t² seconds,
    // t in centuries from about 1820, when the mean solar day was 86 400 SI seconds long.
    const C = 0.5 * 0.00178 * 36525;
    const dT = (y) => C * ((y - 1820) / 100) ** 2;
    const W = 600, H = 220, L = 50, R = 12, T = 14, B = 30;
    const X = (y) => L + (y + 800) / 2826 * (W - L - R), Y = (s) => T + (1 - s / 25000) * (H - T - B);
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (let h = 0; h <= 6; h++) {
      const s = h * 3600;
      fig.append(el('line', { x1: L, x2: W - R, y1: Y(s), y2: Y(s), class: 'hair-ink', 'stroke-width': 0.5 }));
      fig.append(el('text', { x: L - 6, y: Y(s) + 4, 'text-anchor': 'end' }, h ? `${h} h` : '0'));
    }
    for (const [y, lab] of [[-499, '500 BC'], [1, 'AD 1'], [500, '500'], [1000, '1000'], [1500, '1500'], [2000, '2000']]) fig.append(el('text', { x: X(y), y: H - 10, 'text-anchor': 'middle' }, lab));
    let d = '';
    for (let y = -800; y <= 2026; y += 10) d += `${y > -800 ? 'L' : 'M'}${X(y).toFixed(1)} ${Y(dT(y)).toFixed(1)}`;
    fig.append(el('path', { d, class: 'ink', 'stroke-width': 1.5 }));
    const dot = el('circle', { r: 6, class: 'accent-fill' });
    fig.append(dot);
    function upd() {
      const y = Number(slider.value);
      const s = dT(y);
      dot.setAttribute('cx', X(y)); dot.setAttribute('cy', Y(s));
      const yearText = y <= 0 ? `${1 - y} BC` : `AD ${y}`;
      $('dt-yr').textContent = yearText;
      $('dt-hours').textContent = s >= 3600 ? `${(s / 3600).toFixed(1)} hours` : `${Math.round(s / 60)} minutes`;
      const deg = s / 240;
      $('dt-deg').textContent = `${deg.toFixed(deg < 10 ? 1 : 0)}°`;
      $('dt-km').textContent = `${Math.round(deg * 111.32 * Math.cos(32.5 * Math.PI / 180)).toLocaleString('en-US')} km`;
      slider.setAttribute('aria-valuetext', yearText);
    }
    slider.addEventListener('input', upd);
    upd();
  }
}

// ---------- 5. the leap-second staircase, from the table ----------
{
  const table = $('leap-table'), fig = $('leap-fig');
  if (table && fig) {
    const steps = [...table.tBodies[0].rows].map((r) => ({ date: r.cells[0].textContent.trim(), v: Number(r.cells[1].textContent) }));
    const yr = (s) => Number(s.slice(0, 4)) + (s.slice(5, 7) === '07' ? 0.5 : 0);
    const W = 600, H = 230, L = 34, R = 14, T = 16, B = 28;
    const X = (y) => L + (y - 1970) / 60 * (W - L - R), Y = (v) => T + (1 - (v - 8) / 32) * (H - T - B);
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const v of [10, 20, 30, 37]) {
      fig.append(el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'hair-ink', 'stroke-width': 0.5 }));
      fig.append(el('text', { x: L - 5, y: Y(v) + 4, 'text-anchor': 'end' }, v));
    }
    for (const y of [1970, 1980, 1990, 2000, 2010, 2020, 2030]) fig.append(el('text', { x: X(y), y: H - 8, 'text-anchor': 'middle' }, y));
    let d = `M${X(1972)} ${Y(10)}`;
    steps.forEach((s, i) => { if (i) d += `H${X(yr(s.date)).toFixed(1)}V${Y(s.v).toFixed(1)}`; });
    d += `H${X(2027 + 4.6 / 12).toFixed(1)}`;
    fig.append(el('path', { d, class: 'ink', 'stroke-width': 1.6 }));
    fig.append(el('path', { d: `M${X(2027 + 4.6 / 12)} ${Y(37)}H${X(2030)}`, class: 'accent-ink', 'stroke-width': 2.4 }));
    fig.append(el('line', { x1: X(2027 + 4.6 / 12), x2: X(2027 + 4.6 / 12), y1: T, y2: H - B, class: 'accent-ink', 'stroke-dasharray': '3 3' }));
    fig.append(el('text', { x: X(2027 + 4.6 / 12) - 6, y: T + 10, 'text-anchor': 'end', class: 'accent-text' }, '20 May 2027: no more steps'));
    fig.closest('.toy').dataset.ready = '';
  }
}

// ---------- animation helper for the day toy ----------
{
  const play = $('sid-play'), slider = $('sid-t');
  if (play && slider) {
    let raf = 0, last = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = 'Play'; play.setAttribute('aria-pressed', 'false'); };
    const step = (t) => {
      if (last) {
        const v = Number(slider.value) + (t - last) * 2.2; // ~11 s for a whole day
        if (v >= Number(slider.max)) { slider.value = slider.max; slider.dispatchEvent(new Event('input')); stop(); last = 0; return; }
        slider.value = v; slider.dispatchEvent(new Event('input'));
      }
      last = t; raf = requestAnimationFrame(step);
    };
    play.hidden = reduceMotion();
    play.addEventListener('click', () => {
      if (raf) return stop();
      if (Number(slider.value) >= Number(slider.max)) { slider.value = 0; }
      last = 0; play.textContent = 'Pause'; play.setAttribute('aria-pressed', 'true'); raf = requestAnimationFrame(step);
    });
  }
}
