import { memo } from "./reactivity.js";

let linked: boolean = true;
let expanded: boolean = false;
let base: number = 10;

function orZero(read: () => number): number {
  try { return read(); }
  catch (error) {
    if (host.isCycle(error)) return 0;
    throw error;
  }
}
function readFirst(): number {
  if (!linked) return base;
  if (!expanded) return second + 1;
  return orZero(() => second) + orZero(() => third);
}
function readSecond(): number { return first + 1; }
function readThird(): number { return orZero(() => second) + 2; }

@memo const first = readFirst();
@memo const second = readSecond();
@memo const third = readThird();

function display(read: () => number): string {
  try { return String(read()); }
  catch (error) {
    if (host.isCycle(error)) return "#CYCLE";
    throw error;
  }
}
@memo const left = display(() => first);
@memo const right = display(() => second);
@memo const extra = expanded ? display(() => third) : "—";
