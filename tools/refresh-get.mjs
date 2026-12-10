// Rebuilds src/get.json, the list behind the "get it" page, from the code repository:
// one entry per directory under libs/, apps/ and os/ that has a STATUS.md.
//   node tools/refresh-get.mjs [path/to/metric-time]      (also run by `node build.mjs --sync`)
//
// For each entry it records the status ("untested" when STATUS.md is headed UNTESTED, otherwise
// "tested") and the first paragraph of STATUS.md, in its author's own words. To word an entry by
// hand, edit src/get.json and add "pinned": true — pinned names, statuses and lines are kept.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/get.json');
const NAMES = {
  c: 'C', cpp: 'C++', go: 'Go', rust: 'Rust', swift: 'Swift', python: 'Python', py: 'Python', js: 'JavaScript and TypeScript',
  javascript: 'JavaScript and TypeScript', java: 'Java', kotlin: 'Kotlin', dotnet: '.NET (C#)', ruby: 'Ruby', php: 'PHP', perl: 'Perl',
  sql: 'SQL', apple: 'iPhone, iPad, Apple Watch and Mac', android: 'Android', linux: 'Linux', windows: 'Windows', macos: 'macOS',
};
const GROUPS = ['libs', 'apps', 'os'];

/** The first paragraph of prose in a STATUS.md: no headings, tables, lists or code. */
function firstParagraph(md) {
  const paras = md.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n/).map((p) => p.trim());
  const para = paras.find((p) => p && !/^(#|\||[-*] |\d+\. |>|<)/.test(p)) || '';
  let text = para.replace(/\s+/g, ' ');
  if (text.length > 330) {
    const cut = text.slice(0, 330);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.** '));
    text = end > 80 ? cut.slice(0, end + 1) + (cut[end + 1] === '*' ? '**' : '') : cut.replace(/\s+\S*$/, '') + ' …';
  }
  return text;
}

export function refreshGet(code) {
  if (!existsSync(code)) throw new Error(`code repository not found at ${code}`);
  const before = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { items: [] };
  const old = new Map(before.items.map((i) => [i.path, i]));
  const items = [];
  for (const group of GROUPS) {
    const dir = join(code, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      const status = join(dir, name, 'STATUS.md');
      if (!statSync(join(dir, name)).isDirectory() || !existsSync(status)) continue;
      const md = readFileSync(status, 'utf8');
      const path = `${group}/${name}`;
      const head = md.split('\n').slice(0, 14).join('\n');
      const fresh = {
        group, path,
        name: NAMES[name] || name,
        status: /^#+\s*UNTESTED\b|^\*\*UNTESTED/m.test(head) ? 'untested' : 'tested',
        line: firstParagraph(md),
      };
      const prev = old.get(path);
      items.push(prev && prev.pinned ? { ...fresh, name: prev.name, status: prev.status, line: prev.line, pinned: true } : fresh);
    }
  }
  let commit = '';
  try { commit = execFileSync('git', ['-C', code, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
  writeFileSync(OUT, JSON.stringify({ commit, items }, null, 1) + '\n');
  return items;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const items = refreshGet(process.argv[2] || join(ROOT, '..', 'metric-time'));
  for (const i of items) console.log(`${i.status.padEnd(9)} ${i.path.padEnd(14)} ${i.name}`);
  console.log(`wrote src/get.json (${items.length} entries)`);
}
