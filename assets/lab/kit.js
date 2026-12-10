// Small helpers shared by the lab's experiments: SVG building, dragging with pointer and
// keyboard, and number formatting. Every EMT value comes from ../emt.js, never from here.

export const NS = 'http://www.w3.org/2000/svg';
export const RAD = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const pad = (n, w = 2) => String(n).padStart(w, '0');
export const f2 = (n) => Math.round(n * 100) / 100;

/** Create an SVG element with attributes, optionally appended to a parent. */
export function svgEl(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

/** Pointer position in an SVG's user coordinates. */
export function svgPoint(svg, evt) {
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX; pt.y = evt.clientY;
  const m = svg.getScreenCTM();
  return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
}

/**
 * Make an element draggable by pointer (reports SVG coordinates) and steerable by keyboard.
 * `onDrag({x, y})` is called while dragging; `onKey(step)` with −1/+1 for arrow keys
 * (×10 with Shift, or PageUp/PageDown), and with 'home'/'end' for Home and End.
 * The element should have tabindex="0", role="slider" and aria-* set by the caller.
 */
export function draggable(el, svg, { onDrag, onKey, onEnd } = {}) {
  let dragging = false;
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    el.setPointerCapture(e.pointerId);
    e.preventDefault();
    onDrag?.(svgPoint(svg, e));
  });
  el.addEventListener('pointermove', (e) => { if (dragging) onDrag?.(svgPoint(svg, e)); });
  const stop = (e) => { if (!dragging) return; dragging = false; try { el.releasePointerCapture(e.pointerId); } catch { /* gone */ } onEnd?.(); };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  if (onKey) {
    el.addEventListener('keydown', (e) => {
      const big = e.shiftKey ? 10 : 1;
      const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (k) { onKey(k * (Math.abs(k) === 10 ? 1 : big)); e.preventDefault(); }
      else if (e.key === 'Home') { onKey('home'); e.preventDefault(); }
      else if (e.key === 'End') { onKey('end'); e.preventDefault(); }
    });
  }
}

/** Minutes after midnight as H:MM or HH:MM:SS (24-hour). */
export function hms(minutes, seconds = false) {
  const s = Math.round(mod(minutes, 1440) * 60) % 86400;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return seconds ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(h)}:${pad(m)}`;
}

/** A signed duration in minutes as "+12 min 30 s". */
export function signedMinutes(min) {
  const sign = min < 0 ? '−' : '+';
  const s = Math.round(Math.abs(min) * 60);
  const m = Math.floor(s / 60), r = s % 60;
  return `${sign}${m} min${r ? ` ${pad(r)} s` : ''}`;
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Say something to screen readers through the page's polite live region. */
export function announce(text) {
  const live = document.getElementById('announce');
  if (live) live.textContent = text;
}
