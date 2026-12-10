// The timeline page: the era rail, and four small toys. Everything here is an enhancement — the page
// reads in full without it, with example values already in the tables.
import { emt, onTick, tzOffsetMin } from './common.js';
import { LAND, EARTH_R } from './earth.js';
import { declination, readings, sunTimes, sunGap, clock24, calendars, unixDay } from './time-calc.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (name, attrs = {}, parent) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const announce = (t) => { const a = $('#announce'); if (a) a.textContent = t; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('js');

// ---------- the rail: which era is on screen ----------
{
  const links = new Map($$('.tl-rail a').map((a) => [a.getAttribute('href').slice(1), a]));
  const thread = $('.tl-thread-fill');
  const scenes = $$('.scene');
  if ('IntersectionObserver' in window && scenes.length) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        for (const a of links.values()) a.removeAttribute('aria-current');
        links.get(e.target.id)?.setAttribute('aria-current', 'step');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    scenes.forEach((s) => io.observe(s));
  }
  // The gold thread down the page fills as you read, like the ring at the end.
  const list = $('.tl-scenes');
  if (thread && list) {
    let raf = 0;
    const paint = () => {
      raf = 0;
      const r = list.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / r.height));
      thread.style.transform = `scaleY(${f.toFixed(4)})`;
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
    addEventListener('resize', paint);
    paint();
  }
}

// ---------- toy 1: one moment, ten clocks ----------
{
  const root = $('#clocks');
  if (root) {
    const PLACES = {
      rome: { name: 'Rome', lat: 41.9, lon: 12.5, zone: 'Europe/Rome' },
      luxor: { name: 'Luxor (old Thebes)', lat: 25.7, lon: 32.65, zone: 'Africa/Cairo' },
      istanbul: { name: 'Istanbul', lat: 41.01, lon: 28.98, zone: 'Europe/Istanbul' },
      paris: { name: 'Paris', lat: 48.86, lon: 2.35, zone: 'Europe/Paris' },
      addis: { name: 'Addis Ababa', lat: 9.03, lon: 38.74, zone: 'Africa/Addis_Ababa' },
      beijing: { name: 'Beijing', lat: 39.9, lon: 116.4, zone: 'Asia/Shanghai' },
      chicago: { name: 'Chicago', lat: 41.88, lon: -87.63, zone: 'America/Chicago' },
    };
    const place = $('#clk-place'), slider = $('#clk-time'), out = $('#clk-time-out'), bar = $('#clk-bar');
    const seasonBtns = $$('[data-season]', root);
    let season = 'today';
    const dayFor = () => {
      const y = new Date().getUTCFullYear();
      return { today: Math.floor(Date.now() / 86400000), winter: unixDay(y, 12, 21), equinox: unixDay(y, 3, 20), summer: unixDay(y, 6, 21) }[season];
    };
    const fmtH = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')}`;
    function draw() {
      const p = PLACES[place.value];
      const ud = dayFor();
      const decl = declination(ud);
      const lmt = Number(slider.value) / 60;
      const utcH = lmt - p.lon / 15;
      const instant = new Date((ud * 86400 + utcH * 3600) * 1000);
      const utcSec = ((instant.getTime() / 1000) % 86400 + 86400) % 86400;
      const zoneMin = ((instant.getUTCHours() * 60 + instant.getUTCMinutes() + tzOffsetMin(p.zone, instant)) % 1440 + 1440) % 1440;
      const r = readings({ lmt, utcSec, zoneMin, lat: p.lat, decl });
      for (const [k, v] of Object.entries(r)) {
        const row = root.querySelector(`[data-clock="${k}"]`);
        if (!row) continue;
        row.querySelector('.v').textContent = v.value;
        row.querySelector('.n').textContent = v.note;
      }
      const sun = sunTimes(p.lat, decl);
      out.textContent = `${fmtH(lmt)} sun time in ${p.name}`;
      slider.setAttribute('aria-valuetext', `${fmtH(lmt)} sun time in ${p.name}${sun ? (lmt >= sun.rise && lmt < sun.set ? ', daylight' : ', dark') : ''}`);
      if (sun) {
        const a = (sun.rise / 24 * 100).toFixed(2), b = (sun.set / 24 * 100).toFixed(2);
        bar.style.setProperty('--rise', a + '%');
        bar.style.setProperty('--set', b + '%');
        $('#clk-daylen').textContent = `${Math.floor(sun.dayLength)} h ${Math.round((sun.dayLength % 1) * 60)} min of daylight`;
      }
    }
    place.addEventListener('change', draw);
    slider.addEventListener('input', draw);
    for (const b of seasonBtns) b.addEventListener('click', () => {
      season = b.dataset.season;
      seasonBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
      announce(`${b.textContent}: ${$('#clk-daylen').textContent}`);
    });
    $('#clk-now').addEventListener('click', () => {
      const p = PLACES[place.value];
      const now = new Date();
      const lmt = ((now.getUTCHours() + now.getUTCMinutes() / 60 + p.lon / 15) % 24 + 24) % 24;
      slider.value = Math.floor(lmt * 60);
      season = 'today';
      seasonBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.season === 'today')));
      draw();
    });
    root.classList.add('live');
    draw();
  }
}

// ---------- toy 2: noon moves with you ----------
{
  const root = $('#noon');
  if (root) {
    const svg = $('#noon-disc'), slider = $('#noon-time'), out = $('#noon-time-out');
    const towns = $$('[data-lon]', root).map((tr) => ({ tr, lon: Number(tr.dataset.lon), zone: Number(tr.dataset.zone), name: tr.querySelector('th').textContent, gloss: tr.querySelector('.g').textContent }));
    const modeBtns = $$('[data-mode]', root);
    let mode = 'sun';
    const R = 100, K = R / EARTH_R;
    svg.setAttribute('viewBox', '-118 -118 236 236');
    svgEl('circle', { r: R, class: 'sea' }, svg);
    svgEl('path', { d: LAND, class: 'land', transform: `scale(${K})` }, svg);
    // Night: the half of the Earth turned away from the Sun (drawn as at an equinox).
    const night = svgEl('path', { d: `M ${-R} 0 A ${R} ${R} 0 0 0 ${R} 0 Z`, class: 'night' }, svg);
    svgEl('circle', { r: R, class: 'rim' }, svg);
    // Longitude λ sits at the dial angle where the mean Sun is at noon there (180° at the top).
    const ang = (lon) => (((180 - lon) % 360) + 360) % 360;
    const pt = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];
    const dots = towns.filter((t) => t.tr.dataset.dot !== 'no').map((t) => {
      const [x, y] = pt(R * 0.62, ang(t.lon));
      const c = svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.6, class: 'town' }, svg);
      svgEl('title', {}, c).textContent = t.name;
      return c;
    });
    const hand = svgEl('g', { class: 'sunhand' }, svg);
    svgEl('line', { x1: 0, y1: 0, x2: 0, y2: -R - 4 }, hand);
    svgEl('circle', { cx: 0, cy: -R - 10, r: 6, class: 'sun' }, hand);
    svgEl('circle', { r: 3, class: 'hub' }, svg);

    function draw() {
      const f = Number(slider.value) / 1440; // fraction of the UTC day
      hand.setAttribute('transform', `rotate(${(f * 360).toFixed(2)})`);
      night.setAttribute('transform', `rotate(${(f * 360).toFixed(2)})`);
      const utcMin = f * 1440;
      out.textContent = `${clock24(utcMin)} at Greenwich`;
      const stamp = '.' + String(Math.floor(f * 1000)).padStart(3, '0');
      slider.setAttribute('aria-valuetext', `${clock24(utcMin)} at Greenwich, ${emt.spoken(stamp.slice(1))}`);
      for (const t of towns) {
        const v = t.tr.querySelector('.v'), g = t.tr.querySelector('.g');
        if (mode === 'sun') { v.textContent = clock24(utcMin + t.lon * 4); g.textContent = t.gloss; }
        else if (mode === 'zone') { v.textContent = clock24(utcMin + t.zone); g.textContent = sunGap(t.lon, t.zone); }
        else { v.textContent = stamp; g.textContent = t.gloss; }
      }
    }
    for (const b of modeBtns) b.addEventListener('click', () => {
      mode = b.dataset.mode;
      modeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      root.dataset.mode = mode;
      draw();
      announce(b.dataset.say);
    });
    slider.addEventListener('input', draw);
    // Drag the Sun round the dial.
    const setFromPointer = (e) => {
      const r = svg.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      const deg = ((Math.atan2(x, -y) * 180 / Math.PI) + 360) % 360;
      slider.value = Math.round(deg / 360 * 1440) % 1440;
      draw();
    };
    svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); setFromPointer(e); });
    svg.addEventListener('pointermove', (e) => { if (svg.hasPointerCapture(e.pointerId)) setFromPointer(e); });
    const now = new Date();
    slider.value = now.getUTCHours() * 60 + now.getUTCMinutes();
    root.classList.add('live');
    draw();
    void dots;
  }
}

// ---------- toy 3: one year, six calendars ----------
{
  const root = $('#cals');
  if (root) {
    const year = Number(root.dataset.year);
    const cals = calendars(year);
    const lo = Math.min(...cals.map((c) => c.start));
    const hi = Math.max(...cals.map((c) => c.start + c.segments.reduce((s, x) => s + x.len, 0)));
    const span = hi - lo;
    const slider = $('#cal-day'), out = $('#cal-day-out');
    slider.min = lo; slider.max = hi - 1;
    const today = Math.floor(Date.now() / 86400000);
    slider.value = today >= lo && today < hi ? today : unixDay(year, 1, 1);
    const ribbons = $('#cal-ribbons');
    const W = 1000, H = 18;
    for (const c of cals) {
      const row = root.querySelector(`[data-cal="${c.id}"]`);
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', class: 'ribbon', 'aria-hidden': 'true' });
      let at = c.start - lo, i = 0;
      for (const s of c.segments) {
        const x = at / span * W, w = s.len / span * W;
        svgEl('rect', { x: x.toFixed(2), y: 2, width: Math.max(w - 0.8, 0.8).toFixed(2), height: H - 4, class: `seg ${s.kind}${s.kind === 'm' && i % 2 ? ' alt' : ''}` }, svg);
        if (s.kind === 'm') i++;
        at += s.len;
      }
      svgEl('line', { x1: 0, x2: 0, y1: 0, y2: H, class: 'cursor' }, svg);
      row.querySelector('.rib').appendChild(svg);
    }
    ribbons.classList.add('live');
    function draw() {
      const ud = Number(slider.value);
      const x = ((ud - lo + 0.5) / span * W).toFixed(2);
      $$('.ribbon .cursor', root).forEach((l) => { l.setAttribute('x1', x); l.setAttribute('x2', x); });
      for (const c of cals) {
        const cell = root.querySelector(`[data-cal="${c.id}"] .say`);
        const r = c.read(ud);
        if (r && typeof r === 'object') {
          cell.innerHTML = '';
          const code = document.createElement('code'); code.textContent = r.stamp;
          cell.append(code, ' ', r.text);
        } else cell.textContent = r || 'not in this calendar’s year';
        cell.classList.toggle('off', !r);
      }
      const g = cals[0].read(ud) || new Date(ud * 86400000).toUTCString().slice(0, 16);
      out.textContent = g;
      slider.setAttribute('aria-valuetext', g);
    }
    slider.addEventListener('input', draw);
    for (const b of $$('[data-jump]', root)) b.addEventListener('click', () => {
      const j = b.dataset.jump;
      slider.value = j === 'today' ? Math.min(Math.max(today, lo), hi - 1) : j === 'last' ? unixDay(year, 12, 31) : j === 'first' ? unixDay(year, 1, 1) : unixDay(year, 12, 30);
      draw();
      announce(out.textContent);
    });
    draw();
  }
}

// ---------- Samoa: go to sleep on Thursday ----------
{
  const btn = $('#samoa-sleep');
  if (btn) {
    const strip = $('#samoa');
    btn.hidden = false;
    strip.classList.add('before');
    btn.addEventListener('click', () => {
      const asleep = strip.classList.toggle('before');
      btn.textContent = asleep ? 'Go to sleep on Thursday night' : 'Show the week as it was meant to be';
      announce(asleep ? 'Friday 30 December is back in the week.' : 'You wake on Saturday 31 December. There was no Friday.');
    });
  }
}

// ---------- the clock at the end ----------
{
  const el = $('#tl-now');
  if (el) onTick((ns) => {
    const t = emt.formatClock(ns, 3);
    if (el.dataset.value !== t) {
      el.dataset.value = t;
      el.querySelector('[aria-hidden]').textContent = t;
      el.querySelector('.vh').textContent = emt.spoken(t.slice(1));
      $('#ring-now .fill')?.setAttribute('stroke-dasharray', `${Number(t.slice(1))} 1000`);
    }
  });
}
void reduced;
