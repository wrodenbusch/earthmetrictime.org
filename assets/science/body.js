// /science/body/: where you sit in a time zone, and your chronotype against your schedule.
import { emt } from '../common.js';
import { el } from './sci.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const fmtClock = (min) => { min = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`; };
const fmtDur = (min) => { const a = Math.round(Math.abs(min)); return a < 60 ? `${a} min` : `${Math.floor(a / 60)} h ${pad(a % 60)} min`; };
const milli = (fracOfDay) => String(Math.floor((((fracOfDay % 1) + 1) % 1) * 1000)).padStart(3, '0');
function setEmt(elm, utcMin) {
  const m = milli(utcMin / 1440);
  elm.replaceChildren();
  const seen = document.createElement('span'); seen.setAttribute('aria-hidden', 'true'); seen.textContent = `${m}emt`;
  const said = document.createElement('span'); said.className = 'vh'; said.textContent = emt.spoken(m);
  elm.append(seen, said);
}

// NOAA's approximations (Spencer 1971): equation of time and declination, then the sunrise
// hour angle with the standard 0.833° allowance for refraction and the Sun's radius.
function sun(doy) {
  const g = (2 * Math.PI / 365) * (doy - 1);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return { eot, dec };
}
function riseSet(doy, lat, lon) { // minutes after 00:00 UTC
  const { eot, dec } = sun(doy);
  const phi = lat * Math.PI / 180;
  const cosH = Math.cos(90.833 * Math.PI / 180) / (Math.cos(phi) * Math.cos(dec)) - Math.tan(phi) * Math.tan(dec);
  const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
  const noon = 720 - 4 * lon - eot;
  return { rise: noon - 4 * H, set: noon + 4 * H, noon };
}
const dateOf = (doy) => new Date(Date.UTC(2026, 0, doy)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// ---------- 1. east edge, west edge ----------
const PLACES = {
  india: { name: 'India', offset: 330, lat: 23, east: 94, west: 69, study: 'jagnani',
    eastName: 'the far east (near Dibrugarh)', westName: 'the far west (near Bhuj)' },
  china: { name: 'China', offset: 480, lat: 38, east: 126, west: 76, study: null,
    eastName: 'the north-east (near Harbin)', westName: 'Kashgar, in Xinjiang' },
  us: { name: 'the US Central zone', offset: -360, lat: 38, east: -86, west: -101, study: 'giuntella',
    eastName: 'its eastern edge (Indiana)', westName: 'its western edge (Kansas)' },
};
{
  const box = $('zone-toy');
  if (box) {
    box.dataset.ready = '';
    const pos = $('zone-pos'), day = $('zone-day'), fig = $('zone-fig');
    let place = PLACES.india;
    const SCHOOL = [8 * 60, 14 * 60];
    function draw(rise, set) {
      fig.replaceChildren();
      const W = Math.max(300, Math.round(fig.getBoundingClientRect().width || 600)), H = 92, L = 10, R = 10;
      const X = (m) => L + (m / 1440) * (W - L - R);
      fig.setAttribute('viewBox', `0 0 ${W} ${H}`);
      fig.setAttribute('height', H);
      fig.append(el('rect', { x: L, y: 22, width: W - L - R, height: 26, class: 'indigo-fill', rx: 3 }));
      fig.append(el('rect', { x: X(rise), y: 22, width: Math.max(0, X(set) - X(rise)), height: 26, class: 'amber-fill', opacity: 0.85 }));
      fig.append(el('rect', { x: X(SCHOOL[0]), y: 52, width: X(SCHOOL[1]) - X(SCHOOL[0]), height: 8, class: 'accent-fill', rx: 2 }));
      fig.append(el('text', { x: X(SCHOOL[0]), y: 74, class: 'serif ink-text' }, 'school 8:00'));
      for (const h of [0, 6, 12, 18, 24]) {
        fig.append(el('line', { x1: X(h * 60), x2: X(h * 60), y1: 18, y2: 50, class: 'hair-ink' }));
        fig.append(el('text', { x: X(h * 60), y: 13, 'text-anchor': h === 0 ? 'start' : h === 24 ? 'end' : 'middle' }, `${pad(h % 24)}:00`));
      }
      fig.append(el('text', { x: X(rise), y: 88, 'text-anchor': 'middle', class: 'ink-text' }, '↑ sunrise'));
      fig.append(el('text', { x: X(set), y: 88, 'text-anchor': 'middle', class: 'ink-text' }, 'sunset ↓'));
    }
    function upd() {
      const t = Number(pos.value) / 100; // 0 = east edge, 1 = west edge
      const lon = place.east + (place.west - place.east) * t;
      const doy = Number(day.value);
      const r = riseSet(doy, place.lat, lon);
      const local = (m) => m + place.offset;
      const e = riseSet(doy, place.lat, place.east);
      const later = r.set - e.set; // minutes later sunset than at the east edge
      draw(local(r.rise), local(r.set));
      $('z-where').textContent = t < 0.03 ? place.eastName : t > 0.97 ? place.westName : `${Math.round(t * 100)}% of the way west`;
      $('z-lon').textContent = `${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'W' : 'E'}`;
      $('z-date').textContent = dateOf(doy);
      $('z-rise').textContent = fmtClock(local(r.rise));
      $('z-set').textContent = fmtClock(local(r.set));
      $('z-noon').textContent = fmtClock(local(r.noon));
      $('z-later').textContent = later < 1 ? '—' : fmtDur(later);
      let est = '';
      if (place.study === 'jagnani') est = later < 1 ? '—' : `about ${Math.round(later / 60 * 30)} min less sleep for a schoolchild`;
      else if (place.study === 'giuntella') est = later < 1 ? '—' : `about ${Math.round(later / 60 * 19)} min less sleep for an adult`;
      else est = 'no per-hour figure published';
      $('z-sleep').textContent = est;
      $('z-note').textContent = place.study === 'jagnani'
        ? 'Scaled from Jagnani’s estimate for India: an hour’s later sunset means roughly 30 minutes less sleep for children, who go to bed later but still have to be at school at the same clock time.'
        : place.study === 'giuntella'
          ? 'Scaled from Giuntella and Mazzonna’s estimate for US time-zone borders: an extra hour of evening light means about 19 minutes less sleep on average.'
          : 'China’s single zone spans about five hours of solar time; this toy runs from Kashgar to Harbin, about 50° of longitude. Studies have used its sunset differences to study sleep, but none we could verify gives a per-hour figure, so none is shown. In Xinjiang many people keep an unofficial local clock two hours behind Beijing’s.';
      setEmt($('z-emt-rise'), r.rise); setEmt($('z-emt-set'), r.set);
      pos.setAttribute('aria-valuetext', `${$('z-where').textContent}, ${$('z-lon').textContent}`);
      day.setAttribute('aria-valuetext', dateOf(doy));
    }
    document.querySelectorAll('[data-place]').forEach((b) => b.addEventListener('click', () => {
      place = PLACES[b.dataset.place];
      document.querySelectorAll('[data-place]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      upd();
    }));
    pos.addEventListener('input', upd); day.addEventListener('input', upd);
    addEventListener('resize', upd);
    upd();
  }
}

// ---------- 2. your chronotype against your schedule ----------
{
  const box = $('chrono-toy');
  if (box) {
    box.dataset.ready = '';
    const ids = ['free-bed', 'free-wake', 'work-bed', 'work-wake'];
    const val = (id) => Number($(id).value); // minutes after 18:00, so evenings and mornings sort
    const clock = (v) => fmtClock(v + 18 * 60);
    const fig = $('chrono-fig');
    function bar(g, y, a, b, cls, label) {
      const W = Number(fig.dataset.w), L = 70, R = 10, X = (v) => L + v / 1080 * (W - L - R); // 18:00 → 12:00
      g.append(el('text', { x: 4, y: y + 13, class: 'serif ink-text' }, label));
      g.append(el('rect', { x: X(a), y, width: Math.max(1, X(b) - X(a)), height: 18, rx: 3, class: cls }));
      g.append(el('line', { x1: X((a + b) / 2), x2: X((a + b) / 2), y1: y - 3, y2: y + 21, class: 'ink', 'stroke-width': 2 }));
    }
    function upd() {
      for (const id of ids) $(id + '-out').textContent = clock(val(id));
      const fb = val('free-bed'), fw = Math.max(val('free-wake'), fb + 60);
      const wb = val('work-bed'), ww = Math.max(val('work-wake'), wb + 60);
      const msf = (fb + fw) / 2, msw = (wb + ww) / 2;
      const sjl = Math.abs(msf - msw);
      const debt = (fw - fb) - (ww - wb);
      $('c-msf').textContent = clock(msf);
      $('c-msw').textContent = clock(msw);
      $('c-sjl').textContent = fmtDur(sjl);
      $('c-debt').textContent = debt > 0 ? `${fmtDur(debt)} a work night` : 'none';
      $('c-say').textContent = sjl < 30
        ? 'Your schedule sits close to your body clock.'
        : `Every working week your body is asked to live ${fmtDur(sjl)} earlier than it would choose — like flying east on Monday and back on Saturday.`;
      // the picture: 18:00 to 12:00
      fig.replaceChildren();
      const W = Math.max(300, Math.round(fig.getBoundingClientRect().width || 600));
      fig.dataset.w = W;
      fig.setAttribute('viewBox', `0 0 ${W} 96`); fig.setAttribute('height', 96);
      const L = 70, R = 10, X = (v) => L + v / 1080 * (W - L - R);
      for (const [v, lab] of [[0, '18:00'], [360, '00:00'], [720, '06:00'], [1080, '12:00']]) {
        fig.append(el('line', { x1: X(v), x2: X(v), y1: 16, y2: 92, class: 'hair-ink' }));
        fig.append(el('text', { x: X(v), y: 11, 'text-anchor': v === 1080 ? 'end' : 'middle' }, lab));
      }
      const g = el('g', {}); fig.append(g);
      bar(g, 26, fb, fw, 'amber-fill', 'free days');
      bar(g, 60, wb, ww, 'accent-fill', 'work days');
      // the times in Earth Metric Time, for the visitor's own zone
      const off = -new Date().getTimezoneOffset(); // minutes east of UTC
      const toUtc = (v) => v + 18 * 60 - off;
      setEmt($('c-emt-wake'), toUtc(ww)); setEmt($('c-emt-mid'), toUtc(msf));
    }
    ids.forEach((id) => $(id).addEventListener('input', upd));
    addEventListener('resize', upd);
    upd();
  }
}
