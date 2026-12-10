// /science/scales/: the live board of time scales, the offsets diagram and the leap-second replay.
import { emt } from '../common.js';
import { el } from './sci.js';

const $ = (id) => document.getElementById(id);
const TAI_UTC = 37;          // s, since 2017-01-01 (IERS Bulletin C)
const TT_TAI = 32.184;       // s, by definition
const TAI_GPS = 19;          // s, by definition (GPS = TAI − 19 s)
const GPS_EPOCH = Date.UTC(1980, 0, 6); // 1980-01-06 00:00 UTC, when GPS time and UTC agreed

const pad = (n, w = 2) => String(n).padStart(w, '0');
const hms = (ms) => { // ms since the Unix epoch, read as a calendar clock with no leap seconds
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${Math.floor(d.getUTCMilliseconds() / 100)}`;
};

// ---------- 1. the live board ----------
{
  const board = $('board');
  if (board) {
    board.dataset.ready = '';
    const paint = () => {
      const now = Date.now(); // POSIX time in ms: UTC with every day 86 400 s long
      $('b-tai').textContent = hms(now + TAI_UTC * 1000);
      $('b-tt').textContent = hms(now + (TAI_UTC + TT_TAI) * 1000);
      $('b-gps').textContent = hms(now + (TAI_UTC - TAI_GPS) * 1000);
      const gpsSec = (now - GPS_EPOCH) / 1000 + (TAI_UTC - TAI_GPS);
      const week = Math.floor(gpsSec / 604800);
      $('b-gpsweek').textContent = `week ${week}, second ${Math.floor(gpsSec - week * 604800).toLocaleString('en-US')}`;
      $('b-utc').textContent = hms(now);
      $('b-posix').textContent = Math.floor(now / 1000).toString();
      const ns = emt.fromUnixMs(now);
      $('b-emt').textContent = emt.formatStamp(ns, 5);
    };
    paint();
    setInterval(paint, 100);
  }
}

// ---------- 2. the offsets, drawn to scale ----------
{
  const fig = $('offsets');
  if (fig) {
    fig.closest('.toy').dataset.ready = '';
    const pts = [['UT1', -0.14, 'below'], ['UTC', 0, 'above'], ['GPS', 18, 'above'], ['TAI', 37, 'below'], ['TT', 69.184, 'above']];
    const draw = () => {
      fig.replaceChildren();
      const W = Math.max(300, Math.round(fig.getBoundingClientRect().width || 600)), H = 150, L = 20, R = 24;
      const Xs = (s) => L + (s + 4) / 78 * (W - L - R);
      fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
      fig.setAttribute('height', H);
      fig.append(el('line', { x1: L, x2: W - R, y1: 75, y2: 75, class: 'ink' }));
      const step = W < 480 ? 20 : 10;
      for (let s = 0; s <= 70; s += step) {
        fig.append(el('line', { x1: Xs(s), x2: Xs(s), y1: 71, y2: 79, class: 'ink' }));
        fig.append(el('text', { x: Xs(s), y: 95, 'text-anchor': 'middle' }, s ? `+${s} s` : '0'));
      }
      for (const [name, s, where] of pts) {
        const x = Xs(s);
        fig.append(el('circle', { cx: x, cy: 75, r: name === 'UTC' ? 6 : 5, class: name === 'UTC' ? 'accent-fill' : 'ink-fill' }));
        fig.append(el('text', { x, y: where === 'above' ? 52 : 122, 'text-anchor': 'middle', class: name === 'UTC' ? 'accent-text' : 'ink-text' }, name));
        fig.append(el('line', { x1: x, x2: x, y1: where === 'above' ? 57 : 104, y2: where === 'above' ? 69 : 81, class: 'hair-ink' }));
      }
      fig.append(el('text', { x: W - R, y: 142, 'text-anchor': 'end', class: 'serif' }, 'seconds ahead of UTC →'));
    };
    draw();
    addEventListener('load', draw);
    let lastW = fig.clientWidth;
    addEventListener('resize', () => { if (Math.abs(fig.clientWidth - lastW) > 20) { lastW = fig.clientWidth; draw(); } });
  }
}

// ---------- 3. the leap second of 31 December 2016 ----------
{
  const slider = $('leap-t');
  if (slider) {
    slider.closest('.toy').dataset.ready = '';
    // Real elapsed seconds from 2016-12-31 23:59:58 UTC (= 2017-01-01 00:00:34 TAI).
    const TAI0 = Date.UTC(2017, 0, 1, 0, 0, 34); // TAI, written as a calendar reading
    const POSIX_MID = Date.UTC(2017, 0, 1) / 1000; // 1483228800
    function utcLabel(e) {
      // UTC readings: 23:59:58, 23:59:59, 23:59:60, then 00:00:00 …
      const s = Math.floor(e);
      const frac = (e - s).toFixed(2).slice(1);
      if (s < 2) return `2016-12-31 23:59:${58 + s}${frac}`;
      if (s === 2) return `2016-12-31 23:59:60${frac}`;
      return `2017-01-01 00:00:${pad(s - 3)}${frac}`;
    }
    function posixOf(e) {
      // A Linux-style clock: the second 23:59:59 is repeated (the kernel steps back at midnight).
      if (e < 2) return POSIX_MID - 2 + e;
      if (e < 3) return POSIX_MID - 1 + (e - 2);
      return POSIX_MID + (e - 3);
    }
    function smearOf(e) {
      // Google's linear smear, noon to noon UTC: 86 401 real seconds are counted as 86 400, so the
      // smeared clock never shows 23:59:60 and is half a second behind the old count at midnight.
      const sinceNoon = 43198 + e; // real seconds from 2016-12-31 12:00:00 UTC
      return POSIX_MID - 43200 + sinceNoon * 86400 / 86401;
    }
    function fmtPosix(p) { return p.toFixed(2); }
    function upd() {
      const e = Number(slider.value) / 100;
      $('l-tai').textContent = hms(TAI0 + e * 1000);
      $('l-utc').textContent = utcLabel(e);
      const p = posixOf(e);
      $('l-posix').textContent = fmtPosix(p);
      const sm = smearOf(e);
      $('l-smear').textContent = fmtPosix(sm);
      $('l-emt').textContent = emt.formatStamp(emt.fromUnixMs(Math.floor(p * 1000)), 5);
      $('l-emt-smear').textContent = emt.formatStamp(emt.fromUnixMs(Math.floor(sm * 1000)), 5);
      $('l-say').textContent = e < 2 ? 'Every clock counts normally.'
        : e < 3 ? 'The leap second itself. UTC reads 23:59:60, a reading no POSIX clock can hold: this one repeats 1483228799 instead, and Earth Metric Time, built on POSIX, repeats too. The smeared clock never repeats — it has been running slightly slow since noon.'
          : 'Midnight has passed. TAI never noticed; UTC is now 37 seconds behind it instead of 36.';
      slider.setAttribute('aria-valuetext', `UTC ${utcLabel(e)}`);
    }
    slider.addEventListener('input', upd);
    upd();
  }
}
