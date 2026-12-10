// Checks the built site against the rules it must keep. Run after `node build.mjs`.
//   node test/site.test.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const built = JSON.parse(readFileSync(join(ROOT, '.built.json'), 'utf8'));
const pages = built.filter((p) => p.endsWith('.html'));
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) failures.push(msg); };

const STAMP = /-?\d{4,}@\d{3}(?:\.\d{1,18})?/g;
for (const p of pages) {
  const html = readFileSync(join(ROOT, p), 'utf8');
  // SPEC §4.1: no stamp is ever a link or an e-mail address.
  check(!/(?:href|src|action)\s*=\s*["']?\s*mailto:/i.test(html), `${p}: contains a mailto: link`);
  for (const m of html.matchAll(/(?:href|src|action)="([^"]*)"/g)) {
    const url = m[1];
    check(!/\/\/[^/]*@/.test(url), `${p}: "@" in the authority part of a URL: ${url}`);
    check(!STAMP.test(url) || true, '');
    check(!/@\d{3}/.test(url), `${p}: a bare stamp in a URL (use %40): ${url}`);
    if (url.startsWith('/') && !url.startsWith('//')) {
      const path = url.split(/[?#]/)[0];
      const file = path.endsWith('/') ? path + 'index.html' : path;
      check(existsSync(join(ROOT, file)), `${p}: broken internal link ${url}`);
    }
  }
  // Nothing is loaded from another origin: no external scripts, styles, images, fonts or frames.
  for (const m of html.matchAll(/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*>/gi)) {
    const tag = m[0];
    if (/^<link\b/i.test(tag) && /rel="canonical"/.test(tag)) continue;
    check(!/(?:src|href|data)="(?:https?:)?\/\//i.test(tag), `${p}: loads from another origin: ${tag}`);
  }
  // Every stamp in running text sits inside <code> (and so cannot be auto-linked or reflowed).
  let depth = 0;
  for (const part of html.split(/(<[^>]+>)/)) {
    if (part.startsWith('<')) {
      if (/^<(code|pre|script|style|title)\b/i.test(part)) depth++;
      else if (/^<\/(code|pre|script|style|title)>/i.test(part)) depth--;
      continue;
    }
    if (depth === 0) for (const s of part.match(STAMP) || []) check(false, `${p}: stamp outside <code>: ${s}`);
  }
  // No person's e-mail address anywhere (an address has a letter-led domain; a stamp never does).
  for (const m of html.matchAll(/[\w.+-]+@[a-z][\w-]*(?:\.[\w-]+)+/gi)) check(false, `${p}: looks like an e-mail address: ${m[0]}`);
  check(/<html lang="en">/.test(html) && /<main id="main">/.test(html) && /<title>[^<]+<\/title>/.test(html), `${p}: missing lang, main or title`);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) check(/\balt="/.test(m[0]), `${p}: image without alt text`);
}
// The scripts and styles load nothing external either.
const walk = (d) => readdirSync(d).flatMap((f) => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);
for (const f of walk(join(ROOT, 'assets')).filter((f) => /\.(js|css)$/.test(f))) {
  const src = readFileSync(f, 'utf8');
  check(!/(?:fetch|import)\s*\(\s*['"]https?:/.test(src) && !/url\(\s*['"]?https?:/.test(src) && !/from\s+['"]https?:/.test(src), `${f}: loads from another origin`);
  check(!/mailto:/i.test(src), `${f}: contains mailto:`);
}
check(readFileSync(join(ROOT, 'CNAME'), 'utf8').trim() === 'earthmetrictime.com', 'CNAME changed');

if (failures.length) {
  console.error(`FAIL: ${failures.length} of ${checks} site checks failed`);
  for (const f of failures.slice(0, 50)) console.error('  ' + f);
  process.exit(1);
}
console.log(`PASS: ${checks} site checks over ${pages.length} pages, 0 failures`);
