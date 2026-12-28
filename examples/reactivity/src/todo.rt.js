import { memo } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

class Task {
  readonly id: string;
  accessor title: string;
  accessor done: boolean = false;
  constructor(id: string, title: string) {
    this.id = id;
    this.title = title;
  }
}
let tasks: [].<Task> = [new Task("a", "Report")];
@memo const left = tasks.filter(t => !t.done).length;

const Todos = () => @jsx {
  <panel>
    <label text={String(left)} />
    @for (const task of tasks) @key(task.id) {
      <label text={task.title} />;
    }
  </panel>;
};
