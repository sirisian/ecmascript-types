import { memo, view, Changes } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

class Clip {
  readonly token: string;
  readonly song: string;
  constructor(token: string, song: string) {
    this.token = token;
    this.song = song;
  }
}
const track: [].<Clip> = [
  new Clip("a", "Intro"), new Clip("b", "Echo"),
  new Clip("c", "Break"), new Clip("d", "Echo")
];
const lane = view(track);
const twice = lane.concat(lane);
@memo const total = twice.length;
const passes: [].<string> = ["Live", "Encore"]; // static section names
const Show = () => @jsx {
  <panel>
    <label text={String(total)} />
    @for (const pass of passes) @key(pass) {
      <section name={pass}>
        @for (const clip of lane) @key(clip.token) {
          const token = clip.token;
          <song text={clip.song} click={() => host.focusClip(token)} />;
        }
      </section>;
    }
  </panel>;
};

// An editor owns the journal. Opening, hiding or replacing Show does not
// affect its lifetime. The application can also use the controlled log alone.
const startHistory = () => Changes.open(track);
const editor = playlistAdapter(track, fn => Changes.group(fn),
  (token, song) => new Clip(token, song), "mix", "E", 0, () => host.authorized());
const receive = message => editor.receive(message);
const undoAlice = epoch => editor.undoAlice(epoch, "b2");
const a = Object.freeze({ id: "01", doc: "mix", era: "E", revision: 0,
  gap: 1, anchor: "b", remove: "b", token: "x", song: "Solo" });
const b = Object.freeze({ id: "02", doc: "mix", era: "E", revision: 0,
  gap: 1, anchor: "b", remove: null, token: "y", song: "Drums" });
