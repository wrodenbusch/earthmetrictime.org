// /science/: the live oscillation counter.
import '../common.js';

const CS = 9192631770n;              // Hz, exact by definition (SI Brochure §2.3.1)
const SR_mHz = 429228004229872992n;  // millihertz: CIPM recommended value for 87Sr (2025 update), 429 228 004 229 872.992 Hz
const group = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const box = document.getElementById('counter');
if (box) {
  box.dataset.ready = '';
  const $ = (id) => document.getElementById(id);
  let t0 = performance.now();
  let raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const paint = () => {
    const us = BigInt(Math.floor((performance.now() - t0) * 1000)); // microseconds since start
    $('cs-count').textContent = group((us * CS) / 1000000n);
    $('sr-count').textContent = group((us * SR_mHz) / 1000000000n);
    $('s-count').textContent = (Number(us) / 1e6).toFixed(1);
    $('md-count').textContent = (Number(us) / 86.4e6).toFixed(3);
  };
  const loop = () => { paint(); raf = requestAnimationFrame(loop); };
  // With reduced motion the numbers still count, but only four times a second.
  let iv = 0;
  const start = () => {
    cancelAnimationFrame(raf); clearInterval(iv);
    if (reduce.matches) iv = setInterval(paint, 250); else loop();
  };
  start();
  reduce.addEventListener('change', start);
  $('cs-reset').addEventListener('click', () => { t0 = performance.now(); paint(); });
}
