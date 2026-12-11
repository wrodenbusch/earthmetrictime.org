// The calendar of a week-year: four quarters of thirteen weeks, and the leap week set apart.
import { emt, nowNs } from './common.js';

const $ = (id) => document.getElementById(id);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const pad3 = (n) => String(n).padStart(3, '0');

const today = emt.fromUnixNs(nowNs());
const asked = Number(new URLSearchParams(location.search).get('y'));
let weekYear = Number.isInteger(asked) && asked >= 1 && asked <= 9999 && location.search.includes('y=') ? asked : today.weekYear;
let showGreg = true;
try { showGreg = localStorage.getItem('cal-greg') !== '0'; } catch { /* default */ }

function table(first, weeks, start) {
  const t = document.createElement('table');
  t.className = 'cal' + (showGreg ? '' : ' no-greg');
  const head = t.createTHead().insertRow();
  head.innerHTML = '<th class="wk" scope="col"><abbr title="Week">wk</abbr></th>' +
    DAYS.map((d, i) => `<th scope="col"><abbr title="${emt.WEEKDAYS[i]}">${d}</abbr></th>`).join('');
  const body = t.createTBody();
  for (let w = 0; w < weeks; w++) {
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.className = 'wk';
    th.scope = 'row';
    const wkNo = Math.floor((first + w * 7) / 7) + 1; // weeks are labels, counted from 1 (SPEC §3a)
    th.textContent = first + w * 7 >= 364 ? 'leap' : String(wkNo);
    if (first + w * 7 < 364 && (first + w * 7) % 28 === 0) { // a moon begins: an optional second count (SPEC §3a)
      const mn = document.createElement('span');
      mn.className = 'mn';
      mn.textContent = `moon ${(first + w * 7) / 28 + 1}`;
      th.append(mn);
      tr.className = 'moon-start';
    }
    th.title = first + w * 7 >= 364 ? 'The leap week' : `Week ${wkNo}`;
    tr.appendChild(th);
    for (let i = 0; i < 7; i++) {
      const day = first + w * 7 + i;
      const g = emt.civilFromDays(start + BigInt(day));
      const td = tr.insertCell();
      const isToday = weekYear === today.weekYear && day === today.day;
      const past = weekYear < today.weekYear || (weekYear === today.weekYear && day < today.day);
      td.className = [isToday ? 'today' : past ? 'past' : '', g.d === 1n ? 'm1' : ''].join(' ').trim();
      const a = document.createElement('a');
      a.href = `/convert/?t=${emt.fmtYear(weekYear)}%40${pad3(day)}`; // %40, never a bare @ (SPEC §4)
      const L = emt.labels(weekYear, day);
      const label = `Day ${day}, ${emt.words(weekYear, day, 'display').replace(/ · /g, ', ')}${L.leapWeek ? '' : `, moon ${L.moon} day ${L.dayOfMoon}`}, ${g.d} ${MONTHS_LONG[Number(g.m) - 1]} ${g.y}${isToday ? ', today' : ''}`;
      a.setAttribute('aria-label', label);
      a.title = label;
      if (isToday) a.setAttribute('aria-current', 'date');
      a.innerHTML = `${pad3(day)}<span class="g">${g.d === 1n || (w === 0 && i === 0) ? `${g.d} ${MONTHS[Number(g.m) - 1]}` : g.d}</span>`;
      td.appendChild(a);
    }
  }
  return t;
}

function render() {
  const start = emt.yearStart(weekYear);
  const length = emt.yearLength(weekYear);
  const long = length === 371;
  const g0 = emt.civilFromDays(start), g1 = emt.civilFromDays(start + BigInt(length - 1));
  $('cal-year').textContent = emt.fmtYear(weekYear);
  $('cal-facts').textContent =
    `${long ? 'A long year: 371 days, 53 weeks — four quarters and a leap week.' : 'A short year: 364 days, 52 weeks, four equal quarters.'} ` +
    `Day 000 is Monday ${g0.d} ${MONTHS_LONG[Number(g0.m) - 1]} ${g0.y} in the old calendar; day ${length - 1} is Sunday ${g1.d} ${MONTHS_LONG[Number(g1.m) - 1]} ${g1.y}.` +
    (weekYear === today.weekYear ? ` Today is day ${pad3(today.day)} (${emt.words(today.weekYear, today.day, 'quarter')}), with ${length - 1 - today.day} to go.` : '') +
    ' The year also divides into thirteen moons of four weeks, marked beside the week numbers; the leap week is in none.';
  const box = $('quarters');
  box.replaceChildren();
  for (let q = 0; q < 4; q++) {
    const sec = document.createElement('div');
    sec.className = 'quarter';
    sec.setAttribute('role', 'group');
    sec.setAttribute('aria-labelledby', `q${q}`);
    sec.innerHTML = `<h3 id="q${q}"><span>Q${q + 1}</span><span>days ${pad3(q * 91)}–${pad3(q * 91 + 90)}</span></h3>`;
    sec.appendChild(table(q * 91, 13, start));
    box.appendChild(sec);
  }
  const leap = $('leap');
  leap.hidden = !long;
  if (long) {
    leap.querySelector('.cal')?.remove();
    leap.querySelector('h3').after(table(364, 1, start));
  }
  $('prev').textContent = `← ${emt.fmtYear(weekYear - 1)}`;
  $('next').textContent = `${emt.fmtYear(weekYear + 1)} →`;
  $('prev').disabled = weekYear <= 1;
  $('next').disabled = weekYear >= 9999;
  $('this-year').hidden = weekYear === today.weekYear;
  $('greg').setAttribute('aria-pressed', String(showGreg));
  // The next few long years, as a plain fact about the calendar.
  const longs = [];
  for (let y = weekYear + 1; longs.length < 4 && y < weekYear + 40; y++) if (emt.isLongYear(y)) longs.push(y);
  $('next-long').textContent = longs.join(', ');
  history.replaceState(null, '', weekYear === today.weekYear ? location.pathname : `?y=${weekYear}`);
}

$('prev').addEventListener('click', () => { weekYear--; render(); });
$('next').addEventListener('click', () => { weekYear++; render(); });
$('this-year').addEventListener('click', () => { weekYear = today.weekYear; render(); });
$('greg').addEventListener('click', () => {
  showGreg = !showGreg;
  try { localStorage.setItem('cal-greg', showGreg ? '1' : '0'); } catch { /* private mode */ }
  render();
});
render();
