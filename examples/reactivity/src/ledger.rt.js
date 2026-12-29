import { view } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

class Entry {
  readonly id: uint64;
  readonly amount: int32;
  constructor(id: uint64, amount: int32) {
    this.id = id;
    this.amount = amount;
  }
}

// One instance per account. The host already owns the dense array.
const entries: [].<Entry> = host.currentLedger(Entry);
const importer = entries;
let start: uint64 = 0;
let selected: uint64 | null = null;
if (host.account() === "A") selected = 9007199254740993;
const page = view(entries).window(() => start, 4);

function select(id: uint64) {
  for (const row of page) {
    if (row.id === id) {
      selected = id;
      return;
    }
  }
}

const Statement = () => @jsx {
  <panel>
    <pager offset={start} change={next => { start = next; }} />
    @for (const row of page) @key(row.id) {
      const id = row.id;
      <line code={String(id)} amount={row.amount}
        active={selected === id} click={() => select(id)} />;
    }
  </panel>;
};
