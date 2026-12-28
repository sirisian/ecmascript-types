import { memo, effect } from "./reactivity.js";

let now: number = host.clock();
let deadline: number = now + 5000;
@memo const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
const stop = effect(() => seconds, host.countdown);

function refresh() { now = host.clock(); }
function extend(ms: number) {
  refresh();
  deadline = Math.max(now, deadline) + ms;
}
const stopWake = effect.scoped(() => true, (_, run) => {
  run.defer(host.onWake(() => {
    if (!run.closed) refresh();
  }));
});
function close() { stopWake(); stop(); }
