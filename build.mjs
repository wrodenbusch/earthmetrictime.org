// Builds the static site:  node build.mjs   (or: npm run build)
//
//   src/pages/*.html  page bodies for the interactive pages
//   src/spec.md       a copy of the specification (refresh with --sync, see README)
//   content/*.md      long-form pages; front matter: title, slug, order, summary
//   src/docs/*.md     the same, for pages the site itself owns (the study summary)
//   assets/           styles, scripts, fonts, charts — served as they are
//
// Output is written to the repository root (index.html, convert/index.html, …) and committed,
// because GitHub Pages serves this branch without running anything.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import * as emt from './assets/emt.js';
import { refreshGet } from './tools/refresh-get.mjs';
import { LAB } from './src/lab/pages.mjs';
import { SCIENCE } from './src/science/pages.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://earthmetrictime.com';
const REPO = 'https://github.com/wrodenbusch/metric-time';
const CODE = join(ROOT, '..', 'metric-time'); // a checkout of the code repository, if present
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- optional: refresh the copies taken from the code repository ----------
if (process.argv.includes('--sync')) {
  if (!existsSync(CODE)) throw new Error(`--sync needs the code repository at ${CODE}`);
  copyFileSync(join(CODE, 'SPEC.md'), join(ROOT, 'src/spec.md'));
  const charts = join(CODE, 'research/day-start/charts');
  for (const f of readdirSync(charts)) if (f.endsWith('.png')) copyFileSync(join(charts, f), join(ROOT, 'assets/charts', f));
  const got = refreshGet(CODE);
  console.log(`synced src/spec.md, assets/charts/ and src/get.json (${got.length} entries) from the code repository`);
}

const TOOLS = [
  { slug: '', nav: 'Clock', file: 'home.html', script: 'home.js', preload: ['dial.js', 'earth.js', 'yourday.js', 'lab/sun.js'],
    title: 'Earth Metric Time — one clock and one calendar for the whole Earth',
    desc: 'A proposal: one decimal clock and one calendar for the whole Earth. See the time everyone on the planet shares, right now.' },
  { slug: 'convert', nav: 'Convert', file: 'convert.html', script: 'convert.js',
    title: 'Converter', desc: 'Convert any local date and time to an Earth Metric Time stamp and back, with the Modified Julian Date and a shareable link.' },
  { slug: 'your-day', nav: 'Your day', file: 'your-day.html', script: 'day.js', preload: ['dial.js', 'earth.js'],
    title: 'Your day in EMT', desc: 'Your waking and working hours on the worldwide clock, and when the date would change for you.' },
  { slug: 'calendar', nav: 'Calendar', file: 'calendar.html', script: 'calendar.js',
    title: 'Calendar', desc: 'The Earth Metric Time year: four quarters of thirteen weeks, with a leap week in long years.' },
  { slug: 'time', nav: 'Timeline', file: 'time.html', script: 'time.js', preload: ['time-calc.js', 'earth.js'],
    title: 'Four thousand years of now', desc: 'An illustrated, interactive history of how the world tells time: star clocks, base sixty, the week, calendar reform, decimal time, railway time, time zones, leap seconds and one clock for the Earth.' },
  { slug: 'time/quirks', nav: '', navSlug: 'time', file: 'quirks.html', script: 'quirks.js',
    title: 'Quirks of time', desc: 'Spin for a true story about how the world has measured time: lost days, two noons, a thirty-day February, date-line islands and software that broke on one morning.' },
  { slug: 'read', nav: 'Read', file: 'read.html',
    title: 'Read', desc: 'The case for Earth Metric Time, its history, the objections to it, and true stories about the oddities of time.' },
  { slug: 'lab', nav: 'Lab', file: '../lab/index.html', script: 'lab/index.js', css: 'lab/lab.css',
    title: 'Time lab', desc: 'Hands-on experiments with time: move the Sun over a sundial, turn one clock and watch history’s clocks follow, count the day in other bases, build a calendar, fly across the date line, find your birthday in every calendar, and more.' },
  { slug: 'science', nav: 'Science', file: '../science/index.html', script: 'science/index.js',
    title: 'The science of time', desc: 'What a second is, why the Earth is a slowing clock, why clocks in orbit run fast, and how the world’s time scales fit together — with things to touch.' },
  { slug: 'get', nav: 'Get it', file: 'get.html',
    title: 'Get it', desc: 'The Earth Metric Time specification, reference implementation and test vectors, and the libraries, apps and system tools in progress.' },
];
const RESERVED = new Set([...TOOLS.map((t) => t.slug), 'spec', 'assets', 'charts', 'content', 'src', 'test', 'tools', 'node_modules', '404', 'go']);

// ---------- Markdown ----------

const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function makeMarked() {
  const seen = new Map();
  const md = new Marked({ gfm: true });
  md.use({
    tokenizer: {
      // SPEC §4.1: a stamp has the shape of an e-mail address and must never be auto-linked.
      // Bare http(s) URLs may still become links; nothing containing "@" ever does.
      url(src) {
        const m = /^(?:https?:\/\/|www\.)[^\s<]*/i.exec(src);
        if (!m || m[0].includes('@')) return undefined;
        return false; // fall through to the default tokenizer
      },
      autolink(src) {
        const m = /^<([^\s<>]*)>/.exec(src);
        if (m && (m[1].includes('@') && !/^https?:\/\/[^@]*$/i.test(m[1]))) return undefined;
        return false;
      },
    },
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        if (depth === 1) return `<h1>${html}</h1>\n`;
        let id = slugify(html) || 'section';
        const n = (seen.get(id) || 0) + 1;
        seen.set(id, n);
        if (n > 1) id += `-${n}`;
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
    },
  });
  return md;
}

function frontMatter(text, file) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) throw new Error(`${file}: no front matter (--- title/slug/order/summary ---)`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_]+):\s*(.*)$/.exec(line);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  for (const k of ['title', 'slug']) if (!meta[k]) throw new Error(`${file}: front matter is missing "${k}"`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(meta.slug)) throw new Error(`${file}: slug "${meta.slug}" must be lower-case letters, digits and hyphens`);
  meta.order = Number(meta.order ?? 999);
  return { meta, body: text.slice(m[0].length) };
}

// [^id] footnotes: references become superscript links, definitions a list at the end.
function footnotes(body, md) {
  const defs = new Map();
  body = body.replace(/^\[\^([^\]\s]+)\]:[ \t]*(.*(?:\n(?:[ \t]{2,}\S.*))*)/gm, (_, id, text) => {
    defs.set(id, text.replace(/\n[ \t]+/g, ' '));
    return '';
  });
  if (!defs.size) return { body, notes: '' };
  const order = [];
  body = body.replace(/\[\^([^\]\s]+)\]/g, (all, id) => {
    if (!defs.has(id)) return all;
    if (!order.includes(id)) order.push(id);
    const n = order.indexOf(id) + 1;
    return `<sup><a href="#fn-${esc(id)}" id="fnref-${esc(id)}-${n}" aria-label="Note ${n}">${n}</a></sup>`;
  });
  const notes = `<section class="footnotes" aria-label="Notes"><ol>` + order.map((id) =>
    `<li id="fn-${esc(id)}">${md.parseInline(defs.get(id))} <a href="#fnref-${esc(id)}-${order.indexOf(id) + 1}" aria-label="Back to the text">↩</a></li>`).join('') + `</ol></section>`;
  return { body, notes };
}

const STAMP_IN_TEXT = /(?<![\w@.%/-])-?\d{4,}@\d{3}(?:\.\d{1,18})?(?![\w@])/g;

// Walk the HTML outside of tags: wrap bare stamps in <code>, and give stamps in <code> a <time>.
function decorateStamps(html) {
  let inCode = 0, inPre = 0, inA = 0;
  const all = html.split(/(<[^>]+>)/);
  const each = (part, i) => {
    if (part.startsWith('<')) {
      const t = /^<(\/?)(code|pre|a|time)\b/i.exec(part);
      if (t) {
        const d = t[1] ? -1 : 1, name = t[2].toLowerCase();
        if (name === 'code') inCode += d; else if (name === 'pre') inPre += d; else if (name === 'a') inA += d;
      }
      return part;
    }
    if (inPre) return part;
    if (inCode) {
      // A <code> that is exactly a three-digit time of day (534emt, or a clock face .534) is read
      // aloud in its spoken form (SPEC §3); the written form stays what is seen and copied.
      const tm = /^(?:([0-9]{3})emt|\.([0-9]{3}))$/.exec(part);
      if (tm && /^<code>$/i.test(all[i - 1] || '') && /^<\/code>$/i.test(all[i + 1] || '')) {
        return `<span aria-hidden="true">${part}</span><span class="vh">${emt.spoken(tm[1] || tm[2])}</span>`;
      }
      // A whole <code> that is exactly one valid stamp becomes a machine-readable <time>.
      const isWhole = /^<code>$/i.test(all[i - 1] || '') && /^<\/code>$/i.test(all[i + 1] || '');
      if (isWhole && !inA) {
        try {
          const text = part.replace(/&amp;/g, '&');
          if (/@/.test(text)) {
            const d = emt.toDate(emt.parse(text));
            const y = d.getUTCFullYear();
            if (y >= 1 && y <= 9999) {
              all[i - 1] = `<time class="stamp" datetime="${d.toISOString().replace('.000Z', 'Z')}"><code>`;
              all[i + 1] = `</code></time>`;
            }
          }
        } catch { /* not a stamp, or an example of an invalid one */ }
      }
      return part;
    }
    return part.replace(STAMP_IN_TEXT, (s) => `<code>${s}</code>`);
  };
  for (let i = 0; i < all.length; i++) all[i] = each(all[i], i);
  return all.join('');
}

function renderMarkdown(source, slugs) {
  const md = makeMarked();
  const fn = footnotes(source, md);
  let html = md.parse(fn.body) + fn.notes;
  html = html.replace(/<table>/g, '<div class="table-scroll" tabindex="0" role="group" aria-label="Table"><table>').replace(/<\/table>/g, '</table></div>');
  // Links written as a bare page name ("objections", "./history", "faq.md#x") point at that page.
  html = html.replace(/href="(?:\.\/|\/)?(?:\d+-)?([a-z0-9-]+?)(?:\.md|\/)?(#[^"]*)?"/g, (all, slug, hash = '') =>
    slugs.has(slug) ? `href="/${slug}/${hash}"` : all);
  // Charts from the day-start study are served from /assets/charts/.
  html = html.replace(/src="[^"]*?charts\/([\w.-]+\.png)"/g, (all, f) =>
    existsSync(join(ROOT, 'assets/charts', f)) ? `src="/assets/charts/${f}" loading="lazy"` : all);
  return decorateStamps(html);
}

// ---------- pages ----------

const docs = [];
// content/ holds the writer's pages; src/docs/ holds long-form pages that belong to the site itself.
for (const dirName of ['content', 'src/docs']) {
  const dir = join(ROOT, dirName);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('.md') || f.startsWith('_')) continue;
    const { meta, body } = frontMatter(readFileSync(join(dir, f), 'utf8'), `${dirName}/${f}`);
    if (RESERVED.has(meta.slug)) throw new Error(`${dirName}/${f}: the slug "${meta.slug}" is reserved by the site`);
    if (docs.some((d) => d.slug === meta.slug)) throw new Error(`${dirName}/${f}: duplicate slug "${meta.slug}"`);
    docs.push({ ...meta, body, file: f });
  }
}
docs.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
const slugs = new Set([...docs.map((d) => d.slug), ...TOOLS.map((t) => t.slug).filter(Boolean), 'spec']);
const objections = docs.find((d) => /objection/.test(d.slug));
const OBJECTIONS_HREF = objections ? `/${objections.slug}/` : '/read/';

const readList = docs.length
  ? `<ol class="read-list">${docs.map((d) => `<li><a href="/${d.slug}/"><span class="t">${esc(d.title)}</span>${d.summary ? `<span class="s">${esc(d.summary)}</span>` : ''}</a></li>`).join('')}</ol>`
  : `<p class="placeholder-note">The long-form pages are still being written. Until they arrive, <a href="/spec/">the specification</a> is the complete definition.</p>`;

function layout({ slug, title, desc, body, script, preload = [], navSlug, css, head = '' }) {
  const path = slug ? `/${slug}/` : '/';
  const fullTitle = slug ? `${title} — Earth Metric Time` : title;
  const nav = TOOLS.filter((t) => t.nav).map((t) => `<a href="${t.slug ? `/${t.slug}/` : '/'}"${t.slug === navSlug ? ' aria-current="page"' : ''}>${t.nav}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${head}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="format-detection" content="telephone=no, email=no, address=no, date=no">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f2ecdf" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d1017" media="(prefers-color-scheme: dark)">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${path}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:site_name" content="Earth Metric Time">
<meta property="og:image" content="${SITE}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A dial showing .534: the Sun as a clock hand over the Earth seen from above the North Pole, beside the stamp for year 2026, day 346.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/fraunces-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${[].concat(css || []).map((c) => `<link rel="stylesheet" href="/assets/${c}">\n`).join('')}<script>try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
${['emt.js', 'common.js', ...preload].map((f) => `<link rel="modulepreload" href="/assets/${f}">`).join('\n')}
<script type="module" src="/assets/${script || 'common.js'}"></script>
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<header class="site-head">
  <a class="brand" href="/" aria-label="Earth Metric Time, home"><span class="brand-name">Earth Metric Time</span><span class="brand-face" aria-hidden="true"></span></a>
  <nav class="site-nav" aria-label="Site">${nav}<button class="theme-toggle" type="button" hidden>Night</button></nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-foot">
  <div class="wrap">
    <div>
      <h2>Earth Metric Time</h2>
      <p>A proposal for one decimal clock and one calendar for the whole Earth. A first draft, offered for argument.</p>
      <p>This site keeps no analytics, sets no cookies and loads nothing from anywhere else. Once opened, the clock works offline.</p>
    </div>
    <nav aria-label="Tools">
      <h2>Use</h2>
      <ul>${TOOLS.filter((t) => t.nav && t.slug !== 'read' && t.slug !== 'time').map((t) => `<li><a href="${t.slug ? `/${t.slug}/` : '/'}">${t.nav}</a></li>`).join('')}<li><a href="/spec/">Specification</a></li></ul>
    </nav>
    <nav aria-label="Reading">
      <h2>Read</h2>
      <ul><li><a href="/time/">Timeline: four thousand years of now</a></li><li><a href="/time/quirks/">Quirks of time</a></li>${docs.length ? docs.map((d) => `<li><a href="/${d.slug}/">${esc(d.title)}</a></li>`).join('') : '<li><a href="/read/">Being written</a></li>'}<li><a href="${REPO}">Source code</a></li></ul>
    </nav>
  </div>
</footer>
<div id="announce" class="vh" aria-live="polite"></div>
</body>
</html>
`;
}

// ---------- the "get it" lists, from src/get.json (see tools/refresh-get.mjs) ----------

const GET = existsSync(join(ROOT, 'src/get.json')) ? JSON.parse(read('src/get.json')) : { items: [] };
const getItems = (GET.items || []).map((i) => ({ ...i, ...((GET.overrides || {})[i.path] || {}) }));
const inlineMd = makeMarked();
const mdInline = (text) => decorateStamps(inlineMd.parseInline(text || ''));
const treeUrl = (path) => `${REPO}/tree/main/${esc(path)}`;
const statusUrl = (path) => `${REPO}/blob/main/${esc(path)}/STATUS.md`;

/** The badge, with the limit its STATUS.md puts on it beside it. */
function badge(i) {
  if (!i) return `<span class="status">Not landed yet</span>`;
  const word = i.status === 'tested' ? 'Tested' : 'Untested';
  return `<span class="status-wrap"><span class="status${i.status === 'tested' ? ' ready' : ''}">${word}</span>` +
    (i.qualifier ? `<span class="qual">${esc(i.qualifier)}</span>` : '') + `</span>`;
}
const getItem = (path) => getItems.find((i) => i.path === path);
function statusLine(path) {
  const i = getItem(path);
  return i ? `${mdInline(i.line)} <a href="${statusUrl(path)}">Full status</a>.` : 'This part has not landed in the repository yet.';
}
function getList(items, emptyText) {
  if (!items.length) return `<p class="muted">${emptyText}</p>`;
  return `<ul class="get-list">` + items.map((i) =>
    `<li><h3><a href="${treeUrl(i.path)}">${mdInline(i.name)}</a></h3>${badge(i)}<p>${statusLine(i.path)}</p></li>`).join('') + `</ul>`;
}
function libTable() {
  const libs = getItems.filter((i) => i.group === 'libs').sort((a, b) => a.name.localeCompare(b.name));
  if (!libs.length) return `<p class="muted">No library has landed in <code>libs/</code> yet.</p>`;
  return `<div class="table-scroll" tabindex="0" role="group" aria-label="Libraries"><table class="libs"><thead><tr><th scope="col">Language</th><th scope="col">Converts to and from</th><th scope="col">State</th></tr></thead><tbody>` +
    libs.map((i) => `<tr><th scope="row"><a href="${treeUrl(i.path)}">${esc(i.name)}</a></th><td>${esc(i.adapts || '—')}</td><td>${badge(i)} <a class="more" href="${statusUrl(i.path)}" aria-label="Full status of the ${esc(i.name)} library">status</a></td></tr>`).join('') +
    `</tbody></table></div>`;
}
const SPECIAL = new Set(['os/cli', 'apps/browser-extension', 'apps/android', 'apps/apple']);
const getCounts = (() => {
  const n = getItems.length, t = getItems.filter((i) => i.status === 'tested').length;
  if (!n) return 'Nothing has landed yet.';
  return `${n} parts have landed so far: ${t} tested by their authors, ${n - t} written but never run on the platform they are for.` +
    (GET.commit ? ` This list was taken from commit <code>${esc(GET.commit)}</code> of the code repository.` : '');
})();
const libCount = getItems.filter((i) => i.group === 'libs').length;
const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five'];
const libCountWords = NUMBER_WORDS[libCount] || String(libCount);

const labCards = () => `<ul class="lab-cards">` + LAB.map((t, i) => `<li><a href="/lab/${t.slug}/">` +
  (t.img ? `<img src="/assets/lab/${t.img}" alt="" width="1600" height="900" loading="lazy">` : `<span class="lab-card-mark" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>`) +
  `<span class="t">${esc(t.title)}</span><span class="s">${esc(t.short)}</span></a></li>`).join('') + `</ul>`;
const out = new Map(); // path -> contents
const fill = (html) => html
  .replace(/\{\{badge:([\w/-]+)\}\}/g, (_, path) => badge(getItem(path)))
  .replace(/\{\{status:([\w/-]+)\}\}/g, (_, path) => statusLine(path))
  .replaceAll('{{get-libs}}', libTable)
  .replaceAll('{{get-apps-other}}', () => { const r = getItems.filter((i) => i.group === 'apps' && !SPECIAL.has(i.path)); return r.length ? getList(r, '') : ''; })
  .replaceAll('{{get-os}}', () => getList(getItems.filter((i) => i.group === 'os' && !SPECIAL.has(i.path)), 'Nothing has landed in <code>os/</code> yet.'))
  .replaceAll('{{get-counts}}', getCounts)
  .replaceAll('{{lib-count}}', libCountWords).replaceAll('{{lab-cards}}', labCards)
  .replaceAll('{{objections}}', OBJECTIONS_HREF).replaceAll('{{read-list}}', readList).replaceAll('{{repo}}', REPO);

for (const t of TOOLS) {
  out.set(t.slug ? `${t.slug}/index.html` : 'index.html', layout({ ...t, navSlug: t.navSlug ?? t.slug, body: fill(read(`src/pages/${t.file}`)) }));
}
// The time lab: one page per experiment under /lab/ (list in src/lab/pages.mjs).
for (const t of LAB) {
  out.set(`lab/${t.slug}/index.html`, layout({ css: ['lab/lab.css', ...(existsSync(join(ROOT, `assets/lab/${t.slug}.css`)) ? [`lab/${t.slug}.css`] : [])], ...t, slug: `lab/${t.slug}`, navSlug: 'lab', body: fill(read(`src/lab/${t.file}`)) }));
}
// The science-of-time chapters (src/science/pages.mjs): pages under /science/, with Science lit in the nav.
for (const s of SCIENCE) out.set(`${s.slug}/index.html`, layout({ ...s, navSlug: 'science', body: fill(read(s.file)) }));
out.set('404.html', layout({ slug: '404', title: 'Not found', desc: 'No page at this address.', body: fill(read('src/pages/404.html')) }));

docs.forEach((d, i) => {
  let html = renderMarkdown(d.body, slugs);
  if (!/<h1[\s>]/.test(html)) html = `<h1>${esc(d.title)}</h1>\n` + html;
  const prev = docs[i - 1], next = docs[i + 1];
  const pager = `<nav class="pager" aria-label="More reading">` +
    (prev ? `<a class="prev" href="/${prev.slug}/"><small>Before</small>${esc(prev.title)}</a>` : '') +
    (next ? `<a class="next" href="/${next.slug}/"><small>Next</small>${esc(next.title)}</a>` : `<a class="next" href="/read/"><small>All reading</small>Back to the list</a>`) + `</nav>`;
  out.set(`${d.slug}/index.html`, layout({
    slug: d.slug, title: d.title, desc: d.summary || d.title, navSlug: 'read',
    body: `<article class="prose">\n${html}\n${pager}\n</article>`,
  }));
});

{
  const spec = renderMarkdown(read('src/spec.md'), slugs);
  out.set('spec/index.html', layout({
    slug: 'spec', title: 'Specification', navSlug: 'get',
    desc: 'The Earth Metric Time specification: time scale, calendar, written forms, interoperability hazards and library conformance.',
    body: `<article class="prose">\n${spec}\n<nav class="pager" aria-label="More"><a class="prev" href="/get/"><small>Back</small>Get it</a><a class="next" href="${REPO}/blob/main/SPEC.md"><small>Source</small>SPEC.md in the repository</a></nav>\n</article>`,
  }));
}

// A "try this" line that points into a section built elsewhere (/lab/, /science/) is kept only once
// that page exists in this build, so the timeline never links to a page that is not there.
for (const [p, html] of out) {
  if (!p.endsWith('.html')) continue;
  out.set(p, html.replace(/<p class="try"><a href="([^"#?]+)" data-optional>[\s\S]*?<\/p>\n?/g, (para, href) => {
    const file = href.endsWith('/') ? `${href.slice(1)}index.html` : href.slice(1);
    return out.has(file) || existsSync(join(ROOT, file)) ? para.replace(' data-optional', '') : '';
  }));
}

// ---------- sitemap, service worker ----------

const pagePaths = [...out.keys()].filter((p) => p !== '404.html').map((p) => '/' + p.replace(/index\.html$/, ''));

// ---------- Go vanity import paths (left out of the sitemap and the offline cache) ----------
// `go get earthmetrictime.com/go/emt` asks /go/emt?go-get=1 for a go-import meta tag. The fourth
// field, the module's subdirectory of the repository, is understood by Go 1.25 and later
// (https://go.dev/ref/mod#vcs-find). The adapters are separate modules in subdirectories of
// libs/go; their pages carry the same root path, which Go verifies against /go/emt.
const GO_ROOT = 'earthmetrictime.com/go/emt';
const GO_TREE = `${REPO}/tree/main/libs/go`;
// Each adapter is its own module with its own release tags (libs/go/emtpgx/vX.Y.Z), so its page names
// itself as the root with its own subdirectory; sharing the core's root makes Go 1.25 look in the wrong
// directory (see libs/go/RELEASING.md). cmd/emt is a package inside the core module.
const goHead = (root, dir) => `<meta name="go-import" content="${root} git ${REPO} ${dir}">
<meta name="go-source" content="${root} ${REPO}/tree/main/${dir} ${REPO}/tree/main/${dir}{/dir} ${REPO}/blob/main/${dir}{/dir}/{file}#L{line}">
<meta name="robots" content="noindex">
`;
for (const [sub, what, mod, dir] of [
  ['', 'the Go library', GO_ROOT, 'libs/go'],
  ['cmd/emt', 'the Go command-line tool', GO_ROOT, 'libs/go'],
  ['emtpgx', 'its adapter for the pgx PostgreSQL driver', GO_ROOT + '/emtpgx', 'libs/go/emtpgx'],
  ['emtgorm', 'its adapter for the GORM object mapper', GO_ROOT + '/emtgorm', 'libs/go/emtgorm']]) {
  const importPath = GO_ROOT + (sub ? '/' + sub : '');
  const tree = `${GO_TREE}${sub ? '/' + sub : ''}`;
  const cmd = sub === 'cmd/emt' ? `go install ${importPath}@latest` : `go get ${importPath}`;
  out.set(`go/emt/${sub ? sub + '/' : ''}index.html`, layout({
    slug: `go/emt${sub ? '/' + sub : ''}`, title: `Go: ${importPath}`, head: goHead(mod, dir), navSlug: 'get',
    desc: `The import path of ${what} for Earth Metric Time.`,
    body: `<div class="wrap"><header class="page-head"><p class="eyebrow">Go</p><h1><code>${esc(importPath)}</code></h1>
<p class="lede">The import path of ${what} for Earth Metric Time. Its source is in <a href="${esc(tree)}">libs/go${sub ? '/' + sub : ''}</a> of the code repository.</p></header>
<pre><code>${esc(cmd)}</code></pre>
<p>Needs Go 1.25 or later, which reads the module’s place in the repository from this page. <a href="/get/">Everything else there is to get</a>.</p></div>`,
  }));
}
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pagePaths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n') + `\n</urlset>\n`);
out.set('site.webmanifest', JSON.stringify({
  name: 'Earth Metric Time', short_name: 'EMT', start_url: '/', display: 'standalone',
  background_color: '#0d1017', theme_color: '#0d1017',
  icons: [{ src: '/assets/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/assets/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
}, null, 1) + '\n');
out.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);

const walk = (dir) => readdirSync(join(ROOT, dir)).flatMap((f) => statSync(join(ROOT, dir, f)).isDirectory() ? walk(`${dir}/${f}`) : [`${dir}/${f}`]);
// The timeline's pictures are cached as they are viewed, not fetched up front with the rest.
const assets = walk('assets').filter((f) => !/\/charts\/|\/time\/|LICENSE|\.txt$|og\.png$/.test(f)).map((f) => '/' + f);
const hash = createHash('sha256');
for (const [p, c] of out) hash.update(p).update(c);
for (const a of walk('assets')) hash.update(a).update(readFileSync(join(ROOT, a)));
const version = hash.digest('hex').slice(0, 12);
out.set('sw.js', `// Generated by build.mjs. Keeps the site usable offline: the network is tried first, so a
// published change is seen at once; the cache answers only when the network does not.
const CACHE = 'emt-${version}';
const SHELL = ${JSON.stringify([...pagePaths, ...assets])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('/404.html')))
  );
});
`);

// ---------- write, and remove what an earlier build wrote that this one did not ----------

const MANIFEST = join(ROOT, '.built.json');
const before = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : [];
for (const p of before) {
  if (out.has(p)) continue;
  rmSync(join(ROOT, p), { force: true });
  const dir = dirname(join(ROOT, p));
  if (dir !== ROOT && existsSync(dir) && readdirSync(dir).length === 0) rmSync(dir, { recursive: true });
}
for (const [p, c] of out) {
  mkdirSync(dirname(join(ROOT, p)), { recursive: true });
  writeFileSync(join(ROOT, p), c);
}
writeFileSync(MANIFEST, JSON.stringify([...out.keys()].sort(), null, 1) + '\n');
console.log(`built ${out.size} files: ${pagePaths.join(' ')}  (${docs.length} from content/, cache ${version})`);
