import { memo, effect, Changes } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

let text: string = "1";
let units: number = 1;
@memo const parsed = /^[0-9]{1,4}$/.test(text) ? Number(text) : null;
@memo const canApply = parsed !== null;
const stop = effect(() => parsed, host.preview);

function apply() {
  const value = parsed;
  if (value === null) return;
  Changes.group(() => {
    units = value;
    text = String(value);
  });
}

const Quantity = () => @jsx {
  <panel>
    <input value={text} change={s => { text = s; }} />
    <button text="Apply" enabled={canApply} click={apply} />
  </panel>;
};
