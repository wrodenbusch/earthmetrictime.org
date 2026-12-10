// /time/quirks/: the list of quirks becomes a deck you spin, one card at a time.
// Without this script the page is simply the whole list.
import './common.js';

const deck = document.getElementById('deck');
if (deck) {
  const NS = 'http://www.w3.org/2000/svg';
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const cards = $$('.quirk', deck);
  const N = cards.length;
  const ids = cards.map((c) => c.id);
  const controls = deck.querySelector('.q-controls');
  const spinBtn = document.getElementById('spin');
  const hand = deck.querySelector('.spin-dial .hand');
  const ticksG = deck.querySelector('.spin-dial .ticks');
  const chips = $$('.chip', deck);
  const seenEl = document.getElementById('seen');
  const countEl = document.getElementById('count');
  const live = document.getElementById('announce');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'quirks-seen';

  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').filter((id) => ids.includes(id))); } catch { /* private mode */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* private mode */ } };

  let kind = 'all';
  let cur = -1;
  let angle = 0;
  let bag = [];

  // One tick on the dial per quirk; met ones turn gold.
  const ticks = cards.map((c, i) => {
    const a = (i / N) * 2 * Math.PI;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', (40 * Math.sin(a)).toFixed(2)); l.setAttribute('y1', (-40 * Math.cos(a)).toFixed(2));
    l.setAttribute('x2', (45 * Math.sin(a)).toFixed(2)); l.setAttribute('y2', (-45 * Math.cos(a)).toFixed(2));
    ticksG.appendChild(l);
    return l;
  });

  const pool = () => cards.map((c, i) => i).filter((i) => kind === 'all' || cards[i].dataset.kind === kind);

  function paint() {
    const p = pool();
    cards.forEach((c, i) => {
      c.classList.toggle('on', i === cur);
      ticks[i].setAttribute('class', `${seen.has(ids[i]) ? 'met' : ''}${i === cur ? ' cur' : ''}${p.includes(i) ? '' : ' out'}`);
    });
    const pos = p.indexOf(cur);
    countEl.textContent = pos >= 0 ? `${pos + 1} of ${p.length}` : '';
    seenEl.textContent = seen.size >= N
      ? `You have met all ${N}. Spin on — they come round again.`
      : `You have met ${seen.size} of ${N}.`;
  }

  function show(i, { announce = true, enter = true } = {}) {
    cur = i;
    seen.add(ids[i]);
    save();
    const card = cards[i];
    if (enter && !reduced.matches) { card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter'); }
    paint();
    history.replaceState(null, '', `#${ids[i]}`);
    if (announce && live) live.textContent = `${card.querySelector('h2').textContent}. ${card.querySelector('.q-text').textContent}`;
  }

  // A shuffled bag, so a spin does not repeat a card until the kind has been gone through.
  function draw() {
    const p = pool();
    bag = bag.filter((i) => p.includes(i) && i !== cur);
    if (!bag.length) {
      bag = p.filter((i) => i !== cur);
      const fresh = bag.filter((i) => !seen.has(ids[i]));
      if (fresh.length) bag = fresh;
      for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; }
    }
    return bag.length ? bag.shift() : cur;
  }

  let spinning = false;
  function spin() {
    if (spinning) return;
    const next = draw();
    const target = (next / N) * 360;
    const now = ((angle % 360) + 360) % 360;
    angle += (reduced.matches ? 0 : 720) + ((target - now + 360) % 360);
    hand.style.transform = `rotate(${angle}deg)`;
    spinning = !reduced.matches;
    const done = () => { spinning = false; show(next); };
    if (reduced.matches) done(); else setTimeout(done, 1100);
  }

  function step(d) {
    const p = pool();
    let pos = p.indexOf(cur);
    pos = pos < 0 ? 0 : (pos + d + p.length) % p.length;
    angle = (p[pos] / N) * 360 + Math.round(angle / 360) * 360;
    hand.style.transform = `rotate(${angle}deg)`;
    show(p[pos]);
  }

  spinBtn.addEventListener('click', spin);
  document.getElementById('next').addEventListener('click', () => step(1));
  document.getElementById('prev').addEventListener('click', () => step(-1));
  deck.addEventListener('keydown', (e) => {
    if (e.target.closest('select, input, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  for (const c of chips) c.addEventListener('click', () => {
    kind = c.dataset.kind;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    bag = [];
    if (!pool().includes(cur)) spin(); else paint();
  });

  addEventListener('hashchange', () => {
    const i = ids.indexOf(decodeURIComponent(location.hash.slice(1)));
    if (i >= 0 && i !== cur) { angle = (i / N) * 360 + Math.round(angle / 360) * 360; hand.style.transform = `rotate(${angle}deg)`; show(i); }
  });
  controls.hidden = false;
  deck.classList.add('live');
  const start = ids.indexOf(decodeURIComponent(location.hash.slice(1)));
  const first = start >= 0 ? start : draw();
  angle = (first / N) * 360;
  hand.style.transform = `rotate(${angle}deg)`;
  show(first, { announce: false, enter: false });
  // A shared link lands on the deck, controls and all, not halfway down the card.
  if (start >= 0) requestAnimationFrame(() => deck.scrollIntoView({ block: 'start' }));
}
