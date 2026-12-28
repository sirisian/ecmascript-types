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

function indexOfToken(token: string): uint64 {
  for (const i of 0..<track.length) {
    if (track[i].token === token) return i;
  }
  throw new Error("The target disappeared");
}
function undoAlice(expectedEpoch: string) {
  // The transport checks gap-free coverage and the current base before entry.
  host.requireContinuousHistory(expectedEpoch);
  host.requireTokens(track, ["a", "x", "y", "c", "d"]);
  host.requireUnused("b2");
  const restored = new Clip("b2", "Echo"); // from immutable pre-image
  // Capture the intended identities. Resolve the insertion after removal.
  const remove = "x";
  const anchor = "c";
  Changes.group(() => {
    track.splice(indexOfToken(remove), 1);
    track.splice(indexOfToken(anchor), 0, restored);
  });
}

// Validated body of a command from the two-editor transport.
class Edit {
  readonly id: string;
  readonly gap: uint64;
  readonly remove: string | null;
  readonly add: Clip;
  constructor(id: string, gap: uint64, remove: string | null, add: Clip) {
    this.id = id;
    this.gap = gap;
    this.remove = remove;
    this.add = add;
  }
}

function receive(edit: Edit, prior: Edit | null) {
  // Check identity, common base, gap, authorization and unused token.
  // Return false on exact retry. Conflicts and missing history throw.
  if (!host.admitPair(edit, prior)) return;

  // At most one earlier delivery at this gap. Both edits add one clip.
  let at: uint64 = edit.gap;
  if (prior !== null && prior.id < edit.id) at++;
  const target = edit.remove;
  if (target === null) {
    track.splice(at, 0, edit.add);
  } else {
    const victim = indexOfToken(target);
    if (victim === at) {
      track.splice(at, 1, edit.add);
    } else {
      // In this protocol only an intervening peer insert can separate them.
      if (victim !== at + 1) throw new Error("Unexpected anchor");
      Changes.group(() => {
        track.splice(victim, 1);
        track.splice(at, 0, edit.add);
      });
    }
  }
  host.recordDelivery(edit.id); // only after success
}

const a = new Edit("01", 1, "b", new Clip("x", "Solo"));
const b = new Edit("02", 1, null, new Clip("y", "Drums"));
