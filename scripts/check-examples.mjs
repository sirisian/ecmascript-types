// Run from any directory with node scripts/check-examples.mjs [path to engine262.mjs].
// A run marker checks normal completion. A throws marker requires a runtime
// TypeError. A static marker requires a StaticTypeError before ScriptBody.
// Setup blocks are checked, then prepended to each example in a
// fresh realm. A named setup only applies to a matching "with" in that file.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const engine = process.argv[2] ? resolve(process.argv[2])
  : resolve(root, '../engine262-proposal-runtime-types/lib/engine262.mjs');
const { Agent, EnsureCompletion, ManagedRealm, setSurroundingAgent } = await import(pathToFileURL(engine));

function evaluate(source, kind) {
  const agent = new Agent({ features: ['runtime-types'] });
  setSurroundingAgent(agent);
  const realm = new ManagedRealm();
  let entered = false;
  agent.hostDefinedOptions.onNodeEvaluation = (node) => {
    if (node.type === 'ScriptBody') entered = true;
  };
  const result = EnsureCompletion(realm.evaluateScriptSkipDebugger(source));
  if (kind === 'static') {
    if (!entered && result.Type === 'throw' && result.Value.Prototype === realm.Intrinsics['%StaticTypeError.prototype%']) return;
    throw new Error('Expected an early StaticTypeError');
  }
  if (kind === 'throws') {
    if (entered && result.Type === 'throw' && result.Value.Prototype === realm.Intrinsics['%TypeError.prototype%']) return;
    if (result.Type === 'normal') throw new Error('Expected a runtime TypeError');
  } else if (result.Type === 'normal') {
    return;
  }
  throw new Error(result.Value?.HostDefinedMessageString ?? 'Unexpected completion');
}

const files = execFileSync('git', ['ls-files', '-z', '--', '*.md'], { cwd: root, encoding: 'utf8' });
let total = 0;
let failed = 0;
for (const name of files.split('\0').filter(Boolean)) {
  const text = readFileSync(resolve(root, name), 'utf8').replaceAll('\r\n', '\n');
  const setup = new Map();
  for (const match of text.matchAll(/^<!-- run(?:: ([^\n]*?))? -->[ \t]*$/gm)) {
    const line = text.slice(0, match.index).split('\n').length;
    total++;
    try {
      const block = /^\s*```js[ \t]*\n([\s\S]*?)^```[ \t]*$/m.exec(text.slice(match.index + match[0].length));
      if (!block || block.index !== 0) throw new Error('Expected a JavaScript fence immediately after the marker');
      const mode = /^(run|throws|static|setup|with)(?: ([a-z][a-z0-9-]*))?$/.exec(match[1] ?? 'run');
      if (!mode || (mode[2] && !['setup', 'with'].includes(mode[1]))) throw new Error('Unknown example marker');
      const [, kind, group = ''] = mode;
      if (kind === 'with' && !setup.has(group)) throw new Error('Unknown setup group');
      const source = (setup.get(group) ?? '') + block[1] + '\n';
      evaluate(source, kind);
      if (kind === 'setup') setup.set(group, source);
    } catch (error) {
      failed++;
      console.error(`${name}:${line} ${error.message}`);
    }
  }
}
console.log(`${total - failed} of ${total} example blocks passed`);
if (failed || !total) process.exitCode = 1;
