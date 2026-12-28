import { memo, effect, Changes } from "./reactivity.js";

class Row {
  #checked: boolean = false;
  get checked(): boolean { return this.#checked; }
  toggle() { this.#checked = !this.#checked; }
}
const a = new Row();
const b = new Row();
const c = new Row();
let rows: [].<Row> = [a, b, c];
const saved = b;

function summarize(): string {
  if (!rows.length) return "empty";
  if (rows.every(row => row.checked)) return "all";
  return rows.some(row => row.checked) ? "some" : "none";
}
@memo const header = summarize();
const stop = effect(() => header, host.header);

function toggleAll() {
  const desired = header !== "all";
  Changes.group(() => {
    for (const row of rows) if (row.checked !== desired) row.toggle();
  });
}
