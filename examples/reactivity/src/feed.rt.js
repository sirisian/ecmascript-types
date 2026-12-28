import { effect } from "./reactivity.js";

let room = { name: "news" };
let headline: string = "";

function choose(name: string) {
  room = { name: name };
  headline = "";
}
const stop = effect.scoped(() => room, (target, run) => {
  const release = host.listen(target.name, text => {
    if (!run.closed && target === room) headline = text;
  });
  run.defer(release);
});
