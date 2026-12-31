import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collect, compare } from './check.mjs';

test('all application checkpoints, including host-only steps, have a pinned source', () => {
  const { cases } = JSON.parse(collect().get('cases.json'));
  assert.deepEqual(cases.filter(c => c.status === 'executable').map(c => c.id).sort(),
    ['addresses', 'autosave', 'bindings', 'bulk', 'cart', 'clock', 'cycle', 'dispatch', 'editor', 'feed', 'history', 'ledger', 'picker', 'playlist', 'sampler', 'search', 'studio', 'todo']);
  const groups = Object.groupBy(cases, c => c.group);
  const counts = group => Object.fromEntries(group.map(c => [c.id, c.steps.length]));
  assert.deepEqual(counts(groups.pattern), {
    addresses: 9, cart: 6, search: 9, autosave: 12, feed: 7, editor: 8, clock: 8, bulk: 11, history: 6, cycle: 11,
  });
  assert.deepEqual(counts(groups.application), { dispatch: 8, studio: 9, sampler: 9, ledger: 8, playlist: 6 });
  assert.deepEqual(counts(groups.smoke), { bindings: 5, todo: 5, picker: 8 });
});

test('reject missing observations, broken imports, stale JSX, links and engine drift', t => {
  const base = mkdtempSync(join(tmpdir(), 'reactivity-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  for (const path of ['README.md', 'reactivity.md', 'examples/jsx.md', 'examples/linq.md', 'examples/reactivity',
    'array-numeric-arguments.md', 'array-insertion-initialization.md', 'array-growth-initialization.md',
    'scalar-rest-storage.md', 'typed-store-observations.md', 'typed-storage-deletion.md',
    'memorylayout.md', 'derived-view-validity.md', 'soa-reference-liveness.md', 'threading.md',
    'references.md', 'reference-loop-liveness.md', 'counts.md']) {
    cpSync(new URL('../../' + path, import.meta.url), join(base, path), { recursive: true });
  }
  const files = collect(base);
  const manifest = files.get('cases.json');
  const path = join(base, 'examples/reactivity/cases.json');
  for (const change of [
    m => { m.cases[1].id = m.cases[0].id; },
    m => { m.cases[0].input = '../oops'; },
    m => { m.cases[0].steps.pop(); },
    m => { m.cases[0].steps[0].expected.pop(); },
    m => { m.cases[0].variants[0].after = -1; },
    m => { m.cases[0].steps[1].commands = ['Changes.group(switchToRight)']; },
    m => { m.cases[0].status = 'deferred'; },
    m => { m.jsx.macro = m.jsx.demo; },
  ]) {
    const copy = JSON.parse(manifest);
    change(copy);
    writeFileSync(path, JSON.stringify(copy));
    assert.throws(() => collect(base), assert.AssertionError);
  }
  writeFileSync(path, manifest);
  const bridge = join(base, 'examples/reactivity/reactivity.js');
  writeFileSync(bridge, 'export function memo() {}');
  assert.throws(() => collect(base), assert.AssertionError);
  writeFileSync(bridge, files.get('reactivity.js.txt'));
  const studio = join(base, 'examples/reactivity/studio-core.rt.js');
  writeFileSync(studio, files.get('studio-core.rt.js.txt').replace('Sea', 'Red'));
  assert.throws(() => collect(base), /review studio core/);
  writeFileSync(studio, files.get('studio-core.rt.js.txt'));
  const editor = join(base, 'examples/reactivity/sampler-core.rt.js');
  writeFileSync(editor, files.get('sampler-core.rt.js.txt').replace('first = 12', 'first = 15'));
  assert.throws(() => collect(base), /review sample editor/);
  writeFileSync(editor, files.get('sampler-core.rt.js.txt'));
  const input = join(base, 'examples/reactivity/src/cart.rt.js');
  writeFileSync(input, files.get('cart.rt.js.txt').replace('./reactivity.js', './missing.js'));
  assert.throws(() => collect(base), /cart imports/);
  writeFileSync(input, files.get('cart.rt.js.txt'));
  writeFileSync(join(base, 'reactivity.md'), '\n[broken](examples/jsx.md#missing)', { flag: 'a' });
  assert.throws(() => collect(base), /#missing/);

  const engine = join(base, 'engine');
  mkdirSync(engine);
  writeFileSync(join(engine, 'package.json'), '{"name":"@engine262/engine262"}');
  compare(files, engine, true);
  writeFileSync(join(engine, 'test/engine262/runtime-types/reactivity/fixtures/demo.js.txt'), 'stale');
  assert.throws(() => compare(files, engine), /demo.js.txt differs/);
});
