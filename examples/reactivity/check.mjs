import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const text = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const digest = source => createHash('sha256').update(source).digest('hex');
const nonempty = value => typeof value === 'string' && value.trim() !== '';

function checkLinks(base, markdown) {
  for (const [, link] of markdown.matchAll(/\]\(([^)]+)\)/g)) {
    const [path, anchor] = link.split('#');
    const target = text(join(base, path || 'reactivity.md'));
    if (anchor) {
      const anchors = [...target.matchAll(/^#+ (.+)$/gm)].map(m => m[1].toLowerCase().replaceAll(' ', '-'));
      assert(anchors.includes(anchor), link);
    }
  }
}

export function collect(base = root) {
  const dir = join(base, 'examples/reactivity');
  const document = text(join(base, 'reactivity.md'));
  assert(text(join(base, 'README.md')).split('## Extensions\n')[1]?.includes('](reactivity.md)'));
  checkLinks(base, document);
  const manifest = text(join(dir, 'cases.json'));
  const { version, cases, jsx } = JSON.parse(manifest);
  assert.equal(version, 1);
  const files = new Map([['cases.json', manifest]]);
  const bridge = text(join(dir, 'reactivity.js'));
  assert.equal(bridge, 'export { memo, effect, Changes, isCycle, view } from "std:reactivity";\n');
  files.set('reactivity.js.txt', bridge);
  for (const name of ['layout.js', 'view-types.rt.js', 'render-trace.js']) files.set(name + '.txt', text(join(dir, name)));
  const studio = text(join(dir, 'studio-core.rt.js'));
  assert.equal(studio, text(join(dir, 'src/studio.rt.js')).split('const historySession')[0]
    .replace(/^import jsx.*\n/m, ''), 'review studio core');
  files.set('studio-core.rt.js.txt', studio);
  const sampler = text(join(dir, 'sampler-core.rt.js'));
  assert(sampler.startsWith('import { memo, effect, Changes } from "./reactivity.js";\n'));
  assert.equal(digest(sampler), 'b04b13ca93f636441cc6e44b4478e4c16f6b8e08d34ac82b78cc29c3b0b31337', 'review sample editor');
  const mount = sampler.slice(sampler.indexOf('const bank:'), sampler.indexOf('\n\nfunction* paste'));
  assert(document.includes('```js\n' + mount + '\n```'), 'sample editor source');
  files.set('sampler-core.rt.js.txt', sampler);
  const example = text(join(base, 'examples/jsx.md'));
  for (const part of ['macro', 'demo']) {
    const heading = '## The ' + part[0].toUpperCase() + part.slice(1);
    const section = example.split(heading + '\n')[1]?.split('\n## ')[0];
    const source = section?.match(/^```js\n([\s\S]*?\n)```$/m)?.[1];
    assert(source && digest(source) === jsx[part], 'Review JSX ' + part + ' digest');
    files.set(part + '.js.txt', source);
  }
  const ids = new Set();
  for (const c of cases) {
    const { id, input, steps, fields } = c;
    assert(/^[a-z][a-z0-9-]*$/.test(id) && !ids.has(id), 'Duplicate or invalid ID ' + id);
    ids.add(id);
    assert.equal(input, 'src/' + id + '.rt.js');
    assert(document.includes('[' + id + '](examples/reactivity/' + input + ') | ' + steps.length + ' |'), id + ' checkpoints');
    assert.equal(c.status, c.phases.every(phase => phase <= 7) ? 'executable' : 'deferred');
    assert(['application', 'pattern', 'smoke'].includes(c.group));
    assert(c.phases.length && c.phases.every(n => Number.isInteger(n) && n >= 1 && n <= 9));
    assert(/^sec-[a-z-]+$/.test(c.clause));
    assert([c.owner, c.reads, c.target, c.cleanup, c.history].every(nonempty), id);
    assert.equal(c.drain, 'after each command and on mount');
    assert.equal(c.comparison, 'ordered fields');
    assert(fields.length && fields.every(nonempty) && new Set(fields).size === fields.length);
    assert(steps.length);
    const variants = c.variants ?? [];
    for (const variant of variants) {
      assert(Number.isInteger(variant.after) && variant.after >= 0 && variant.after <= steps.length, id);
    }
    const observations = [...steps, ...variants];
    for (const step of observations) {
      assert(nonempty(step.action) && step.commands.every(nonempty), id);
      assert(Array.isArray(step.expected) && step.expected.length === fields.length, id + ' / ' + step.action);
    }
    const source = text(join(dir, input));
    const imports = source.split('\n').filter(line => /^\s*import\b/.test(line));
    const usesJSX = source.includes('@jsx');
    assert.equal(c.mode, usesJSX ? 'typed+jsx' : 'typed');
    const body = source.split('\n').slice(imports.length).join('\n');
    const actions = observations.flatMap(row => row.commands).join('\n');
    const names = ['memo', 'effect', 'view', 'Changes'].filter(name =>
      new RegExp('\\b' + name + '\\b').test(body + '\n' + actions));
    const required = ['import { ' + names.join(', ') + ' } from "./reactivity.js";'];
    if (usesJSX) required.push('import jsx from "./jsx.js" with { preprocessor: "true" };');
    assert.deepEqual(imports, required, id + ' imports');
    assert.equal(digest(source), c.sha256, id + ' source');
    if (id === 'bindings') assert(document.includes('```js\n' + source + '```'), 'milestone source');
    files.set(id + '.rt.js.txt', source);
  }
  assert.deepEqual(readdirSync(join(dir, 'src')).sort(), [...ids].map(id => id + '.rt.js').sort());
  return files;
}

export function compare(files, engine, sync = false) {
  const dest = join(engine, 'test/engine262/runtime-types/reactivity/fixtures');
  assert.equal(JSON.parse(text(join(engine, 'package.json'))).name, '@engine262/engine262');
  if (sync) {
    mkdirSync(dest, { recursive: true });
    for (const [name, value] of files) writeFileSync(join(dest, name), value);
  }
  assert.deepEqual(readdirSync(dest).sort(), [...files.keys()].sort(), 'Fixture inventory differs');
  for (const [name, expected] of files) {
    assert(text(join(dest, name)) === expected, name + ' differs from design');
  }
}

if (import.meta.filename === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const sync = args[0] === '--sync';
  if (sync) args.shift();
  assert(args.length <= 1 && (!sync || args.length === 1) && !args[0]?.startsWith('-'),
    'Usage: node check.mjs [--sync] [engine-checkout]');
  const files = collect();
  if (args.length) compare(files, args[0], sync);
  console.log('Checked ' + (files.size - 4) + ' modules, manifest and JSX sources' + (args.length ? ' against engine' : ''));
}
