// Rebuilds src/get.json, the list behind the "get it" page, from the code repository:
// one entry per directory under libs/, apps/ and os/ that has a STATUS.md.
//   node tools/refresh-get.mjs [path/to/metric-time]      (also run by `node build.mjs --sync`)
//
// For each entry it records, from that directory's own files:
//   status     "untested" when STATUS.md is headed UNTESTED, otherwise "tested"
//   line       the first paragraph of STATUS.md that says what was run, in its author's words
//   qualifier  the limit on "tested" that paragraph states (e.g. "on Linux only")
//   adapts     for libraries, the types named in the README's adapter table
// Anything under "overrides" in src/get.json is kept as it is and wins over the generated
// value, field by field: that is where hand-written names, qualifiers and "adapts" live.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/get.json');
const NAMES = {
  c: 'C', cpp: 'C++', go: 'Go', rust: 'Rust', swift: 'Swift', python: 'Python', py: 'Python', js: 'JavaScript and TypeScript',
  javascript: 'JavaScript and TypeScript', java: 'Java', kotlin: 'Kotlin', dotnet: '.NET (C#)', ruby: 'Ruby', php: 'PHP', perl: 'Perl',
  sql: 'SQL (PostgreSQL, MySQL, MariaDB, SQL Server, SQLite)', dart: 'Dart', elixir: 'Elixir', haskell: 'Haskell', julia: 'Julia', lua: 'Lua', r: 'R', zig: 'Zig', clojure: 'Clojure', scala: 'Scala', flutter: 'Flutter', spreadsheets: 'Spreadsheets (Excel, LibreOffice, Google Sheets)',
  'browser-extension': 'Browser extension (Chrome and Firefox)', cli: 'The `emt` command-line tool', apple: 'iPhone, iPad, Apple Watch and Mac', android: 'Android', linux: 'Linux', windows: 'Windows', macos: 'macOS',
};
const GROUPS = ['libs', 'apps', 'os'];

const clip = (text) => {
  if (text.length <= 330) return text;
  const cut = text.slice(0, 330);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.** '));
  return end > 80 ? cut.slice(0, end + 1) + (cut[end + 1] === '*' ? '**' : '') : cut.replace(/\s+\S*$/, '') + ' …';
};

/** The first paragraph of prose in a STATUS.md that says what was run: no headings, tables, lists or code. */
function firstParagraph(md) {
  const paras = md.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n/).map((p) => p.trim())
    .filter((p) => p && !/^(#|\||[-*] |\d+\. |>|<)/.test(p)).map((p) => p.replace(/\s+/g, ' '));
  const telling = paras.slice(0, 4).find((p) => /\b(run|ran|tested|verified|built|compiled|executed|UNTESTED)\b/i.test(p));
  return clip(telling || paras[0] || '');
}

/** The limit the status paragraph itself puts on "tested". */
function qualifierOf(status, line) {
  if (status === 'untested') return 'never run on its own platform';
  return /\bLinux\b/.test(line) ? 'on Linux only' : '';
}

/** Types named in the first column of a README's adapter table. */
function adaptsOf(readme) {
  const m = /^#+ .*adapter.*$/im.exec(readme);
  if (!m) return '';
  const rows = readme.slice(m.index).split('\n').filter((l) => l.startsWith('|')).slice(2, 12);
  const names = [];
  for (const r of rows) {
    const cell = r.split('|')[1] || '';
    const code = /`([^`]+)`/.exec(cell);
    if (code && !/unix|nanosecond|string|==|hash/i.test(cell) && names.length < 4) names.push(code[1]);
  }
  return names.join(', ');
}

export function refreshGet(code) {
  if (!existsSync(code)) throw new Error(`code repository not found at ${code}`);
  const before = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const items = [];
  for (const group of GROUPS) {
    const dir = join(code, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      const statusFile = join(dir, name, 'STATUS.md');
      if (!statSync(join(dir, name)).isDirectory() || !existsSync(statusFile)) continue;
      const md = readFileSync(statusFile, 'utf8');
      const head = md.split('\n').slice(0, 14).join('\n');
      const status = /^#+\s*UNTESTED\b|^\*\*UNTESTED/m.test(head) ? 'untested' : 'tested';
      const line = firstParagraph(md);
      const item = { group, path: `${group}/${name}`, name: NAMES[name] || name, status, line, qualifier: qualifierOf(status, line) };
      const readme = join(dir, name, 'README.md');
      if (group === 'libs' && existsSync(readme)) item.adapts = adaptsOf(readFileSync(readme, 'utf8'));
      items.push(item);
    }
  }
  let commit = '';
  try { commit = execFileSync('git', ['-C', code, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
  writeFileSync(OUT, JSON.stringify({ commit, items, overrides: before.overrides || {} }, null, 1) + '\n');
  return items;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const items = refreshGet(process.argv[2] || join(ROOT, '..', 'metric-time'));
  for (const i of items) console.log(`${i.status.padEnd(9)} ${i.path.padEnd(24)} ${i.name}`);
  console.log(`wrote src/get.json (${items.length} entries)`);
}
