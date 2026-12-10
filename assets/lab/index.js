// The lab's front page: one instant, five readings, ticking.
import { emt, onTick } from '../common.js';
import { pad, mod } from './kit.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const PARIS_LON = 2.3372; // Paris Observatory meridian, degrees east: the Revolution's mean time

onTick((ns) => {
  const ms = Number(ns / 1_000_000n);
  const local = new Date(ms);
  $('now-local').textContent = local.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  $('now-emt').innerHTML = '';
  const c = document.createElement('code');
  c.textContent = `${emt.formatTime(ns, 3)} · ${emt.formatStamp(ns, 3)}`;
  $('now-emt').append(c);
  const parisFrac = mod(ms + PARIS_LON / 360 * DAY, DAY) / DAY;
  const fs = Math.floor(parisFrac * 100000);
  $('now-french').textContent = `${Math.floor(fs / 10000)} h ${pad(Math.floor(fs / 100) % 100)} min ${pad(fs % 100)} s`;
  const beats = mod(ms + 3600_000, DAY) / 86_400;
  $('now-beats').textContent = `@${pad(Math.floor(beats), 3)}`;
  const hex = Math.floor(mod(ms, DAY) / DAY * 65536).toString(16).toUpperCase().padStart(4, '0');
  $('now-hex').textContent = `${hex[0]}_${hex.slice(1)}`;
});
