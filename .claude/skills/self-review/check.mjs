// Checks the current change against the project rules. See SKILL.md.
// Usage: node .claude/skills/self-review/check.mjs [base]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
process.chdir(git('rev-parse', '--show-toplevel'));

const base = git('merge-base', 'HEAD', process.argv[2] ?? 'origin/develop');
const errors = [];
const hints = [];

const template = /\.(html|component\.ts)$/;
const code = /\.ts$/;
const appFile = /^src\/app\//;
const spec = /\.spec\.ts$/;

const rules = [
  { files: spec, pattern: /\b(?:describe|it|test)\.(?:only|skip)\b/, error: 'focused or skipped test' },
  { files: code, pattern: /\bdebugger\b|console\.(?:log|debug)\(/, error: 'debug output' },
  { files: /./, pattern: /^(?:<{7} |>{7} |={7}$)/, error: 'merge conflict marker' },
  { files: code, skip: spec, pattern: /:\s*any\b|\bas any\b|<any>|\bas unknown as\b/, hint: 'type check switched off' },
  { files: code, pattern: /@(?:Input|Output)\(/, hint: 'use input() and output() in new components' },
  { files: template, pattern: /\*ng(?:If|For|Switch)|\[ngClass\]/, hint: 'use @if, @for and [class]' },
  { files: template, skip: spec, pattern: /\b(?:bg|text|border|ring|from|to)-(?:gray|zinc|neutral|stone)-\d/, hint: 'neutral colour is slate' },
  { files: template, skip: spec, pattern: /-\[#[0-9a-f]{3,8}\]/i, hint: 'colour outside the palette' },
  { files: template, skip: spec, pattern: /(?<![:\w-])bg-(?:white|slate-50)(?![\w/-])(?!.*dark:bg-)/, hint: 'surface without a dark: pair on this line' },
  { files: template, skip: spec, pattern: /(?<![[\w.])(?:placeholder|title|alt|aria-label)="[^"{]*\p{L}{2}/u, hint: 'text without a translation key' },
  { files: /\.html$/, pattern: />\s*[^<>{}@]*\p{L}{3}[^<>{}]*<\//u, hint: 'text without a translation key' },
  { files: template, skip: spec, pattern: /<(?:div|span|li|p)\b[^>]*\(click\)=/, hint: 'press target is not a button or a link' },
  { files: /\.(ts|css)$/, pattern: /@keyframes\s+(?:fadeIn|slideUp|slideDown|fade-in|slide-up)\b/, hint: 'animation already exists in styles.css' },
];

/** Added lines of every changed file, including files that git does not track yet. */
function addedLines() {
  const added = [];
  let file = '';
  let number = 0;
  for (const line of git('-c', 'core.quotePath=false', 'diff', '--unified=0', '--no-color', '--no-ext-diff', base, '--').split('\n')) {
    if (line.startsWith('+++ ')) file = line.replace(/^\+\+\+ (?:b\/)?/, '');
    else if (line.startsWith('@@')) number = Number(line.match(/\+(\d+)/)[1]);
    else if (line.startsWith('+')) added.push({ file, number: number++, text: line.slice(1) });
  }
  for (const path of untracked) {
    if (!/\.(ts|html|css|json|js|mjs)$/.test(path)) continue;
    readFileSync(path, 'utf8').split('\n').forEach((text, i) => added.push({ file: path, number: i + 1, text }));
  }
  return added;
}

const list = text => text.split('\n').filter(Boolean);
const untracked = list(git('-c', 'core.quotePath=false', 'ls-files', '--others', '--exclude-standard'));
const changed = list(git('-c', 'core.quotePath=false', 'diff', '--name-only', '--diff-filter=d', base, '--')).concat(untracked);

for (const { file, number, text } of addedLines()) {
  if (!appFile.test(file)) continue;
  for (const rule of rules) {
    if (!rule.files.test(file) || rule.skip?.test(file) || !rule.pattern.test(text)) continue;
    (rule.error ? errors : hints).push(`${file}:${number}  ${rule.error ?? rule.hint}`);
  }
}

for (const file of changed) {
  if (/(?:^|\/)serviceAccountKey|\.backup\.json$|(?:^|\/)\.env/.test(file)) errors.push(`${file}  must not be committed`);
  if (/^src\/assets\/images\/.*\.(?:jpe?g|png)$/.test(file)) hints.push(`${file}  new images are .webp`);
}
if (changed.some(file => /^src\/app\/models\/training/.test(file)) && !changed.includes('firestore.rules')) {
  hints.push('firestore.rules  training model changed: is every saved field allowed in isValidPlan?');
}

const flatten = (node, prefix = '') => Object.entries(node).flatMap(([key, value]) =>
  typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]);
const [uk, en] = ['uk', 'en'].map(lang =>
  new Map(flatten(JSON.parse(readFileSync(`src/assets/i18n/${lang}.json`, 'utf8')))));
for (const key of uk.keys()) if (!en.has(key)) errors.push(`en.json  no ${key}`);
for (const key of en.keys()) if (!uk.has(key)) errors.push(`uk.json  no ${key}`);
const params = text => [...new Set(text.match(/{{\s*\w+\s*}}/g)?.map(p => p.replace(/\s/g, '')))].sort().join();
for (const [key, text] of uk) {
  if (en.has(key) && params(text) !== params(en.get(key))) errors.push(`i18n  different {{parameters}} in ${key}`);
}

// Layers, see the app-architecture skill. A layer may import itself and everything after it.
const layers = ['pages', 'components', 'services', 'core', 'models'];
const layerOf = path => layers.indexOf(path.match(/^src\/app\/(\w+)\//)?.[1]);
const allowedImports = [
  /^src\/app\/core\/components\/base-editor\.component\.ts -> src\/app\/services\/(?:toast|confirmation)\.service$/,
  /^src\/app\/pages\/admin\/preview\//,
  /-> src\/app\/pages\/admin\/preview\//,
];
const page = path => path.match(/^src\/app\/pages\/((?:admin\/)?[\w-]+)\//)?.[1];
for (const file of changed) {
  if (!appFile.test(file) || /(?:\.spec|\.routes)\.ts$/.test(file) || !code.test(file) || layerOf(file) < 0) continue;
  for (const [, source] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    if (source === 'firebase/firestore' && !/^src\/app\/(?:services|core)\//.test(file)) {
      errors.push(`${file}  reads Firestore outside services`);
    }
    if (!source.startsWith('.')) continue;
    const target = posix.join(posix.dirname(file), source);
    if (layerOf(target) < 0 || allowedImports.some(edge => edge.test(`${file} -> ${target}`))) continue;
    if (layerOf(target) < layerOf(file)) errors.push(`${file}  ${layers[layerOf(file)]} must not import ${target}`);
    else if (page(file) && page(target) && page(file) !== page(target)) errors.push(`${file}  one page imports another: ${target}`);
  }
}

// Only whole keys are checked; keys put together at run time are not.
const groups = new Set([...en.keys()].map(key => key.split('.')[0]));
for (const path of readdirSync('src/app', { recursive: true }).map(p => `src/app/${p.replaceAll('\\', '/')}`)) {
  if (!/\.(ts|html)$/.test(path) || spec.test(path)) continue;
  for (const [, key] of readFileSync(path, 'utf8').matchAll(/['"`]([A-Z][A-Z_]*(?:\.[A-Z0-9_]+)+)['"`]/g)) {
    const isPrefix = [...en.keys()].some(known => known.startsWith(`${key}.`));
    if (groups.has(key.split('.')[0]) && !en.has(key) && !isPrefix) errors.push(`${path}  unknown translation key ${key}`);
  }
}

for (const error of errors) console.log(`ERROR ${error}`);
for (const hint of hints) console.log(`LOOK  ${hint}`);
console.log(`${changed.length} changed files, ${errors.length} errors, ${hints.length} hints`);
process.exitCode = errors.length ? 1 : 0;
