// /science/second/: the slowed-down caesium wave, the fountain stepper, the Ramsey fringes,
// and the clock-accuracy chart drawn from the table beside it.
import '../common.js';
import { el, reduceMotion, human, fmtSI } from './sci.js';

const CS = 9192631770;

// ---------- 1. slow the wave down ----------
{
  const box = document.getElementById('wave-toy');
  const cv = document.getElementById('wave');
  const slider = document.getElementById('slow');
  if (box && cv && slider) {
    box.dataset.ready = '';
    const ctx = cv.getContext('2d');
    const $ = (id) => document.getElementById(id);
    let phase = 0, count = 0, last = performance.now(), raf = 0;
    const factor = () => Math.pow(CS, Number(slider.value) / 1000); // slow-down factor
    const freq = () => CS / factor();                                // oscillations per (screen) second
    function draw() {
      const w = cv.clientWidth, h = Math.round(w * 0.32);
      const dpr = devicePixelRatio || 1;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cs = getComputedStyle(document.documentElement);
      const ink = cs.getPropertyValue('--ink').trim(), accent = cs.getPropertyValue('--accent').trim(), line = cs.getPropertyValue('--line').trim();
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      const f = freq();
      const cycles = f * 2; // the strip shows two seconds of screen time
      const amp = h * 0.38;
      if (cycles > 90) {
        // Too fast for any screen: draw the envelope the eye would see.
        ctx.fillStyle = accent; ctx.globalAlpha = 0.28;
        ctx.fillRect(0, h / 2 - amp, w, amp * 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = ink; ctx.font = '13px ' + cs.getPropertyValue('--serif');
        ctx.textAlign = 'center';
        ctx.fillText('a blur: far too fast to draw', w / 2, h / 2 + 4);
      } else {
        ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath();
        for (let x = 0; x <= w; x += 1) {
          const y = h / 2 - amp * Math.sin(2 * Math.PI * (cycles * x / w) - phase);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
    function readouts() {
      const f = freq(), k = factor();
      $('w-freq').textContent = f >= 1e6 ? `${fmtSI(f)} a second` : `${f < 10 ? f.toFixed(2) : Math.round(f).toLocaleString('en-US')} a second`;
      $('w-slow').textContent = k < 1.5 ? 'real speed' : `${human(k)}`;
      $('w-say').textContent = k < 1.5
        ? 'At real speed the wave oscillates over nine billion times a second. Drag the slider to slow it down.'
        : f > 1.02 ? `At this speed one real second would last ${human(k)}.`
          : 'Now the wave oscillates once a second: one real second would take 291 years to watch. Count 9 192 631 770 of these and one second has passed.';
    }
    function tick(t) {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const f = freq();
      phase = (phase + 2 * Math.PI * f * dt) % (2 * Math.PI * 1e6);
      count += f * dt;
      $('w-count').textContent = count < 1e15 ? Math.floor(count).toLocaleString('en-US') : count.toExponential(3);
      draw();
      raf = requestAnimationFrame(tick);
    }
    slider.addEventListener('input', () => { count = 0; readouts(); draw(); });
    addEventListener('resize', draw);
    readouts(); draw();
    if (!reduceMotion()) raf = requestAnimationFrame(tick);
    else $('w-count').textContent = 'paused (reduced motion)';
  }
}

// ---------- 2. the fountain, step by step ----------
{
  const fig = document.getElementById('fountain-fig');
  const steps = document.querySelectorAll('#fountain-steps [data-step]');
  const text = document.getElementById('fountain-text');
  if (fig && steps.length) {
    fig.closest('.toy').dataset.ready = '';
    const W = 320, H = 300;
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // tube, cavity, lasers, detector
    const g = el('g', {});
    g.append(
      el('rect', { x: 130, y: 20, width: 60, height: 250, rx: 6, class: 'hair-ink', 'stroke-width': 1.2 }),
      el('rect', { x: 118, y: 150, width: 84, height: 26, rx: 3, class: 'ink', 'stroke-width': 1.2 }),
      el('text', { x: 210, y: 167, class: 'serif' }, 'microwave cavity'),
      el('text', { x: 232, y: 246, class: 'serif' }, 'trap'),
      el('text', { x: 18, y: 222, class: 'serif' }, 'detection'),
      el('line', { x1: 80, y1: 218, x2: 128, y2: 218, class: 'muted-ink', 'stroke-dasharray': '3 3' }),
    );
    const beams = el('g', { class: 'beams' });
    for (const [x1, y1, x2, y2] of [[60, 255, 260, 255], [100, 290, 220, 220], [100, 220, 220, 290]]) {
      beams.append(el('line', { x1, y1, x2, y2, class: 'amber-ink', 'stroke-width': 3, opacity: 0.7 }));
    }
    const cloud = el('g', {});
    const dots = [];
    for (let i = 0; i < 26; i++) {
      const c = el('circle', { r: 2.2, class: 'accent-fill' });
      dots.push([c, (Math.sin(i * 12.9898) * 43758.5453) % 1, (Math.sin(i * 78.233) * 12345.678) % 1]);
      cloud.append(c);
    }
    const arrow = el('path', { d: '', class: 'accent-ink', 'stroke-width': 1.4 });
    const wave = el('path', { d: 'M122 163 q5 -8 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0', class: 'accent-ink', 'stroke-width': 1.2 });
    const glow = el('circle', { cx: 160, cy: 218, r: 16, class: 'amber-fill', opacity: 0.55 });
    fig.append(g, beams, wave, glow, cloud, arrow);
    const STATES = [
      { y: 255, spread: 14, beams: 1, wave: 0, glow: 0, arrow: '' },
      { y: 120, spread: 9, beams: 0, wave: 0, glow: 0, arrow: 'M160 240 L160 200 M154 208 L160 198 L166 208' },
      { y: 60, spread: 11, beams: 0, wave: 1, glow: 0, arrow: '' },
      { y: 218, spread: 14, beams: 0, wave: 0, glow: 1, arrow: '' },
    ];
    function show(n) {
      const s = STATES[n];
      steps.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
      dots.forEach(([c, a, b]) => { c.setAttribute('cx', 160 + a * s.spread * 2); c.setAttribute('cy', s.y + b * s.spread); });
      beams.setAttribute('opacity', s.beams);
      wave.setAttribute('opacity', s.wave ? 1 : 0.15);
      glow.setAttribute('opacity', s.glow ? 0.55 : 0);
      arrow.setAttribute('d', s.arrow);
      document.querySelectorAll('#fountain-texts > p').forEach((p, i) => { p.hidden = i !== n; });
    }
    steps.forEach((b, i) => b.addEventListener('click', () => show(i)));
    document.querySelectorAll('#fountain-texts > p').forEach((p) => { p.hidden = true; });
    if (text) text.hidden = true;
    show(0);
  }
}

// ---------- 3. Ramsey fringes ----------
{
  const fig = document.getElementById('ramsey');
  const slider = document.getElementById('detune');
  if (fig && slider) {
    fig.closest('.toy').dataset.ready = '';
    const T = 1;            // seconds between the two passes through the cavity (about 1 s in NIST-F1)
    const W = 600, H = 220, L = 40, R = 16, Tp = 16, B = 40;
    const X = (d) => L + (d + 3) / 6 * (W - L - R);
    const Y = (p) => Tp + (1 - p) * (H - Tp - B);
    // Ramsey pattern for two short pi/2 pulses: an envelope set by the pulse length,
    // fringes of spacing 1/T set by the time between them.
    // (The pulse-length envelope, nearly flat over ±3 Hz for short pulses, is left out.)
    const P = (d) => 0.5 * (1 + Math.cos(2 * Math.PI * d * T));
    fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const axis = el('g', {});
    axis.append(el('line', { x1: L, y1: Y(0), x2: W - R, y2: Y(0), class: 'hair-ink' }));
    for (let d = -3; d <= 3; d++) {
      axis.append(el('line', { x1: X(d), y1: Y(0), x2: X(d), y2: Y(0) + 4, class: 'hair-ink' }));
      axis.append(el('text', { x: X(d), y: Y(0) + 17, 'text-anchor': 'middle' }, d === 0 ? '0' : (d > 0 ? '+' : '−') + Math.abs(d)));
    }
    axis.append(el('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle', class: 'serif' }, 'microwave frequency minus 9 192 631 770 Hz (hertz)'));
    axis.append(el('text', { x: 4, y: Y(1) + 4 }, '100%'), el('text', { x: 4, y: Y(0) + 4 }, '0%'));
    let d = '';
    for (let i = 0; i <= 600; i++) { const x = -3 + i / 100; d += `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(P(x)).toFixed(1)}`; }
    const curve = el('path', { d, class: 'ink', 'stroke-width': 1.6 });
    const mark = el('g', {});
    const vline = el('line', { y1: Tp, y2: Y(0), class: 'accent-ink', 'stroke-dasharray': '3 3' });
    const dot = el('circle', { r: 6, class: 'accent-fill' });
    mark.append(vline, dot);
    fig.append(axis, curve, mark);
    const $ = (id) => document.getElementById(id);
    function upd() {
      const det = Number(slider.value) / 100;
      const p = P(det);
      vline.setAttribute('x1', X(det)); vline.setAttribute('x2', X(det));
      dot.setAttribute('cx', X(det)); dot.setAttribute('cy', Y(p));
      $('r-det').textContent = `${det >= 0 ? '+' : '−'}${Math.abs(det).toFixed(2)} Hz`;
      $('r-frac').textContent = `${Math.round(p * 100)}%`;
      $('r-say').textContent = Math.abs(det) < 0.03
        ? 'On the central peak: nearly every atom has flipped. The clock’s electronics keep the microwaves here, and count their oscillations.'
        : Math.abs(det) > 0.9 && p > 0.9
          ? 'A side peak looks almost as good — the clock tells them apart by the slowly fading envelope, which this sketch leaves out.'
          : 'Off the peak, fewer atoms flip. A real clock works on the steep sides of the central peak, where a tiny frequency error makes the biggest change in the count, and balances the two sides.';
    }
    slider.addEventListener('input', upd);
    upd();
  }
}

// ---------- 4. accuracy through history, from the table ----------
{
  const table = document.getElementById('acc-table');
  const fig = document.getElementById('acc-chart');
  if (table && fig) {
    const rows = [...table.tBodies[0].rows].map((r) => ({
      year: r.cells[0].textContent.trim(), name: r.cells[1].textContent.trim(),
      v: Number(r.dataset.v), note: r.cells[2].textContent.trim(),
    }));
    const lo = -15, hi = 4; // log10 seconds per day
    fig.closest('.toy').dataset.ready = '';
    const draw = () => {
      fig.replaceChildren();
      const W = Math.max(300, Math.round(fig.getBoundingClientRect().width || 640));
      const narrow = W < 540;
      const rowH = narrow ? 40 : 34, Tp = 34, B = 10;
      const H = Tp + rows.length * rowH + B;
      const L = 12, R = 12;
      const X = (v) => L + (hi - Math.log10(v)) / (hi - lo) * (W - L - R);
      fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
      fig.setAttribute('height', H);
      const ticks = narrow
        ? [[1e2, '100 s'], [1e-3, '1 ms'], [1e-9, '1 ns'], [1e-15, '1 fs']]
        : [[1e3, '17 min'], [1, '1 second'], [1e-3, '1 ms'], [1e-6, '1 µs'], [1e-9, '1 ns'], [1e-12, '1 ps'], [1e-15, '1 fs']];
      for (const [v, lab] of ticks) {
        fig.append(el('line', { x1: X(v), x2: X(v), y1: Tp - 6, y2: H - B, class: 'hair-ink', 'stroke-width': 0.6 }));
        fig.append(el('text', { x: X(v), y: Tp - 12, 'text-anchor': 'middle' }, lab));
      }
      rows.forEach((r, i) => {
        const y = Tp + i * rowH + rowH / 2 + (narrow ? 8 : 4);
        const x = X(r.v);
        const g = el('g', { class: 'acc-row' });
        g.append(el('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'hair-ink', 'stroke-width': 0.4, 'stroke-dasharray': '1 3' }));
        g.append(el('circle', { cx: x, cy: y, r: 5.5, class: 'accent-fill' }));
        const right = x > W / 2;
        const t = narrow
          ? el('text', { x: L, y: y - 9, 'text-anchor': 'start', class: 'ink-text serif' })
          : el('text', { x: right ? x - 11 : x + 11, y: y + 4, 'text-anchor': right ? 'end' : 'start', class: 'ink-text serif' });
        t.textContent = `${r.year}  ${r.name}`;
        g.append(t, el('title', {}, `${r.year}, ${r.name}: ${r.note}`));
        fig.append(g);
      });
    };
    draw();
    addEventListener('load', draw);
    let lastW = fig.clientWidth;
    addEventListener('resize', () => { if (Math.abs(fig.clientWidth - lastW) > 20) { lastW = fig.clientWidth; draw(); } });
    fig.closest('.toy').dataset.ready = '';
  }
}
