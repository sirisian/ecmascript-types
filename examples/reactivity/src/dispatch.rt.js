import { memo, effect, view } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

class Job {
  readonly id: string;
  accessor title: string;
  accessor rank: uint8;
  accessor permitted: boolean = true;
  accessor done: boolean = false;

  constructor(id: string, title: string, rank: uint8) {
    this.id = id;
    this.title = title;
    this.rank = rank;
  }
}

const jobs: [].<Job> = [
  new Job("A", "Clear inlet", 2),
  new Job("B", "Check lift", 1),
  new Job("C", "Patch canopy", 1)
];
const retired = jobs[1];
const intake = jobs;
const watches: [].<string> = ["D", "B", "D", "A"];
let query: string = "";

const uniqueJobs = view(jobs).indexBy(j => j.id);
const open = uniqueJobs.filter(j =>
  j.permitted && !j.done && j.title.toLowerCase().includes(query)
).indexBy(j => j.id);
const priority = view(watches).lookupBy(open, id => id)
  .distinctBy(j => j.id).take(2);
const queue = priority.concat(open.sortBy(j => j.rank)).distinctBy(j => j.id);
const closed = uniqueJobs.filter(j => j.permitted && j.done);
@memo const heading = String(queue.length) + " in dispatch";
const stopTitle = effect(() => heading, host.setTitle);

function finish(id: string) {
  // Read the current authorized result at event time.
  const job = queue.snapshot().find(j => j.id === id);
  if (job === undefined) return false;
  job.done = true;
  return true;
}

const Dispatch = () => @jsx {
  <panel>
    <input value={query} change={s => { query = s.trim().toLowerCase(); }} />
    <label text={heading} />
    <queue>
      @for (const j of queue) @key(j.id) {
        const id = j.id;
        <button text={j.title} click={() => finish(id)} />;
      }
    </queue>
    <archive>
      @for (const j of closed) @key(j.id) {
        <label text={j.title} />;
      }
    </archive>
  </panel>;
};

// Simulate delayed events from the original controls.
const finishB = () => finish("B");
const finishA = () => finish("A");
