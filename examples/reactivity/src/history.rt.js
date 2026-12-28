import { memo, effect, Changes } from "./reactivity.js";

const tags: [].<string> = ["red", "blue"];
const original = tags;
@memo const label = tags.join(" / ");
const stop = effect(() => label, host.tags);
const history = Changes.observe(tags, host.record);

function replaceFirst(name: string) {
  original.splice(0, 1, name);
}
function previewAndRevert(name: string) {
  const before = tags[0];
  Changes.group(() => {
    replaceFirst(name);
    Changes.group(() => replaceFirst(before));
  });
}
