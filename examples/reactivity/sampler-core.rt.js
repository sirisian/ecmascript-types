import { memo, effect, Changes } from "./reactivity.js";

// The audio editor and its older controls already share this storage.
const bank: [].<uint8> = [8, 24, 40, 32];
bank.reserve(12);
Object.defineProperty(bank, "2", { writable: false });
const legacy = bank;
let ref first = legacy[0];
const pair = legacy.window.<2>(0);

@memo const second = bank[1];
@memo const borrowed = pair[0];
@memo const logical = bank[0];

function* paste() {
  yield 20;
  legacy[0] = 16;
  yield "bad";
}
function* scrub() {
  for (const ref sample of bank) yield sample;
}
const cursor = scrub();

export const editor = {
  bank,
  meter: render => effect(() => second, render),
  read: () => [logical, second],
  readPair: () => borrowed,
  readFirst: () => first,
  edit() { first = 12; pair[1] = 28; },
  paste() {
    const input: any = paste();
    legacy.splice(1, 1, ...input);
  },
  replace() { return Changes.group(() => bank.splice(1, 2, 36, 44)); },
  repeat() { return legacy.splice(1, 1, 36); },
  pause() { return cursor.next(); },
  append(value: any) { return legacy.push(value); },
  nudge() { pair[1] = 20; },
  close() { cursor.return(); },
  grow() { bank.reserve(bank.capacity + 1); }
};
