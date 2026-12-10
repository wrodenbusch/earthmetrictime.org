// The dial: one turning hand for the day, a ring of days for the year, and the Earth seen from
// above the North Pole in the middle. The hand is the mean Sun — it points at the meridian where
// it is midday — so the map, the shadow and the number are the same fact drawn three ways.
import { LAND, EARTH_R, EARTH_LAT_MIN } from './earth.js';

const NS = 'http://www.w3.org/2000/svg';
const R_EARTH = 138, R_TICK0 = 146, R_TICK1 = 157, R_ARC = 164.5, R_NUM = 176, R_YEAR0 = 187, R_YEAR1 = 196;
const K = R_EARTH / EARTH_R;
const RAD = Math.PI / 180;

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}
// Angles are degrees clockwise from the top.
const pt = (r, deg) => [r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const f2 = (n) => Math.round(n * 100) / 100;
const radial = (r0, r1, deg) => {
  const [x0, y0] = pt(r0, deg), [x1, y1] = pt(r1, deg);
  return { x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1) };
};

/** Fraction of the day (0–1) at which the mean Sun is over a longitude (degrees east). */
export const fracOfLongitude = (lon) => (((180 - lon) / 360) % 1 + 1) % 1;

/** Approximate solar declination in degrees for a JavaScript Date. Used only to draw the shadow. */
export function solarDeclination(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const n = (date.getTime() - start) / 86400000;
  return -23.44 * Math.cos((2 * Math.PI / 365) * (n + 10));
}

// Outline of the night side for a Sun at dial angle `sunDeg` and declination `decl`.
function nightPath(sunDeg, decl) {
  if (Math.abs(decl) < 0.2) decl = decl < 0 ? -0.2 : 0.2;
  const t = Math.tan(decl * RAD);
  let d = '';
  for (let a = 0; a < 360; a += 3) {
    const lat = Math.atan(-Math.cos(a * RAD) / t) / RAD; // terminator latitude, `a` degrees from the Sun's meridian
    const [x, y] = pt((90 - lat) / (90 - EARTH_LAT_MIN) * R_EARTH, sunDeg + a);
    d += `${a ? 'L' : 'M'}${f2(x)} ${f2(y)}`;
  }
  d += 'Z';
  // In northern winter the night is the side of the curve holding the pole; in summer, the other side.
  return decl < 0 ? d : `M-400-400H400V400H-400Z${d}`;
}

function arcPath(r, from, to) {
  let sweep = ((to - from) % 1 + 1) % 1;
  if (sweep === 0) sweep = 0.9999;
  const [x0, y0] = pt(r, from * 360), [x1, y1] = pt(r, (from + sweep) * 360);
  return `M${f2(x0)} ${f2(y0)}A${r} ${r} 0 ${sweep > 0.5 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}`;
}

let uid = 0;

/**
 * Build a dial inside an <svg>. Returns { update }.
 * update({ frac, decl, day, yearLength, youLon, arcs, marks, label })
 */
export function createDial(svg) {
  const id = `dial${++uid}`;
  svg.setAttribute('viewBox', '-201 -201 402 402');
  svg.classList.add('dial');
  svg.setAttribute('role', 'img');
  svg.replaceChildren();

  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id: `${id}c` }, defs);
  el('circle', { r: R_EARTH }, clip);

  // Earth
  const earth = el('g', { 'clip-path': `url(#${id}c)` }, svg);
  el('circle', { class: 'sea', r: R_EARTH }, earth);
  el('path', { class: 'land', d: LAND, transform: `scale(${K})` }, earth);
  const night = el('path', { class: 'night', 'fill-rule': 'evenodd' }, earth);
  el('circle', { class: 'rim', r: R_EARTH }, svg);

  // The day: a hundred ticks, ten numerals.
  const ticks = el('g', { 'aria-hidden': 'true' }, svg);
  for (let i = 0; i < 100; i++) {
    const major = i % 10 === 0;
    el('line', { class: `tick ${major ? 'major' : 'minor'}`, ...radial(major ? R_TICK0 : R_TICK0 + 5, major ? R_TICK1 + 2 : R_TICK1, i * 3.6) }, ticks);
    if (major) {
      const [x, y] = pt(R_NUM, i * 3.6);
      el('text', { class: 'num', x: f2(x), y: f2(y) }, ticks).textContent = `.${i / 10}`;
    }
  }
  const zx = pt(R_ARC, 0);
  el('path', { class: 'zero', d: `M${zx[0] - 3.4} ${zx[1] - 3}h6.8l-3.4 6z` }, ticks);

  const yearRing = el('g', { 'aria-hidden': 'true' }, svg);
  const arcs = el('g', { 'aria-hidden': 'true' }, svg);
  const you = el('g', { class: 'you', 'aria-hidden': 'true' }, svg);

  // The hand
  const hand = el('g', { class: 'hand', 'aria-hidden': 'true' }, svg);
  el('line', { x1: 0, y1: 0, x2: 0, y2: -(R_TICK1 - 6) }, hand);
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = pt(6.6, i * 45), [x1, y1] = pt(9.4, i * 45);
    el('line', { class: 'ray', x1: f2(x0), y1: f2(y0 - R_TICK1 + 0.5), x2: f2(x1), y2: f2(y1 - R_TICK1 + 0.5) }, hand);
  }
  el('circle', { class: 'sun', cx: 0, cy: -(R_TICK1 - 0.5), r: 4.6 }, hand);
  el('circle', { class: 'hub', r: 2.6 }, svg);

  let ringKey = '';
  let turns = null;
  let settled = false;

  function drawYear(day, yearLength) {
    const key = `${day}/${yearLength}`;
    if (key === ringKey) return;
    ringKey = key;
    yearRing.replaceChildren();
    const long = yearLength > 364;
    const GAP = 3, LEAP_GAP = 3; // empty slots at the top, and before the leap week
    const slots = yearLength + GAP + (long ? LEAP_GAP : 0);
    for (let d = 0; d < yearLength; d++) {
      const deg = 360 * (d + GAP / 2 + 0.5 + (d >= 364 ? LEAP_GAP : 0)) / slots;
      const q = d % 91 === 0 && d < 364, wk = d % 7 === 0;
      let cls = 'yd';
      if (d < day) cls += ' done';
      if (wk) cls += ' wk';
      if (d >= 364) cls += ' leap';
      if (d === day) cls += ' today';
      const inner = d === day ? R_YEAR0 - 5 : q ? R_YEAR0 - 5 : wk ? R_YEAR0 - 1.5 : R_YEAR0 + 2;
      el('line', { class: cls, ...radial(inner, d === day ? R_YEAR1 + 2 : R_YEAR1, deg) }, yearRing);
    }
  }

  function update(s) {
    if (s.yearLength) drawYear(s.day, s.yearLength);
    if (typeof s.frac === 'number') {
      const deg = s.frac * 360;
      if (turns === null) turns = 0;
      else {
        // keep the hand moving forwards across the top of the dial
        const prev = ((turns % 360) + 360) % 360;
        let step = deg - prev;
        if (step < -180) step += 360; else if (step > 180) step -= 360;
        turns += step;
      }
      if (!settled) {
        hand.style.transform = 'rotate(0deg)';
        turns = deg;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          hand.style.transform = `rotate(${f2(turns)}deg)`;
          setTimeout(() => svg.classList.add('settled'), 1000);
        }));
        settled = true;
      } else {
        hand.style.transform = `rotate(${f2(turns)}deg)`;
      }
      night.setAttribute('d', nightPath(deg, s.decl ?? 0));
    }
    if ('youLon' in s) {
      you.replaceChildren();
      if (typeof s.youLon === 'number') {
        const [x, y] = pt(R_EARTH, fracOfLongitude(s.youLon) * 360);
        el('circle', { cx: f2(x), cy: f2(y), r: 4.2 }, you);
      }
    }
    if (s.arcs) {
      arcs.replaceChildren();
      for (const a of s.arcs) el('path', { class: `arc ${a.kind}`, d: arcPath(R_ARC, a.from, a.to) }, arcs);
      for (const m of s.marks || []) {
        const g = el('g', { class: 'mark' }, arcs);
        const [x, y] = pt(R_ARC, m.at * 360);
        el('circle', { cx: f2(x), cy: f2(y), r: 2.1 }, g);
      }
    }
    if (s.label) svg.setAttribute('aria-label', s.label);
  }

  return { update };
}
