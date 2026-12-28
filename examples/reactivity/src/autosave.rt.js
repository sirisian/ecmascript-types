import { memo, effect } from "./reactivity.js";

let draft: string = "A";
let saved: string = "A";
let busy: boolean = false;
let paused: boolean = false;

@memo const next = busy || paused || draft === saved ? null : draft;
const stop = effect(() => next, text => {
  if (text === null) return;
  busy = true;
  try {
    host.save(text, ok => {
      if (ok) saved = text;
      else paused = true;
      busy = false;
    });
  } catch (error) {
    paused = true;
    busy = false;
    host.report(error);
  }
});

function retry() { paused = false; }
