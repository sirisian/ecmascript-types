import { memo, view, Changes } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

const bank: [].<uint8> = [8, 24, 40, 32];
bank.reserve(12);
Object.defineProperty(bank, "2", { writable: false });
const legacy = bank;
let ref first = legacy[0];
const pair = legacy.window.<2>(0);
const strip = view(bank).window(() => 0, 5);
@memo const second = bank[1];
@memo const borrowed = pair[0];

const Sampler = () => @jsx {
  <panel>
    <meter value={second} />
    <wave>
      @for (const i of 0..<strip.length) @key(i) {
        <bar step={i} value={strip[i]} />;
      }
    </wave>
  </panel>;
};

function* paste() {
  yield 20;
  legacy[0] = 16;              // external edit during argument collection
  yield "bad";
}
function* scrub() {
  for (const ref sample of bank) yield sample;
}
