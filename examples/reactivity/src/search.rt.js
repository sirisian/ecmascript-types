import { effect } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

let intent = { term: "" };
let result: string = "";

function edit(text: string) {
  intent = { term: text.trim() };
  result = intent.term ? "Waiting" : "";
}
const stop = effect.scoped(() => intent, (request, run) => {
  if (!request.term) return;
  run.defer(host.after(200, () => {
    if (run.closed || request !== intent) return;
    host.search(request.term, hit => {
      if (!run.closed && request === intent) result = hit;
    });
  }));
});

const Search = () => @jsx {
  <panel>
    <input change={edit} />
    <label text={result} />
  </panel>;
};
