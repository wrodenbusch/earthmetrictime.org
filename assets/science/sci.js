// Small helpers shared by the science pages.
const NS = 'http://www.w3.org/2000/svg';

/** An SVG element with attributes and optional text. */
export function el(name, attrs = {}, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A duration in seconds, in words a person would use. */
export function human(s) {
  const a = Math.abs(s);
  const fmt = (v, unit) => `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v).toLocaleString('en-US')} ${unit}${v >= 1 && v < 1.05 ? '' : 's'}`;
  if (a < 1e-9) return fmt(a * 1e12, 'picosecond');
  if (a < 1e-6) return fmt(a * 1e9, 'nanosecond');
  if (a < 1e-3) return fmt(a * 1e6, 'microsecond');
  if (a < 1) return fmt(a * 1e3, 'millisecond');
  if (a < 120) return fmt(a, 'second');
  if (a < 7200) return fmt(a / 60, 'minute');
  if (a < 172800) return fmt(a / 3600, 'hour');
  if (a < 3 * 31557600) return fmt(a / 86400, 'day');
  return fmt(a / 31557600, 'year');
}

/** 9.19 billion, 429 trillion … */
export function fmtSI(n) {
  const units = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  for (const [v, w] of units) if (n >= v) return `${(n / v).toPrecision(3)} ${w}`;
  return n.toPrecision(3);
}
