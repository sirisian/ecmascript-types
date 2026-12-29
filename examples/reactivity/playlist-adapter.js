// Application protocol for a single concurrent replacement and insertion.
// Load in the same realm as the clip editor. The transport authenticates
// these two immutable commands and supplies an authoritative reset.
function playlistAdapter(track, group, makeClip, document, epoch, base, allowed) {
  const accepted = new Map();
  const bound = new Map();
  const used = new Set();
  let prior = null;
  let failed = false;
  let busy = false;
  let incomplete = null;
  let undone = false;
  const clips = () => Array.from(track, c => [c.token, c.song]);
  let source = clips();
  let current = JSON.stringify(source);
  function remember(rows) {
    const tokens = new Set();
    for (const [token, song] of rows) {
      if (typeof token !== "string" || typeof song !== "string" || tokens.has(token)) throw new Error("Invalid baseline");
      tokens.add(token);
      used.add(token);
    }
  }
  remember(source);
  let checking = false;
  function permission() {
    if (checking) throw new Error("Reentrant authorization");
    checking = true;
    try { return allowed(); } finally { checking = false; }
  }
  function guard() {
    if (!permission() || failed || current !== JSON.stringify(clips())) {
      failed = true;
      throw new Error("Resynchronize playlist");
    }
  }
  function apply(id, body) {
    if (busy) throw new Error("Reentrant delivery");
    busy = true;
    try {
      guard();
      group(body);
      guard();
    } catch (error) {
      incomplete = id;
      failed = true;
      throw error;
    } finally {
      busy = false;
    }
  }
  function position(token) {
    if (token === null) return Number(track.length);
    for (let i = 0; i < Number(track.length); i++) {
      if (track[i].token === token) return i;
    }
    throw new Error("Missing anchor");
  }
  function write(index, count, clip) {
    guard();
    if (clip === null) track.splice(index, count);
    else track.splice(index, count, clip);
    const expected = JSON.parse(current);
    if (clip === null) expected.splice(index, count);
    else expected.splice(index, count, [clip.token, clip.song]);
    current = JSON.stringify(expected);
    guard();
  }
  function receive(message) {
    if (busy || checking) throw new Error("Reentrant delivery");
    const { id, doc, era, revision, gap, anchor, remove, token, song } = message;
    if (![id, doc, era, anchor, token, song].every(x => typeof x === "string") ||
        !(remove === null || typeof remove === "string") ||
        !Number.isSafeInteger(gap) || !Number.isSafeInteger(revision)) throw new Error("Invalid command");
    const key = JSON.stringify([id, doc, era, revision, gap, anchor, remove, token, song]);
    if (bound.has(id) && bound.get(id) !== key) throw new Error("Conflicting retry");
    guard();
    if (accepted.has(id)) return false;
    if (doc !== document || era !== epoch || revision !== base || source[gap]?.[0] !== anchor ||
        (remove !== null && remove !== anchor) || used.has(token) || undone ||
        (prior && (prior.gap !== gap || prior.second || (prior.remove === null) === (remove === null)))) {
      throw new Error("Wrong base, target or command pair");
    }
    const add = makeClip(token, song);
    const previous = prior;
    bound.set(id, key);
    apply(id, () => {
      // The untouched original to the right remains an anchor after removal.
      const next = source[gap + 1]?.[0] ?? null;
      if (!previous) {
        write(position(anchor), remove === null ? 0 : 1, add);
      } else if (remove === null) {
        write(position(previous.id < id ? next : previous.token), 0, add);
      } else if (previous.id < id) {
        write(position(remove), 1, add);
      } else {
        write(position(remove), 1, null);
        write(position(previous.token), 0, add);
      }
    });
    used.add(token);
    accepted.set(id, key);
    prior = { id, token, gap, remove, second: !!previous,
      replacement: remove === null ? previous?.replacement : token };
    return true;
  }
  function undoAlice(expectedEpoch, restoredToken) {
    if (busy || checking) throw new Error("Reentrant undo");
    guard();
    if (expectedEpoch !== epoch || !prior?.second || undone || used.has(restoredToken) ||
        typeof restoredToken !== "string") throw new Error("Invalid undo");
    const restored = makeClip(restoredToken, source[prior.gap][1]);
    const next = source[prior.gap + 1]?.[0] ?? null;
    apply("undo", () => {
      write(position(prior.replacement), 1, null);
      write(position(next), 0, restored);
    });
    used.add(restoredToken);
    undone = true;
  }
  function resynchronize(newEpoch, revision) {
    // The transport installs verified membership before calling this.
    if (busy || typeof newEpoch !== "string" || newEpoch === epoch ||
        !Number.isSafeInteger(revision) || revision < 0 || !permission()) throw new Error("Invalid reset");
    const rows = clips();
    remember(rows);
    source = rows;
    current = JSON.stringify(rows);
    epoch = newEpoch;
    base = revision;
    prior = null;
    failed = false;
    incomplete = null;
    undone = false;
  }
  return { receive, undoAlice, resynchronize, lose() { failed = true; },
    status() { return { failed, incomplete, epoch, base }; } };
}
