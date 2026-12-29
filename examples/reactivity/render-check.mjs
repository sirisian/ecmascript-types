// Generate layout instructions for render-check.py using the same fixture
// and reconciliation code as the interpreter. No toolkit in the engine.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const { controlsTrace } = runInNewContext(source('layout.js') + '\n' + source('render-trace.js') + '\n({controlsTrace})');
let flush;
const frames = [];
function schedule(read, deliver) {
  flush = () => deliver(read());
  return () => { flush = () => {}; };
}
function paint(panel) {
  const controls = ['input', 'select'].flatMap(type => panel.nodes(type).map(n => ({
    type, id: n.id, value: n.props.value, change: !!n.events.change
  })));
  const options = panel.nodes('option').map(n => [n.props.text, n.props.value]);
  frames.push({ controls, options, listeners: panel.listeners });
}
function focus(panel, node, start, end) {
  frames.at(-1).focus = [node.id, start, end];
  panel.select(node, start, end);
}
function inspect(panel, node) {
  const { node: current, start, end } = panel.focus;
  frames.at(-1).inspect = [node.id, start, end];
  return node.type === 'input' ? [current === node, start, end] : [current === node];
}
const trace = controlsTrace(schedule, null, paint, focus, inspect);
flush();
for (const step of ['start', 'replace', 'hide', 'revoke', 'close']) {
  trace[step]();
  flush();
}
assert.equal(JSON.stringify(trace.log), JSON.stringify([
  [3, true, 1, 2, 'recent/B', 4], [true, '190', true, 1, 2, 3],
  ['B', '', true, 2], ['recent/B', true, 3], false, ['', 'B', 1], [false, 0, 'B', 1]
]));
console.log(JSON.stringify(frames));
