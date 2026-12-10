// Shared by every page: the ticking mark in the header, the theme switch, copy buttons,
// time-zone helpers, and the offline cache.
import * as emt from './emt.js';

export { emt };

/** The current instant in nanoseconds (the platform clock has millisecond resolution). */
export const nowNs = () => emt.fromUnixMs(Date.now());

const TICK_MS = 864; // one hundred-thousandth of a day
const listeners = new Set();
let timer = 0;
function fire() {
  const ns = nowNs();
  for (const fn of listeners) fn(ns);
  const ms = Date.now();
  timer = setTimeout(fire, (Math.floor(ms / TICK_MS) + 1) * TICK_MS - ms + 2);
}
/** Call fn(ns) now and every time the fifth digit of the day changes. */
export function onTick(fn) {
  listeners.add(fn);
  fn(nowNs());
  if (!timer) timer = setTimeout(fire, TICK_MS - (Date.now() % TICK_MS) + 2);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && listeners.size) { clearTimeout(timer); fire(); }
});

/** Milliday digits of an instant, e.g. '534'. */
export const millidays = (ns) => emt.formatClock(ns, 3).slice(1);

/**
 * Put a time of day into an element as it is written, with the spoken form (SPEC §3) for screen
 * readers: the written text is hidden from them and "five thirty-four E M T" is read instead.
 * `data-value` keeps the written form for the copy buttons.
 */
export function setTime(el, text, milli) {
  if (el.dataset.value === text) return;
  el.dataset.value = text;
  const seen = document.createElement('span');
  seen.setAttribute('aria-hidden', 'true');
  seen.textContent = text;
  const said = document.createElement('span');
  said.className = 'vh';
  said.textContent = emt.spoken(milli);
  el.replaceChildren(seen, said);
}

/** A <time> element holding a stamp. Stamps are never links (SPEC §4). */
export function setStamp(timeEl, ns, precision = 3) {
  const code = timeEl.querySelector('code') || timeEl;
  code.textContent = emt.formatStamp(ns, precision);
  const d = emt.toDate(ns);
  if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() > 0 && d.getUTCFullYear() < 10000) {
    timeEl.setAttribute('datetime', d.toISOString());
  } else timeEl.removeAttribute('datetime');
}

// ---------- time zones ----------

/** Offset from UTC in minutes of an IANA zone at a Date (positive = east). */
export function tzOffsetMin(zone, date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(date);
  const o = {};
  for (const p of parts) if (p.type !== 'literal') o[p.type] = Number(p.value);
  const asUtc = Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

export function localZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export function allZones() {
  let z = [];
  try { z = Intl.supportedValuesOf('timeZone'); } catch { /* older browsers */ }
  const mine = localZone();
  if (!z.includes(mine)) z = [mine, ...z];
  if (!z.includes('UTC')) z = [...z, 'UTC'];
  return z;
}

export function fmtOffset(min) {
  if (min === 0) return 'UTC';
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
}

/** The two offsets a zone uses in a year: { standard, summer } in minutes (equal if no summer time). */
export function zoneOffsets(zone, year) {
  const a = tzOffsetMin(zone, new Date(Date.UTC(year, 0, 1, 12)));
  const b = tzOffsetMin(zone, new Date(Date.UTC(year, 6, 1, 12)));
  return { standard: Math.min(a, b), summer: Math.max(a, b) };
}

const clockFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
/** Minutes after midnight -> the visitor's usual way of writing a clock time. */
export function fmtClockMinutes(min) {
  min = ((min % 1440) + 1440) % 1440;
  return clockFmt.format(new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60), min % 60)));
}

// ---------- header mark, theme, copy ----------

const brand = document.querySelector('.brand-face');
if (brand) {
  onTick((ns) => {
    const t = emt.formatClock(ns, 3);
    if (brand.textContent !== t) {
      brand.textContent = t;
      brand.parentElement.setAttribute('aria-label', `Earth Metric Time, home. Now ${emt.spoken(t.slice(1))}`);
    }
  });
}

const root = document.documentElement;
const toggle = document.querySelector('.theme-toggle');
function currentTheme() {
  return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function paintToggle() {
  if (!toggle) return;
  const next = currentTheme() === 'dark' ? 'Day' : 'Night';
  toggle.textContent = next;
  toggle.setAttribute('aria-label', `Switch to ${next === 'Day' ? 'light' : 'dark'} theme`);
}
if (toggle) {
  toggle.hidden = false;
  paintToggle();
  toggle.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    paintToggle();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintToggle);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* nothing more to try */ }
    ta.remove();
    return ok;
  }
}
const live = document.getElementById('announce');
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-copy]');
  if (!btn) return;
  const src = document.getElementById(btn.dataset.copy);
  const text = src ? (src.dataset.value ?? src.textContent).trim() : '';
  if (!text) return;
  const ok = await copyText(text);
  if (live) live.textContent = ok ? `Copied ${text}` : 'Could not copy';
  if (ok) {
    btn.dataset.copied = '';
    setTimeout(() => delete btn.dataset.copied, 1400);
  }
});

// ---------- offline ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
