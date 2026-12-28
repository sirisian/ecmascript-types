import { memo, view, Changes } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

class Role {
  readonly id: string;
  accessor label: string;
  accessor allowed: boolean = true;

  constructor(id: string, label: string) {
    this.id = id;
    this.label = label;
  }
}
const catalog: [].<Role> = [
  new Role("opener", "Opener"), new Role("reviewer", "Reviewer"),
  new Role("editor", "Editor"), new Role("owner", "Owner"),
  new Role("author", "Author"), new Role("auditor", "Auditor"),
  new Role("manager", "Manager")
];
const pins: [].<string> = ["opener"];
const history: [].<string> = ["reviewer", "opener", "editor", "reviewer", "owner"];
let query: string = "";
let selected: string | null = null;
@memo const pinnedIds = new Set.<string>(pins);

const eligible = view(catalog).filter(r =>
  r.allowed && r.label.toLowerCase().includes(query.trim().toLowerCase())
);
const defaults = view(pins).lookupBy(eligible, id => id, r => r.id);
const resolved = view(history).lookupBy(eligible, id => id, r => r.id);
const ordered = eligible.sortBy(r => r.label);

const recent = resolved.filter(r => !pinnedIds.has(r.id))
  .distinctBy(r => r.id).take(2);
const options = defaults.concat(recent, ordered).distinctBy(r => r.id);

// Alternative display with a complete catalog and separately keyed sections.
const shortcuts = resolved.distinctBy(r => r.id).take(2);
const repeated = defaults.concat(shortcuts, ordered);

function choose(id: string) {
  // Recheck the current visible choice, including access, at command time.
  if (!options.snapshot().some(r => r.id === id)) return;
  Changes.group(() => {
    selected = id;
    history.splice(0, 0, id);
    if (history.length > 8) history.splice(8);
  });
}
const Picker = () => @jsx {
  <role-picker value={selected} change={choose}>
    <option disabled text="Choose a role…" />
    @for (const r of options) @key(r.id) {
      <option value={r.id} text={r.label} />;
    }
  </role-picker>;
};
