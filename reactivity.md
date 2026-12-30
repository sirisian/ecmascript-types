# Reactivity

## First milestone

The opening example switches a formula between two ordinary bindings of equal value. The host supplies a bound, one-argument `record` sink. Pull immediately, then drain after each action.

```js
import { memo, effect } from "./reactivity.js";
let left: uint8 = 7;
let right: uint8 = 7;
let useLeft: boolean = true;
@memo const value: uint8 = useLeft ? left : right;
const stop = effect(() => value, host.record);

export function pull(): uint8 { return value; }
export function switchToRight() { useLeft = false; }
export function editLeft() { left = 8; }
export function editRight() { right = 9; }
export function close() { stop(); }
export function closeAndEdit() { stop(); stop(); right = 10; }
```

| Action | Immediate pull | All deliveries after draining |
| --- | --- | --- |
| Mount | 7 | 7 |
| `switchToRight()` | 7 | 7 |
| `editLeft()` | 7 | 7 |
| `editRight()` | 9 | 7, 9 |
| `closeAndEdit()` | 10 | 7, 9 |

The equal switch still replaces the dependency. The retired write must leave the formula clean. Closing before the first pull or drain suppresses initial delivery. Test both scenarios with a fresh module.

## Lazy declarations

Use `import { memo, effect, Changes, isCycle, view } from "std:reactivity"`. The fixture [bridge](examples/reactivity/reactivity.js) is a plain re-export. The standard module is available with runtime types, once per realm. Requesting it with the extension disabled follows the ordinary host loader. The separate `std:types` kit is unchanged.

```js
import { memo as derive } from "std:reactivity";

function counter(start: number) {
    let count: number = start;
    @derive const doubled: number = count * 2;
    return { read: () => doubled, increment: () => count++ };
}
const a = counter(2), b = counter(10);
a.increment();
// a.read() is 6. b.read() is 20. The two declarations have different cells.
```

Offer `@memo const` on a single simple lexical identifier with an initializer. Complete the name as its ordinary result type. The annotation, inferred initializer and contextual conversion rules are the same as for an ordinary `const`. There is no mutable handle, special read syntax or writable reference to the memo. Access before declaration still fails in the temporal dead zone.

A renamed import, namespace reference, re-export or initialized lexical alias of the actual identity works. A same-named local function remains an ordinary decorator. Resolve these references without calling getters or running arbitrary code. A factory call, extra decorator, `let`, `ref`, pattern or second binding is invalid with the standard identity. Ordinary decorator expressions retain their order and evaluation count.

| When | What happens |
| --- | --- |
| Parse | Existing syntax errors still apply, including a missing required initializer. |
| Check | Check the containing unit and provable assignment and annotation errors normally. A current mutable value cannot prove a delayed branch dead. |
| Execute the declaration | Check the actual decorator identity and shape. Capture the lexical activation, receiver and type parameters. Leave the initializer dormant. No reflection or constant publication forces it. |
| Demand | Evaluate the initializer, check the result and cache the exact value or error until invalidation. A changing input can repair a failed check. A memo that depends on a live query can retain its previous result after validation. |

Each read follows the innermost synchronous evaluation, including helpers, callbacks and a local generator step. A parent subscribes to a child outcome even if it catches an error. Each evaluation replaces its old inputs. Closing over a parameter or loop variable observes that activation. A live import follows its exporter, including a reference target change. A value exported by expression records one read. Missing names and uninitialized slots can become available later.

An attempted recursive read participates in the cycle even if a member catches it. Every normal return from a cyclic member becomes a cycle failure. A different thrown exception survives. Use `isCycle(error)` to recognize the failure in a reader outside the cycle. The exception name alone is insufficient. The [formula sheet](examples/reactivity/src/cycle.rt.js) uses the host's alias of that predicate. It recovers when the link is removed.

Selectors and memo initializers can allocate private objects, arrays, sets and maps and mutate their own scratch. Another evaluation cannot write that scratch. Returning a value ends its construction privilege. External writes through old aliases, setters and eval, opaque native calls, resource registration and suspension fail before effects. A memo or selector returning a promise fails with `TypeError`. Read sampled host state through ordinary bindings. An independently mutable collection needs an adapter. This initial domain covers a single agent with controlled writers. Observation of shared storage, proxies and uncovered backing stores must be declined.

## Delivery and ownership

These are the call shapes for completion and documentation. Infer `T` from the selector, offer it to the first sink parameter, and offer the run only on `scoped`. Complete a stop handle as a zero-argument function.

| Call | Arguments and result |
| --- | --- |
| `effect(select, sink)` | `select: () => T`, `sink: (value: T) => void`, returns `() => void` |
| `effect.scoped(select, setup)` | `setup: (value: T, run: Run) => void`, returns `() => void` |
| `run.closed` | Read-only `boolean` |
| `run.defer(release)` | `release: () => void`, returns `void` |
| `Changes.group(body)` | `body: () => T`, returns `T`, including a returned promise |
| `Changes.open(root, options?)` and `Changes.observe(root, sink, options?)` | [Exact history](#exact-history) reader and stop handle |
| `isCycle(error)` | Accepts any value, returns `boolean` |

Both registrations return before selection. One agent stages all requested owners in order, even if their registrations alternate between realms. Each selection and delivery runs in its owner’s realm. Errors reach the host after the batch. New requests wait for a later job. Stop cancels initial or pending work and is safe to repeat. The host stages selections after the command and outer group finish. A write invalidates synchronously. Recheck each candidate before delivery and again after cleanup. Skip obsolete values and schedule a fresh pass. Compare with the last successful delivery using SameValue, including the signed-zero and NaN rules. Only selection collects. Calls to sinks, setup and releases are ordinary typed calls with exactly the arguments shown.

```js
let price: number = 10;
let quantity: number = 2;
@memo const due = quantity * price;
const stop = effect(() => due, host.showTotal);

const preview = Changes.group(() => {
    quantity = 3;
    const proposal = due;
    Changes.group(() => { quantity = 2; });
    return proposal;
});
// preview is 30. A mounted sink whose last receipt was 20 sees no duplicate.
try {
    Changes.group(() => { price = 12; throw "cancelled"; });
} catch (error) {
    host.preview(due); // 24, the store committed.
}
```

A group returns or throws exactly as its body does. It ends synchronously even when the result is a promise. A later continuation runs separately. For a bulk command capture the decision once, for example `const next = !allSelected` before the first write. If membership can change, capture authorized stable IDs and resolve and check each again before writing, or abort on a structural revision change.

```js
let channel: string = "news";
let headline: string = "";
const close = effect.scoped(() => channel, (target, run) => {
    const release = host.listen(target, text => {
        if (!run.closed && target === channel) headline = text;
    });
    run.defer(release);
});
```

Install the new run before setup. Closing marks it closed, detaches its releases and invokes them in reverse registration order. A late `defer` releases immediately, including when `listen` stopped the owner synchronously. A host that throws before returning a handle must unwind its own acquisition. For a request that can be superseded within the same run, also check the current request token after reentry and retire the token before publishing. A channel name alone cannot distinguish two requests for the same channel.

A failed selection keeps recovery inputs and closes its old run. Failed setup releases partial resources. Neither keeps a scoped baseline. Retry on a later invalidation, even if the selected value equals the retired one. Report each error through the host after unrelated work drains. If closing A turns a proposed B back into A, acquire A again once. If A stays valid through an equal selection, keep its existing run.

## Ordinary storage

A consumer observes the facts its synchronous evaluation reads. A scalar copied outside that evaluation stays a snapshot. A binding selects a location and a read through a reference uses that location's current lifetime. Reassigning an array binding and mutating through an old alias are different events. A new observer can start after an alias, reference or span was created. Storage identity, reflection and ordinary read syntax stay intact.

Check arguments, types, access, descriptors and borrows in their existing order. Publish each successful store before user code can run again. A failed outer operation preserves prior effects, including writes by an argument iterator. A group delays delivery while direct pulls see the current state. The display compares against the last successful delivery. An authorized history records each covered edit, including intermediate values.

## Consumer lifetimes

A memo validates lazily. Re-evaluation replaces the inputs it follows even on an equal outcome. An effect owner retains its live dependencies until stop. Close is idempotent, cancels pending deliveries and releases a late registration handle once. A retained memo can still be pulled. A mounted sequence retains its upstream views. Closing the last list releases that interest independently of a surviving formula or journal. Recheck permission and request identity before a delayed command commits. Retire the request before invoking a reentrant callback.

## Supported storage

These are implementation targets for a controlled application on one agent. Observation requires coverage of relevant reads and every legal writer. An unsupported source must fail observation explicitly or supply an adapter with covered storage.

| Storage | Read or event | Limit |
| --- | --- | --- |
| Mutable lexical bindings, captured variables and live imports | Selected binding incarnation and value | Preserve initialization, forwarding and read-only rules |
| Ordinary objects and class instances | Own presence, value, property lookup and storage read by getters, fields and accessors | Preserve receiver checks and access rights. Missing and own `undefined` differ |
| Arrays, including `[].<T>` | Length, slots, presence, iteration steps and termination | Keep holes distinct. A position, a placement and a domain ID have different lifetimes |
| References and spans | Current target, allocation generation and location liveness | A relocation can end a borrow without changing a logical element |
| Views and JSX | Consumed ranges and derived occurrences, keyed within a parent | Revalidate row data and account before accepting a frame |
| Host state and uncovered writers | Sample explicitly into supported storage | A clock, network response or external collection needs a host boundary |

A scalar subscription needs only the facts read. A four-row page over known dense storage should extract four rows without scanning or copying its source. Global ordering pays for its index. An exact recorder pays for coverage of the authorized graph. A journal preserves local operations. The application supplies transport, ordering, gap detection and undo policy.

## Array observations and borrow validity

The [sample editor](examples/reactivity/sampler-core.rt.js) runs the storage part of the [waveform example](examples/reactivity/src/sampler.rt.js) with the standard bridge. Its meter follows the second byte. The owner, the old control, a borrowed byte and a two-byte window all exist before any consumer runs.

```js
const bank: [].<uint8> = [8, 24, 40, 32];
bank.reserve(12);
Object.defineProperty(bank, "2", { writable: false });
const legacy = bank;
let ref first = legacy[0];
const pair = legacy.window.<2>(0);

@memo const second = bank[1];
@memo const borrowed = pair[0];
@memo const logical = bank[0];
```

A `const` holds the same growable array across edits. Reading `bank` alone observes no elements. With `let current = bank`, a memo reading `current[1]` switches its inputs after `current` selects another bank. The old control keeps its original target. A scalar copied by `const level = bank[1]` is a snapshot. A fixed value tuple passed through a copying boundary also has its own storage. A `ref` follows a particular location until it is rebound or that location dies. A placement is one appearance in an ordered sequence. Two equal insertions can have distinct placements.

| Expression in a reader | What can change its answer |
| --- | --- |
| `bank.length` or `bank.capacity` | The respective count. A reserved append changes length. A move can change capacity alone. A shrink retains spare capacity until an actual release. |
| `bank[0]`, `legacy["0"]` or `Reflect.get(legacy, "0")` | The same position and applicable bounds. A cached out-of-range failure can recover on growth. A plain array also follows the lookup through a hole. |
| `a.at(2)` or `a.at(-1)` | The absolute bounds test and selected position, plus the length needed to resolve a relative position. A generic receiver still runs its length getter. |
| `1 in a` or `Object.hasOwn(a, 1)` | Existence along the searched prototype chain or just on the receiver. Changing a present value alone preserves both answers. |
| `Reflect.ownKeys(a)`, `Object.keys(a)` or a descriptor read | Ordered own keys, the tested enumeration flags or the full selected descriptor. A hole and an own `undefined` differ. |
| `a.some(test)`, `a.find(test)`, `a.indexOf(value)`, `for … of`, `[...a]` or `new Set(a)` | Reached tests, iterator steps including termination, callbacks and data. A successful first test reads no suffix. A Set built privately may be consumed within the same evaluation. |
| `first`, `pair[0]` or a narrower borrowed window | The selected target, validity of the captured allocation and the reached owner position at the accumulated offset. An element reference also requires the original location to survive. |

Creating a window inside a memo captures the current allocation. After relocation, demanding that memo again derives a fresh window. A window saved before relocation stays invalid, including when a memo reads it for the first time.

A comparison can narrow one demand of a memo. A write or call can change the next demand, even for a `const` memo whose initializer is a single indexed read. Recheck the result after such a boundary. A local scalar copy retains its own narrowing. Replacing an inline object by an equal copy must redirect field dependencies to its current storage.

### Sample editor checkpoints

Register `editor.meter(render)`, pull `editor.read()` and `editor.readPair()`, and drain after each action. Stop the returned effect when closing the display. The edit column counts committed changes in the existing sampler manifest. It excludes capacity changes. No recording API is required.

| Action | Bank after the action | Edits | Observation |
| --- | --- | ---: | --- |
| Mount | `8,24,40,32` | 0 | Meter delivers 24. Capacity is at least 12. |
| `edit()` | `12,28,40,32` | 2 | Write through the old reference and the window. Meter delivers 28. |
| `paste()` | `16,28,40,32` | 3 | The generator writes 16. The bad second item throws `TypeError` before the outer splice writes. |
| `replace()` | `16,36,40,32` | 4 | The catch reads 36 immediately. Locked index 2 refused 44. Meter delivers 36 after the group. |
| `repeat()` | `16,36,40,32` | 5 | The removed array contains 36. Reinsertion creates a new placement at the same live location. The meter stays quiet. |
| `pause()`, then `append(999)` | `16,36,40,32` | 5 | The suspended reference loop refuses a length change with `TypeError` before byte admission. |
| `nudge()` | `16,20,40,32` | 6 | The pin permits an in-range edit. Meter delivers 20. |
| `close()`, then `append(999)` and `append(48)` | `16,20,40,32,48` | 7 | After close, 999 fails with `RangeError` and 48 succeeds. |
| `grow()` | `16,20,40,32,48` | 7 | Both old borrows throw `TypeError`. Logical position zero still holds 16. The meter still reads 20. |

### Where publication happens

1. Select the receiver and function normally. Optional calls can skip arguments. Spread finishes before dispatch. Preserve the captured length, coercions and the difference between `splice(i)` and `splice(i, undefined)`. An override runs its own code. Bound, borrowed and reflected calls follow the selected intrinsic.
2. Check pins, geometry, moves and extents at the existing boundaries. [Numeric arguments](array-numeric-arguments.md) and [insertion initialization](array-insertion-initialization.md) determine which items can be prepared at the actual destination types. An eligible homogeneous byte insertion rejects a bad second argument before species creation. With [ordered scalar rests](scalar-rest-storage.md) on a byte-or-Boolean backing, a first accepted append can survive the second refusal.
3. Respect [checked stores](typed-store-observations.md) through callbacks and reentry. Reuse uninterrupted admission, recheck after invalidating effects and preserve a conversion’s own exception. Never invoke an accessor or iterator again to recover a change. A nested edit owns its own origin. A reader opened during index coercion sees the current prefix and subsequent writes.
4. Publish once per committed destination before reentry. [Dense growth](array-growth-initialization.md) can prepare defaults privately. [Removal](typed-storage-deletion.md) can stop at a locked index. Only the visible slots and effective length count. `copyWithin` keeps its specified direction. The proposal's indexed `set(source, offset)` reads and stores forward, so overlapping inputs can read earlier stores. A copying method leaves the source alone except for independent callback effects.
5. Follow [reference liveness](references.md) and [loop pins](reference-loop-liveness.md). After `shift()` the surviving first location reads its new value. Regrowth never revives a reference to the removed tail. An equal rebind changes the target. A standalone borrow, meter or sequence imposes no loop pin. Only the owning loop releases its pin after suspension or cleanup. A read-only window stays read-only. If exposing bytes makes writers unobservable, retire cached reads and refuse unsupported observation.

### Choosing a publication boundary

| Direction | Ergonomics | Prior art | Engine cost | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Compare snapshots after a method | Familiar final values, surprising callback reads | Rust `Vec::clone` makes the cost explicit. It is a poor fit for ordinary aliases. | Copy or scan the source per call | Misses intermediate writes, equal insertions and removed then regrown locations | Retains unrelated values. Reject. |
| Intercept mutator names | Familiar methods in autocomplete, silent gaps through old references | Rust `Vec` controls mutation through exclusive access. JavaScript admits other writers. | Fast special cases need receiver and identity guards plus fallback paths | Misses reflection, direct stores and overrides. An attempted range can overstate a partial failure. | Hard to audit every writer twice. Reject. |
| Publish at stores with optional method context | Existing syntax and autocomplete work through old aliases. Errors still identify the failing operation. | Rust separates vector capacity from length. This proposal checks escaped locations dynamically. ECMAScript already orders individual stores. | Guard unobserved stores in inline caches. Record reached facts lazily. Retain range information only for structural interest. | Preserves checked prefixes, liveness and equal placement changes without replay | No new public wrapper or mutation callback. Adopt. |

## Live pages

The [ledger](examples/reactivity/src/ledger.rt.js) already has a dense array and an importer holding a reference to it. Ask for a window directly. A page describes which rows to read when a consumer asks for them.

```js
import { memo, effect, view } from "std:reactivity";

let team: [].<Entry> = host.currentLedger();
const importer = team;
let start: uint64 = 0;
const original = view(team).window(() => start, 4);
@memo const current = view(team);
@memo const page = current.window(() => start, 4);
const stop = effect(() => page.snapshot(), host.paintRows);
```

`original` follows edits through `importer`. Replacing `team` redirects `current` and therefore `page`. The next demand retires the old branch even if both pages display the same amounts. `start` is read on demand. Passing `start` directly fixes its value when the plan is built. A plan can be shared. Call `stop()` to release an effect's interest. A memo retaining a current result or another mounted reader can still have its own inputs. After the last cursor closes, a later demand takes a fresh baseline.

| Operation | Result and input |
| --- | --- |
| `view(a)` | Select the existing owned array. A view passed to `view` in its own realm stays the same object. Neither form copies rows. |
| `p.window(start, width)` and `p.take(width)` | Return another plan. Take starts at zero. Clamp each start against its parent before subtracting and limiting width. A callable start runs once per demand under selector rules. |
| `p.length` | The current count, a Number on ordinary arrays and `uint64` on typed arrays. A full four-row page can stay full when a distant row changes. |
| `p[i]` and `p.at(i)` | Numeric indexing requires an existing position and throws `RangeError` on a miss. `at` accepts negative offsets from the end and returns `undefined` on a miss. `p["0"]` is an ordinary property lookup. |
| `for (const row of p)` | Each step reads the current relative position, including a terminating bounds test. An early exit skips later rows. |
| `p.snapshot()` | Extract this range once into an independent array. Preserve the homogeneous element type. Copy inline values and retain the identities of reference rows. A snapshot of a full source costs a full extraction. |

Use safe integral Numbers or exact typed integers through `uint64`. An unsafe Number, fraction or coercible string passed as a range argument fails with `TypeError`. A negative width or absolute position fails with `RangeError`. An enormous exact start gives an empty page. Two successive windows starting at the maximum cannot wrap back to zero. The read-only plan has no index setter, mutating methods or borrowable element location. A returned reference row retains its existing field permissions. Keep the original array for edits.

Dense means every position has an own data slot. A hole or indexed getter prevents extraction even outside the requested range. Repairing the layout permits a new demand. Ordinary scalar array operations keep their hole and prototype semantics. A logical page follows current positions through reallocation. A borrowed span still checks its original allocation and lifetime.

### Occurrences and staged reads

A row's position, occurrence and application key answer different questions. Overwriting position one retains that occurrence. Splicing out a row and inserting the same object creates a new occurrence. Stable sorting moves occurrences, including duplicates. Sorting a live four-element window at offset 1 over `[9, 3, 1, 1, 2, 8]` gives `[9, 1, 1, 2, 3, 8]`. The four origins relative to the window are 1, 2, 3 and 0. The journal reports a splice starting at 1 in the owner, carrying the original placements from 2, 3, 4 and 1. An existing cursor retains the same epoch. Both endpoints keep their placements. In the ledger, selection follows the exact `uint64` ID. IDs `9007199254740992` and `9007199254740993` must never share a Number key. Prepending changes the visible offsets to −1, 0, 1, 2. Scrolling two rows shows 1, 2, 3, 4. Switching accounts resets selection even if revisions match.

Open and register against one coherent count and revision. Qualify each occurrence by its source and coverage epoch. Known dense storage starts with one consecutive run. Split and join runs only where edits require it. Preserve moves proved by the operation. If an interrupted edit or nested mutation loses that proof, discard the affected baseline. A reader lagging behind a bounded suffix of coordinate changes can also request a fresh baseline. No cursor depends on a journal or retains removed rows for replay.

A host preparing a page for later display follows three steps.

1. Give each owner generation and region one pending request. Issue a new identity on every request. Retire it immediately on a changed intent, including a scroll away and back.
2. Capture every source, range, epoch, count and revision before extracting. Prepare values privately. Include selection, permission, each contributing field and any borrowed lifetime. A mutable amount can change from 11 to 91 without replacing the row.
3. Validate everything together on the owner agent. Consume the exact pending identity and install the readable state before invoking callbacks. Recheck permission and validity when using an installed callback. Duplicate, stale and disposed completions release only their own resources.

The ten-million-row fixture counts four reads on first display, zero for a distant replacement, four for a prepend and four for a scroll. These counts measure extraction. Prepending into a contiguous array can still move its entire suffix. The interpreter counts runs, edges, issued tokens and logical metadata bytes. Production throughput, allocation overhead and physical storage costs require separate measurements.

## Records and classes

The [studio core](examples/reactivity/studio-core.rt.js) keeps a project brand and two references to the same optional style. Presence is part of the data model.

```js
function ink(style: any): string {
  if (!Object.hasOwn(style, "accent")) return project.brand;
  return style.accent === undefined ? "Off" : style.accent;
}
@memo const phoneInk = ink(project.phone);
@memo const printInk = ink(project.print);
```

| Edit | Phone | Print |
| --- | --- | --- |
| Both start on the empty shared style | Sea | Sea |
| `shared.accent = undefined` | Off | Off |
| `project.brand = "Ochre"` | Off | Off |
| `delete shared.accent` | Ochre | Ochre |
| `project.print = { accent: "Plum" }` | Ochre | Plum |
| `shared.accent = "Sea"` | Sea | Plum |

Selecting `project.phone` alone follows the parent slot. Reading `accent` follows the chosen child too. A frozen parent can refer to a mutable child. A missing property observes the lookup path down to the selected owner. Replacing a prototype or shadowing a property can redirect that path. `in` tests existence along it. `Object.hasOwn` tests one owner. `Object.keys` depends on enumerable string keys in order. Adding a symbol changes `Reflect.ownKeys` and the symbol list. Updating a value alone changes none of those key lists.

The [dispatch example](examples/reactivity/src/dispatch.rt.js) fixes a job's ID at construction. An old importer can edit its title, rank and completion flag. A consumer that reads just the ID can keep its result across those edits.

```js
class Job {
  readonly id: string;
  accessor rank: uint8;
  accessor done: boolean = false;
  constructor(id: string, rank: uint8) {
    this.id = id;
    this.rank = rank;
  }
  get label(): string { return this.done ? "Done" : String(this.rank); }
}
const job = new Job("A", 2);
const setRank = Object.getOwnPropertyDescriptor(Job.prototype, "rank").set.bind(job);
@memo const label = job.label;
```

When `done` is true the label no longer reads `rank`. The bound setter still checks and stores into the original private slot. A setter can write nothing, write several fields, or throw after writing. Publish each actual store once, with the admitted representation. A forwarding writer can reach a covered target. A trap that only reports success contributes no write. A reader cannot probe an unsupported proxy to discover what it might do.

A participating helper contributes its actual closure reads. A library that wants to publish only availability can instead expose a live binding.

```js
// status.js
let remaining = 2;
export let ready = true;
export function decrement() {
  remaining--;
  if (remaining === 0) ready = false;
}
```

```js
import { ready } from "./status.js";
import { memo } from "std:reactivity";
@memo const light = { on: ready };
```

At 2 → 1 the same `light` object survives. At 1 → 0 the next read produces a new one. There is no traversal of the library's private counter. A participating helper returning that counter would expose both transitions.

| Storage | Supported observation | Boundary |
| --- | --- | --- |
| Plain data | Presence, lookup, descriptors, selected key order and values | A new own `undefined` can change the path |
| Reference classes | Actual receiver, committed public and static fields, getters and setters | `super` starts from its home object's prototype and keeps the receiver |
| Typed arrays of rows | Membership, placement and only the row fields read | A row edit can stale a display while its page membership stays current |
| Private and protected state | Authorized slot reads and brand predicates, including generated accessors | A forged prototype grants no brand. Reflection exposes no new key or layout entry |
| Inline values | Components read by a copy, including private backing slots | Equal contents can redirect future reads to a new location |
| Opaque, shared or exotic storage | Explicit publication into a covered binding | Decline uncovered observation, including raw byte aliases and proxies |

Compare immutable inputs after admission in their own representation. Signed zeros differ. Indistinguishable NaNs stay quiet. `uint8(7)` and `uint16(7)` remain distinct through `any`. Decimal cohorts such as `1.0` and `1.00` can be distinguished even when numerically equal. A distinct reference with equal fields redirects the read. An effect compares the final selected value separately, so a group that attaches, edits and removes a child may require no paint.

Direct and indirect `eval` preserve their usual scope rules. A call to a public method inside `eval` can observe the same authorized fields as a normal call. A string cannot name a private field outside its declaring scope. A method borrowed by a forged receiver still fails its brand check. External writes remain forbidden during selection.

### Design decisions for pages and receivers

| Direction | Ergonomics | Prior art | Production cost | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Eager slice for every window | Familiar array methods suggest writable data | Rust `to_vec` makes a copy explicit | Copies on every derivation | A held slice misses future shifts | Keep only for explicit snapshots. Reject as the live default. |
| Borrow a span | A moving page would unexpectedly expire | Rust slices borrow storage and restrict conflicting mutation | Cheap access but ties lifetime to allocation | Relocation or truncation can kill the borrow | Keep for memory operations. Reject as a UI page. |
| Lazy logical view | Read-only methods are discoverable. A mistaken write fails at the view | Rust iterator `skip` and `take` bound work. A live page also repeats the selection | Guard dense storage, retain runs and only reached facts. Global reorder can require a permutation | Follows old writers and preserves occurrences without extending a borrow | Choose for pages. Keep request identities in the host. |
| Observe every member of an instance | Simple until unrelated edits cause work | Rust `RefCell` checks a whole borrow and supplies no field notifications | Broad invalidation and unnecessary work across shapes | Exposes activity beyond the selected branch | Reject. Private state can change with a stable public result. |
| Wrap each accessor or intercept each receiver | Requires routing old references through a wrapper | JavaScript proxies redirect operations. Rust field access has no corresponding universal wrapper | Adds dispatch and can disrupt inline caches | Misses earlier aliases and can change private receiver checks | Reject. A successful setter is insufficient evidence. |
| Refuse every use of `eval` in a reader | A previously valid helper fails at demand | Rust has no runtime lexical eval. JavaScript already checks the caller's private environment | Simple guard, but it also rejects covered reads | Breaks existing direct and indirect binding observations | Reject. Enforce the same collection and authority checks inside eval. |
| Follow semantic reads and actual stores | Ordinary field syntax, autocomplete and diagnostics survive | Rust getters explicitly read fields. Dynamic dependency collection is additional | Guard existing load and store paths, keep metadata outside shapes | Preserves access checks, prefix stores and exact representation | Choose. A library can control disclosure through a public binding. |

## Live queries

A view keeps the source you passed. The same array is still available to other code. A query describes what to read on the next demand. For a replaceable source, put construction in a memo or read the binding in a live evaluator.

```js
import { memo, effect, view } from "std:reactivity";
let rows: [].<Job> = inbox;
let search = "";
let descending = false;
let sorted = true;

@memo const open = view(rows).filter(job =>
    !job.done && job.title.toLowerCase().includes(search));
@memo const ready = open.sortBy(job => job.rank, () => {
    if (!sorted) return null;
    const sign = descending ? -1 : 1;
    return (a, b) => sign * (Number(a) - Number(b)); // ranks are bytes
}).take(20);
const stop = effect.scoped(() => ready.map(j => j.title).snapshot(), (titles, run) => {
    const close = host.showTitles(titles);
    run.defer(close);
});
```

The order selector can read direction, locale or a choice of comparison table. An explicit comparator must be synchronous and consistent. Here the small ranks are safe to convert. For wide IDs use the default order or compare exact keys with `<` and `>`. A selected `null` restores the current input order and releases key dependencies. Changing from one active comparison to another also reorders. Equal keys always follow current input order, including after reverse. There is no write to the backing array.

### Completion and checking

Use the [library signatures](examples/reactivity/view-types.rt.js) for the uniform count case. Complete `view(rows).` with the read operations below plus `length`, numeric indexing, `at`, iteration and `snapshot`. Complete an indexed result with `has`. For `effect.scoped` infer the selection type first and offer `run.closed` and `run.defer` on the second setup parameter. Each row function gets one argument. Capturing a key, external binding or rejected row's property establishes a dependency at that read. A function stored as an element remains data.

| Expression on a view of T | Inference and required result | Work on a fresh demand |
| --- | --- | --- |
| `map(f)` | `f: (row: T) => U` produces a view of U | A count or miss calls no mapper. An index, iterator step or page demands only the reached placements. |
| `filter(f)` | `f: (row: T) => boolean` preserves T | Test candidates including those outside a later page. A negative answer can change. |
| `window(start, width)` and `take(width)` | Preserve T. A callable start returns an exact non-negative position. | Direct slicing needs just the reached positions and bounds. |
| `concat(...parts)` and `prepend(part)` | Arrays and views contribute a union of all element types. | Add checked segment counts. Read only reached rows from direct segments. |
| `sortBy(key, orderSelector?)` | `key: (row: T) => K` and `orderSelector: () => ((a: K, b: K) => number) \| null`. Omit for ascending. | A global order usually needs all keys and O(n log n) comparisons. |
| `distinctBy(key)` | First current placement per K, still T | Scan all contenders or maintain ordered groups. |
| `indexBy(key)` and `has(k)` | A unique indexed view of T with key type K. Membership is Boolean. | Validate the whole source. A shared table can serve repeated lookups. |
| `lookupBy(right, leftKey, rightKey)` | Each selector returns K. Emit the right type U. Omit `rightKey` only with a unique index. | Build the right index, then probe in left order. Retain misses and multiplicity. |

A mixed-domain concatenation or join uses `uint64` counts if either input is typed. Other results preserve the existing count domain. Integer conversion happens after exact checks. An ordinary sequence cannot exceed the safe integer limit and a typed sequence cannot exceed the maximum `uint64`. A snapshot must fit an Array. Count overflow throws `RangeError` before publication. A virtual repeated view can be larger than a snapshot. A bounded page remains useful.

```js
const ids: [].<uint64> = [9007199254740993, 9007199254740992];
const labels: [].<string> = ["unassigned"];
const choices = view(ids).prepend(labels); // read uint64 | string
const fixed = view(ids).prepend(labels.slice()); // fix prefix membership
const names = choices.map(x => String(x)); // read string
const copy = choices.snapshot(); // independent membership
// choices[0] = "new";   // TypeError, no write direction
// choices.push(1);      // no mutator
// let ref x = choices[0]; // no location to borrow
```

A missing position is a `RangeError` through `[]` and `undefined` through `at`. Predicates must return a Boolean. A non-callable selector, a Promise result, a non-numeric or NaN comparator result, or an ambiguous default ordering fails with `TypeError`. The selector may return a comparator or `null`. Direct `null` is also accepted as a fixed disabled order. A comparator passed in the selector position is called with zero arguments. Write `() => compare` to select an existing function. Default key order requires one ordered domain. Keyed equality follows Map, including value-class field comparison, NaN and signed zero. A typed integer key keeps its exact type and payload. An index is unique even for rows a subsequent filter will reject.

These signatures describe completion and the desired contextual types. Engine262 loads the declarations, checks calls through the actual callbacks and uses known return types for snapshot storage. Its synthetic module does not provide an editor service. The interface uses one optional right selector because two declarations of the same method are refused. Runtime checks still reject the two-argument form on a non-indexed right side. A ranged index must be indexed again before membership lookup. The [ordered provider contract](examples/linq.md#live-ordered-provider) describes the corresponding clause capabilities.

### Two picker policies

The [picker](examples/reactivity/src/picker.rt.js) validates catalog uniqueness before search and permissions. Both sections reuse the same eligible index. The pin index is a retained plan, so reading it before mount, closing both panels and editing through a saved alias still gives a fresh result on the next pull.

```js
const all = view(catalog).indexBy(r => r.id);
const eligible = all.filter(isVisible).indexBy(r => r.id);
const pinned = view(pins).indexBy(id => id);
const defaults = view(pins).lookupBy(eligible, id => id);
const matched = view(history).lookupBy(eligible, id => id);
const alphabetic = eligible.sortBy(r => r.label);
const recent = matched.filter(r => !pinned.has(r.id)).distinctBy(r => r.id).take(2);
const once = defaults.concat(recent, alphabetic).distinctBy(r => r.id);
const shortcuts = matched.distinctBy(r => r.id).take(2);
const repeated = defaults.concat(shortcuts, alphabetic);
```

With Opener pinned and history Reviewer, Opener, Editor, Reviewer, Owner, the first two recent slots differ by policy.

| Policy | Defaults | Recent | Remaining catalog in label order |
| --- | --- | --- | --- |
| Promote once | Opener | Reviewer, Editor | Auditor, Author, Manager, Owner |
| Show in each section | Opener | Reviewer, Opener | Auditor, Author, Editor, Manager, Opener, Owner, Reviewer |

Select Author and pin it. Promotion refills with Reviewer and Editor. Repeated mode keeps Author and Reviewer. Renaming Owner to Admin moves that catalog row first. Clearing history removes both shortcuts. Removing permission drops Reviewer everywhere. A missing ID consumes no slot and reappears on restoration. An invalid history insertion leaves the preceding selection intact. A duplicate hidden ID blocks both consumers until repair. The saved action must recheck current eligibility before committing.

### What a read demands

```js
import { view } from "std:reactivity";

const values: [].<uint8> = [7, 0];
const labels = view(values).map(n => {
    if (Number(n) === 0) throw "missing";
    return String(n);
});
labels.length;             // 2
labels.at(0);              // "7"
labels.take(1).snapshot(); // ["7"]
labels.at(2);              // undefined
labels.at(-1);             // throws "missing"
```

A map preserves the count. The row conversion, argument check and mapper run when that row is needed. Breaking out of iteration skips the rest. A representable virtual count may exceed the maximum Array length. A point read can succeed even when a full snapshot throws `RangeError`. Counts, negative indexes and ranges use exact arithmetic before narrowing to a physical position. A global operation can still require more inputs. For instance, a duplicate key outside the displayed page invalidates an `indexBy` result.

### Identity, failure and cost

The [playlist](examples/reactivity/src/playlist.rt.js) uses `lane.concat(lane)` for two passes. The first and second appearance of the same clip have different segment identities. A prepend to `[A,B]` appears at starts 0 and 3, sequentially. In `[A,B] + [C,D]`, prepending X and replacing D gives starts 0 and 4. Each offset uses current preceding lengths. Concatenation preserves input order. It does no merge. Empty segments can grow. Overwriting a slot keeps its placement, while a remove-and-insert supplies a new one even for the same object. A joined row includes both placements.

A mapping owns the result for each occurrence it has evaluated while that input and the callback’s dependencies remain current. Reading through an overlapping window, starting a counter, closing an effect or pausing between commands preserves the same reference. The mapper can return an existing object or create one. In the second case editing the result changes that object. The source changes only through actual aliases. Value classes still copy by value.

```js
const rows = [2, 1];
const cards = view(rows).map(id => ({ id, expanded: false }));
const index = cards.indexBy(card => card);
const first = cards[0];
first.expanded = true;
index.has(index[0]);             // true, including with no active effect
rows.reverse();
cards.window(1, 1)[0] === first; // true
cards.at(-1).expanded;           // true
rows.splice(1, 1, 2);
cards[1] === first;              // false, a new occurrence
```

`cards.concat(cards)` repeats existing results. Moving `map` after concatenation gives the mapper two separate occurrences. A fresh call to `snapshot()` always allocates a new outer Array. Keep stable application IDs for UI state that should survive replacing an occurrence.

A losing duplicate's key can change, and a miss can acquire a partner. Refresh those dependencies even when the visible sequence stays equal. An ordered reader gets no delta if the ordered placements and stored results are unchanged. Before repeating a selector or memo initializer, validate the part it read. A full prefix of a composite picker can stay current when a remote segment grows. A unique index can change membership while its rows retain their order and identity. Track the count, membership, requested positions and independent field reads separately.

```js
const defaults = [{ id: 1 }], recent = [];
const page = view(defaults).concat(recent).take(1);
@memo const shown = page.snapshot();
const initial = shown;
recent.push({ id: 2 });
shown === initial;           // true, even through a chain of memos
page.snapshot() === initial; // false
defaults.splice(0, 1, defaults[0]);
shown === initial;           // false
```

A command can make a query invalid and immediately repair it. If nobody demanded that state, an unchanged result can still validate. If a demand actually threw, every affected reader must recheck even when the caller caught the error and the rows look unchanged again. A successful reselection still compares its result using `SameValue`. A caught error alone never triggers a second host report. Never use equality to bypass permission checks, restore a dead borrow or suppress an independently changed input.

If a selector fails, discard its candidate, withhold stale controls, keep the recovery inputs and retry on a relevant change. Lose coverage on a hole or incompatible descriptor and demand a fresh baseline after repair. Closing the last reader releases the live index and contenders. No derived edit enters source history.

A long-lived projection that creates mutable objects can retain one result per distinct occurrence visited. Stopping the last effect releases live cursor work and lookup tables. A surviving view can still reach its projected objects. Keep a short-lived mapping for transient UI state, or return a stable source reference when that is the intended identity. The interpreter maintains sparse identities for reached occurrences and releases invalidated outputs. It caches callback outcomes by placement, shares unique indexes and can still rescan global input and rebuild ordering and lookup tables on refresh. It materializes global inputs within the Array limit. Its primitive-key buckets give fast common probes. A bucket of structural keys can require a linear equality scan. A production implementation can use rank trees, structural hashes and per-segment lengths while preserving these results. A bounded slice of a global order has different costs from a bounded source. No VM timing or memory improvement is assumed.

### Design review

| Direction | Ergonomics and wrong guesses | Prior art | Engine cost | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Change Array methods to return live results | Existing `map` callers would silently lose an editable copy | Rust distinguishes iterator adapters from `collect`. JS arrays already return eager results. | Additional call-site dispatch and potentially unstable return shapes | Changes existing callback timing and effects | Reject. Breaks ordinary programs. |
| Rebuild a private copy and diff equal elements | Familiar arrays, but writes and saved aliases diverge | Rust `Vec::clone` has explicit ownership. A clone provides no live aliases. | Full extraction and extra allocation on activation | Indistinguishable duplicates cannot recover provenance | Reject. Loses the first placement on some equal edits. |
| Read-only view, checked count and stable paths | Discoverable adapters. A wrong write fails locally. | Rust `Iterator::chain` and `filter_map` preserve order. This view is reusable and observes later edits. | One plan shape, demand-driven cursor state, additional global indexes where needed | Retains original aliases and exact placement and join semantics | Adopt. Supports bounded pages and a shared right index. |
| UI key from position or only the row reference | Zero setup but a reorder shifts focus or replacement destroys state | Rust slice indices identify positions. They suit a sampler pad. | Cheap lookup but more remounts | Does not express stable entities across replacement | Reject as a universal rule. Keep position keys for fixed slots. |
| Parent-local key and compatible site with current command | Explicit key, same entity keeps focus, duplicate key reports at its owner | Rust arena handles pair a slot with a generation. Keyed UI lists also scope keys to siblings. | A sibling table plus a stable listener per active event | Refresh props on every accepted change. Check incarnation and placement when needed. | Adopt. Permission checks remain at command time. |

## Captured JSX and layout

The [macro and demo](examples/jsx.md#the-demo) lower dynamic fields to evaluator slots. The [reference layout host](examples/reactivity/layout.js) stages a complete candidate per mount. Its keyed controls retain layout identity while handlers read current inputs. An inactive branch drops its dependencies and commands. A persistent arm can retain its widget. Separate mounts sharing a template have separate subscriptions. Closing one dispatch panel leaves the title effect and other panels live. A failed mount exposes no partial siblings. A resumed command must still check the current owner and access after suspension.

The [rendered check](examples/reactivity/render-check.py) uses real offscreen widgets on the same trace as the deterministic interpreter host. Widget focus and selection are separate assertions from simulated focus. The host-only checks never open a recorder. See the [JSX coverage notes](examples/jsx.md#coverage-notes) for the scanner's scope.


## Exact history

The preview needs the latest color. The editor needs both changes when a preview turns gold and then reverts to teal. Give each its own lifetime. A journal starts on an authorized root with its existing identity, including aliases saved before opening. Reading ordinary data, declaring a memo and opening a live view leave history off.

```js
import { Changes, effect, memo } from "std:reactivity";

const tags: [].<string> = ["red", "blue"];
const original = tags;
@memo const label = tags.join(" / ");
const stopDisplay = effect(() => label, paint);
const reader = Changes.open(tags);
const replica = decode(reader.baseline);

Changes.group(() => {
  original.splice(0, 1, "gold");
  original.splice(0, 1, "red");
});
const batch = reader.next();
applyGroup(replica, batch);            // revision 1, two splices
stopDisplay();
original.push("green");                // revision 2
applyGroup(replica, reader.next());
reader.close();
```

This fragment uses application helpers for painting and replica storage. The [tag editor](examples/reactivity/src/history.rt.js) and [studio](examples/reactivity/src/studio.rt.js) use push delivery. Save the baseline before the first delivery. Keep the stop handle with the editor. A window may unmount and remount without touching the journal.

| Call or property | Result |
| --- | --- |
| `Changes.open(root, options?)` | A pull reader. Its `baseline` is available synchronously. |
| `reader.next()` | One complete group, `undefined` when pending, one terminal gap, or `{kind: "closed"}` after close. |
| `reader.close()` | Release the root, pending groups and baseline. Repetition is harmless. |
| `Changes.observe(root, sink, options?)` | A stop function with a `baseline` property. The owner agent calls the sink with one complete group or terminal gap per call, in order, with no initial callback. |
| `stop()` | Cancel outstanding deliveries immediately. A closed or gapped handle has an undefined baseline. Previously delivered images remain usable. |

Calls require the owning agent and realm outside collection. This includes opening, reading a baseline, consuming, closing and stopping. Borrowing the method or its realm’s `Reflect.apply` grants no access. Use an owner function to deliberately export an approved result. A failed access leaves the queue and registration intact. Invalid arguments and unsupported openings throw `TypeError`. Use an ordinary options object with only own data fields. The default `profile: "descriptors"` retains writable, enumerable, configurable, declared type and position information. It admits locked fields and frozen data. The optional `"data"` profile admits only default writable, enumerable, configurable untyped slots and writable array length. Both profiles require representable public own string data throughout the reachable graph. An inherited property is outside that projection. Accessors, functions, symbols, proxies and holes cannot provide a baseline. A class can expose public data while keeping its private elements outside history. Private reads can still participate in a memo. A generated getter does not turn its backing slot into a public data property.

The default limits are 256 unread groups and 8 MiB of encoded data including an unfinished group. Set `maxGroups` and `maxBytes` to positive safe integer Numbers. The baseline must also fit the byte limit separately. An open group counts exactly as if sealed after each edit, including the group header, decimal edit indices and requested paths. If the next committed edit would take it over the limit, that reader loses its baseline immediately. A pull inside the group can already see the single `overflow` gap. The source write stands. These are logical payload budgets. A large model may call for a smaller authorized root. The graph stays live while the journal is open. Do not keep a journal merely to read four rows.

### Replay format

These are descriptive types for consumers. A record and its nested containers are frozen. Use the actual stored scalar for comparison, including the full width of a `uint64`, signed zero and present `undefined`. Field names ending in Version are local node versions. A revision orders sealed groups in a single epoch.

```ts
type Absent = { present: false }
type Field = {
  key: string, present: true, placement?: number,
  writable: boolean, enumerable: boolean, configurable: boolean, declared?: string
} & ({ value: Scalar, type: string } | { ref: number, version: number } | { inline: Definition })
type Definition = {
  id: number, version: number, type: string, array: boolean, inline: boolean,
  extensible: boolean, lengthWritable?: boolean, fields: Field[]
}
type Baseline = { root: 1, epoch: symbol, revision: 0, definitions: Definition[] }
type Publication = {
  ordinal: number, physical: symbol, owner: number, version: number,
  nextVersion: number, definitions: Definition[], paths?: string[][]
}
type SetOperation = Publication & {
  kind: "SetOperation", key: string, position: number, isNew: boolean,
  before: Field | Absent, after: Field
}
type UnsetOperation = Publication & {
  kind: "UnsetOperation", key: string, position: number, isNew: false,
  before: Field, after: Absent
}
type SpliceOperation = Publication & {
  kind: "SpliceOperation", start: number, removed: Field[], inserted: Field[]
}
type Group = {
  kind: "group", epoch: symbol, root: 1, group: symbol, base: number,
  revision: number, edits: (SetOperation | UnsetOperation | SpliceOperation)[]
}
type Gap = { kind: "gap", epoch: symbol, reason: "authority" | "coverage" | "overflow" }
```

`Scalar` stands for an admitted immutable primitive. Discover reference nodes in breadth-first order. A definition uses storage order for record fields and ascending index for arrays, including newly attached arrays filled out of order. Array length follows from the fields. Type text describes the stored type. It cannot grant access or construct a nominal instance. These in-memory records require an application codec before transport. Plain JSON loses symbols, widths, signed zero and own undefined.

1. Allocate a replica node for every definition before wiring edges. Node 1 is the root. References name node identity at a particular cut. Each node has its own current version. Do not duplicate a child for each incoming edge. Inline images have ID and version zero and belong to their containing field.
2. Check the epoch, base revision and order of edits. Install each edit's newly reachable definitions together. For every edit check the owner version and before-image, including the referenced node's version at this cut. Apply the edit once. Advance the owner's version and, after the last edit, the root revision. A detached cycle stops contributing. A reintroduced node gets a fresh definition at a newer version.
3. With `paths: true`, each edit additionally lists simple paths from this root to the owner **before** the edit. An edit at the root has path `[]`. Sharing can produce many paths. Prefer the owner ID for replay. Registrations covering the same write share its `physical` symbol and group identity. Each has its own epoch, graph and paths.
4. Invert a group in reverse ordinal order with the same checks against after-images. Restore the prior field at its recorded position, remove a creation, or replace the inserted range with the removed range and its placements. Restore the replica's previous versions. Live undo performs fresh checked writes. It can fail and cannot recreate a dead borrow.

In the studio both phone and print initially name the same empty style. Setting accent to `undefined` creates a present key and disables both previews. Deleting the key later restores inheritance. Undo that deletion by **defining the key with undefined**. Undo its original creation by deleting it. Undo the print split by reconnecting its old node, preserving sharing. The paper definition continues to say Plum even after the live paper changes. The nine checkpoints produce nine edits in eight groups and ten paints including initial delivery. The reversed preview contributes two edits and no paint.

### Aliases in a large editor

A row can appear in a pinned section, the current search and a nested document. Use the owner ID to apply the change once. Request paths only when the UI needs to explain where an edit came from.

```js
const row = { title: "Draft" };
const model = { pinned: [row], results: [row, row] };
const log = Changes.open(model, { paths: true });
Changes.group(() => {
  row.title = "Ready";
  model.results.shift();
  row.title = "Sent";
});
const [first, removal, last] = log.next().edits;
log.close();
```

| Edit | Paths to the owner in field order | Version check |
| --- | --- | --- |
| First title change | `[["pinned","0"],["results","0"],["results","1"]]` | The row goes from 0 to 1. |
| Removal from results | `[["results"]]` | The removed occurrence names the row at version 1. |
| Last title change | `[["pinned","0"],["results","0"]]` | The same row goes from 1 to 2. The saved removal still says 1. |

Each path stops at the edited owner. Follow a key to completion before moving to the next key. Skip edges that revisit a node in the current path. A later path can visit the same node again. A shared branch that never reaches the owner contributes zero paths, even if it has millions of routes back to an ancestor. If the required paths themselves exceed the byte budget, the reader gets one `overflow` gap. No truncated list is delivered. A peer using just owner IDs can continue.

### When a row moves

A placement follows one occurrence. Property attributes stay with the property that receives the write. For example, a list might hide index 1 from enumeration.

```js
const rows = [10, 20, 30, 40, 50];
Object.defineProperty(rows, "1", { enumerable: false });
const log = Changes.open(rows);
rows.shift();
const change = log.next().edits[0];
log.close();
```

The array now contains `[20, 30, 40, 50]`. Index 1 still has `enumerable: false`. The splice starts at 0 and contains these images. Letters stand for placement identities.

| Before | After |
| --- | --- |
| 0 holds 10 at A, enumerable | 0 holds 20 at B, enumerable |
| 1 holds 20 at B, hidden | 1 holds 30 at C, hidden |
| 2 holds 30 at C, enumerable | End of inserted images |

Only A left the list. B and C occur on both sides because each changed attributes. A replica splices out three images and inserts two, then renumbers the untouched suffix. D and E slide left with their attributes unchanged. The inverse exchanges the two lists. The same rule applies to writable, configurable and declared type information. Extend both lists through the **last** changed suffix descriptor, retaining any intervening occurrences. If the suffix descriptors agree, the edit for a shift removes just the head. A sort or reverse already reports the whole permuted range. Explicit replacement keeps its own rule and assigns a fresh placement even for an equal value.

Compare graph membership immediately before and after each observable publication. Suppose `rows.splice(0, 1, { other: leaf })` replaces `{ leaf }`. The two parents differ, but the existing leaf stays covered at its current version. Its next write has path `["0","other"]` for a reader rooted at `rows`. Two separate calls to remove and reinsert it can instead disconnect the leaf, even in one group. Such a reader needs a fresh definition at a newer version. A reader whose root also contains a pin to the leaf can stay continuously attached. A cycle by itself cannot keep a detached selection in the journal.

### Publication and recovery

| Source action | Journal result |
| --- | --- |
| Add or replace own data, change an admitted descriptor, write through a live alias | One Set at the physical owner. Derive `isNew` from prior own presence. An inline mutation replaces its enclosing slot. |
| Delete a record field | One Unset with its old position and value. A missing key is silent. |
| Dense push, pop, shift, unshift, splice or resize | One normalized splice for proven uninterrupted movement. Include initialized defaults once. Preserve suffix placements. Include moved fields through the last descriptor change. Equal explicit reinsertion has a fresh placement. |
| Proven sort or reverse | One range carrying the actual input placements in the new order. Equal values may exchange places. Identity order is silent. |
| Fill or copyWithin | Effective destination Sets in execution order. A copied destination acquires a distinct placement. |
| Callback, cancellation, refusal or failure | Flush any committed prefix before reentry. Use actual existing-position Sets and contiguous published tail changes. Keep independent nested changes. End the interval if the prefix cannot be represented. |
| Unchanged scalar, failed admission, unused reserve change, display sort, viewport movement | No content edit from that action. Legal stores made during preparation still count. |

For `[16,28,40,32]` with index 2 locked, a refused `splice(1,2,36,44)` leaves one Set at 1 from 28 to 36. On `[1,2,3]` with index 1 non-configurable, a blocked shrink to zero leaves one tail splice removing 3 at 2. Read the before-image after any argument conversion effects. A recorder opened by the conversion starts at that instant. A subscription opened inside a group sees only its remaining suffix. Group exit seals successful edits even when the body throws. A returned Promise ends the synchronous group. Two top-level groups can have one paint. Push delivery takes a bounded batch in a job. Writes by a sink wait for another job and sink failures go to the host.

An unsupported new edge, descriptor, observable hole, prototype or extensibility transition, change in length writability or uncovered backing ends the affected interval. Loss of permission suppresses even queued data. A slow consumer or oversized group also ends its interval. Consume one gap with no edit payload, discard dependent speculative work and reopen from a fresh authorized baseline. A new epoch establishes future coverage only. The source operation keeps its ordinary completion and surviving effects. A display can recover independently by reopening its cursor.

### Two concurrent playlist commands

The [adapter](examples/reactivity/playlist-adapter.js) is an application script loaded in the same realm before the [playlist module](examples/reactivity/src/playlist.rt.js). The transport authenticates immutable clips and commands and supplies `host.authorized`. The editor can open `startHistory()` independently of either display. The adapter controls its own log for this one replacement and insertion pair. It binds each command ID to document, epoch, base revision, original target, anchor and payload. It checks membership and permission around writes, resolves anchors after removal and orders simultaneous additions by ID. A token identifies a placement even when two songs both read Echo.

| Local command or exchange | Source after application | Starts in the two passes |
| --- | --- | --- |
| Alice replaces b | a x c d | 1 and 5 |
| Bob inserts before b | a y b c d | 1 and 6 |
| Alice receives Bob | a x y c d | 2 and 7 |
| Bob removes b, then inserts x | a y c d, then a x y c d | 2 and 6, then 1 and 6 |
| Undo Alice | a y c d, then a y b2 c d | 1 and 5, then 2 and 7 |

An exact retry is silent. Reusing the ID for another payload conflicts. A missing interval or failed second write blocks dependent commands and undo. Keep the first write, install verified membership and call `resynchronize` with a new epoch and base. Preserve accepted IDs across reset. The example tests lengths 1–12, every gap before an original element, both tie policies and both arrivals. General concurrent edits, transport authority and durable storage remain application concerns.

## Observation coverage

| Storage or operation | Live reads and loss | Exact history |
| --- | --- | --- |
| Same-agent lexical bindings and ordinary data | Follow actual reads on first demand, even through old aliases. Disposal removes interest. | Open on an object root. Rebinding a variable does not retarget an open journal. |
| Reference classes, private fields, getters | Follow backing reads, receiver and permissions. A detached reference child keeps its own identity. | Public own data only. No getter calls or private projection. Decline protected or incomplete storage. |
| Dense owned growable typed arrays | Track selected values, length, capacity, placement or allocation generation as needed. Existing valid spans and refs keep ordinary liveness rules. | Record the owner, including forwarded writes. A borrowed window cannot serve as an independent history root. |
| Inline values, bit fields, tuples and fixed arrays | Follow proven live owner paths through aliases and methods. Copies are independent. | Replace one enclosing slot. Require complete public aggregate images. Decline unproven ownership, private parts and reference-bearing embedded images. |
| [Materialized bytes](memorylayout.md), [overlapping views](derived-view-validity.md), [SoA columns](soa-reference-liveness.md), platform TypedArrays, proxies and uncovered exotic storage | Decline unsupported direct reads during collection. Invalidate caches, staged requests and affected cursors before exposure. Ordinary operations retain their original behavior. | Reject opening or send a coverage gap. |
| [Shared heaps and cancellation](threading.md) | Before an uncontrolled writer can act, invalidate the whole sharing domain. Notify owners on their own agent. Reject cache hits even after worker exit. | Authority gap without values. No new baseline in an uncontrolled domain. Cleanup retains its own locks and pins. |

A view snapshot fixes membership. References in the snapshot can still point to mutable objects. For an immutable export, copy the needed fields to scalar data and freeze each level. For a host source whose writers are outside the engine, publish a replacement explicitly on the owning agent. For example, the following host adapter receives a coherent packet under the source's synchronization contract. Packet acquisition and copying run outside collection.

```js
import { memo, effect } from "std:reactivity";
let published = Object.freeze([]);
function acceptPacket(packet) {
  const rows = Array.from(packet, row => Object.freeze({ id: row.id, level: row.level }));
  published = Object.freeze(rows);       // id and level are immutable scalars
}
@memo const count = published.length;
const close = effect(() => count, paintCount);
```

Publication reports delivered packets. It makes no claim about intermediate foreign writes. Tooling should flag snapshots captured outside selectors when a live result is expected, show the first unsupported read and its backing, distinguish a stale borrow from a missing index and point to the invalidating operation. Show global ordering, joins, large path sets and deep recording as separate costs. Private diagnostics may identify a lexical site to authorized code. They must never print private values or another root's path.

### Costs and evidence

| Work | Cost to budget |
| --- | --- |
| First scalar read and point store | One observed location and dependent links. Invalidate interested readers even outside collection. Separate the active-reader guard on loads from the interest guard on stores. Recheck both across callbacks, eval, native calls and suspension. |
| First four rows of a known dense run | One run and a cursor, then four loads and four placement tokens. At lengths 20, 100,000, 1,000,000 and 10,000,000 the engine262 logical source reports 72 metadata bytes before and after extraction, zero after last close. No row reads at open. These counters exclude object headers, source storage and the result. |
| Full scan, filtering and global order | A full scan visits every candidate. Global sort can read all keys and perform O(n log n) comparisons before returning a page. Include retained contenders and indexes. |
| Joins and repeated views | Budget both input key scans and a lookup index, plus returned matches. Repeated segments share source storage but need distinct output occurrence paths and UI keys. |
| Deep recording | Baseline work and storage grow with the reachable nodes and fields. Charge retained before-images, definitions, pending groups and requested paths separately. Simple path count can grow exponentially. The interpreter indexes live fields, incoming parent counts and inline owners per registration. Path reporting additionally retains reverse field indices and requires ordered traversal with reachability checks at branches that may contain cycles. |
| Last disposal | Release reader edges, branches, cursor fragments and private journal state. A retained delivered image belongs to its consumer. Collector tests supplement deterministic ownership counts. |

In `reactivity/lifetime.test.mts`, changing a field 40 times and removing the edited row takes one opening graph scan at 16, 256 and 1,024 rows. The removal reports version 40. Resolve references at the cut of each captured image. Updating one live version leaves all previously published images intact.

A second check at those sizes pushes and pops a pinned subtree and replaces one element eight times. These 24 operations examine 32 old and new range slots, discover eight fresh records and keep the opening scan count at one. A reverse followed by a sort examines another four slots per row across the two operations and discovers no new records. These counts exclude the underlying array operations, path enumeration, delivered records and byte accounting. A prepend or width-changing splice can still touch every shifted slot. Deleting a record key can renumber later fields. Large insertions, actual disconnections and reverse searches with many competing routes can still require substantial work.

Passing the root to a helper should also preserve an ordinary reference without inferring the types of every nested field. In the interpreter, copy and equality first check the applicable value rules, including fixed aggregates, class identity and carried types. The structural reflection walk is unnecessary to decide whether the instance is a value class. Explicit reflection and type-directed checks still compute the required type. The deep history test passes a chain of 12,000 links to an ordinary function and checks that the journal reports every key. The separate equality test exercises 28 levels of repeated array sharing.

For a native implementation, keep metadata outside shapes and packed elements. A first observer may appear inside a warmed writer. Reconstruct the owner, active interval and placement at every optimization exit. Compare an unmodified engine with dormant observation, unrelated interest, sparse interest, full interest and post-disposal at the same call sites. Hold work and callbacks constant. Measure cold and warm distributions, allocations, code size, inline caches, pauses, deoptimization and cross-agent synchronization. Vary insertion argument count independently of prior length. Record build, hardware, samples and raw results. Native timing, physical allocation, synchronization and focus on a production host remain pending. Interpreter counters and offscreen focus checks cover different questions.

### Recording decisions

| Direction and decision | Ergonomics | Prior art including Rust | Engine cost | Correctness and liveness | Other |
| --- | --- | --- | --- | --- | --- |
| **Choose explicit consumer lifetimes and authorized graph projection** | Open once, edit through old aliases, stop independently of rendering. | Rust scope guards model cleanup. Explicit close handles work across async UI lifetimes without assuming deterministic finalization. | Pay for deep attachment only while recording. | Pre-edit edges, versions and committed prefixes survive reentry. | Separate grants and budgets. |
| Reject always-on history | Easy first undo, surprising retained data before consent. | A Rust iterator or borrow supplies no retrospective log. | Every write and detached node can incur retention. | No prior authorization cut and no bounded replay promise. | Violates minimization. |
| Reject deriving history from effects or view deltas | Simple for rendering, loses reverted previews. | Rust watch channels expose the latest value. A full event sequence needs a separate queue. | Cheap coalescing. | Cannot reconstruct a removed alias, duplicate placement or failed prefix. | Display closure changes recording lifetime. |
| **Choose descriptor images by default, with restricted data consumers** | Opening a locked sampler works. Simpler consumers can decline it. | Rust structural copies can preserve typed values. JavaScript property attributes need additional representation. | Store flags and declared types per slot. | Replay preserves absence, width and actual locks. Recheck live undo. | No private storage in records. |
| Reject live objects or JSON as the sole before-image | Familiar values until later writes or serialization change them. | A Rust shared reference also lacks version history. A deep clone needs explicit alias handling. | Retains sources or copies large graphs repeatedly. | Loses versions, numeric distinctions, cycles or own undefined. | Can disclose later changes. |
| **Keep conflict resolution in the application** | The editor knows whether a repeated song is the same placement. | Rust collections provide indexed operations. A replicated sequence additionally needs a stable application identity and merge policy. | No conflict metadata for local-only edits. | Check anchors, authority, retries and partial completion against the original document. | Reject universal positional rebasing because numeric offsets cannot encode user intent. |

### Exact paths and scalar stores

| Direction and decision | Ergonomics | Prior art including Rust | Optimized engine cost | Correctness and liveness | Other |
| --- | --- | --- | --- | --- | --- |
| **Keep owner IDs by default and exact, budgeted paths on request.** | One edit has all its locations when requested. No extra source API or completion choices. | A Rust graph can use node indices for identity and a separate simple-path iterator. The history also needs versions at a specific cut. | Index live slots outside shapes. A guarded scalar store can update one slot. Retain individual edge indices only for path readers. | Prove both slots scalar at the live owner. Check access and coverage first. Preserve immutable cuts and refuse stale borrows. | Limits depend on the encoded group. A wide fan-out can still exhaust a path reader. |
| Reject rebuilding the graph and counting search steps as bytes. | Unrelated data can break a working reader. The remedy is hard to predict. | A Rust traversal limit bounds work. It cannot describe the length of an encoded result. | Whole-graph work per keystroke. Equivalent optimizations could change the cutoff. | Rebuilding can prove membership after an edge changes. Search exhaustion cannot establish loss of coverage. | A full traversal remains a useful cross-check. |
| Reject a single preferred path or a truncated list. | A diagnostic silently omits a pinned or repeated occurrence. | A Rust spanning tree records one predecessor. It cannot enumerate aliases. | Lower output cost, plus a policy for choosing a path. | A partial result violates the promised pre-edit projection. Use owner IDs alone when sufficient. | One explicit gap lets an application reopen on a smaller authorized root. |
| Reject rewriting incoming references on every scalar edit. | Same API and autocomplete, with less predictable latency on shared rows. | A Rust arena can resolve one current version by index. A copied handle alone cannot recover an earlier version. | Every alias becomes a store, even with paths off. Adds write barriers and cache traffic. | Only private, live copies could be rewritten. Changing a saved version breaks replay. | A live index trades space at admission for fewer writes. |

### Editing an observed array

The programming surface remains ordinary array methods plus one history reader. No extra mode, proxy or autocomplete choice is necessary. A replica must match by placement when it needs to distinguish a moved occurrence from a new one. Matching by row identity alone fails on duplicates.

| Direction and decision | Ergonomics | Prior art including Rust | Optimized engine cost | Correctness and liveness | Other |
| --- | --- | --- | --- | --- | --- |
| **Update the changed range, follow incoming edges to prove membership and release lost nodes immediately.** | Existing aliases work. A pin and a search result can independently retain a row. | Rust arenas can give nodes stable handles. Like tracing from roots, a reverse walk needs a real root witness. An arena handle alone grants no lifetime. | Keep counts by parent outside object shapes and packed elements. Retain field indices only for paths. Check the live owner after reentry. | Link all destinations before testing removals in a clean publication. Check each visible prefix separately. No stale borrow revival. | Parent maps cost space even without paths. A difficult disconnection can inspect a large component. |
| Reject recapturing the root for every edit. | Same calls, unpredictable latency when an unrelated panel grows. | A complete Rust graph walk is a useful test oracle. | Scans the entire graph and allocates temporary images on each edit. | Can prove reachability if it sees the right prefix. | Keep as an independent verification strategy. |
| Reject counting incoming references alone. | Removing the last visible item can still log its later edits. | Rust `Rc` cycles survive without an external strong owner. Requiring callers to select weak edges changes the model. | Constant-time count changes per edge and unbounded retention for disconnected cycles. | A positive count cannot prove a path from this root. | Deferring collection to a later delivery misses reattachment boundaries. |
| Reject walking all descendants of every removed occurrence first. | A pinned folder can make dismissing one result slow. | A forward Rust traversal finds the potentially detached set. It still needs incoming links to discover surviving roots. | Scans the shared subtree before checking the other parent. | Correct with an external reachability check and a complete mark pass. | A surviving parent can prove the entire subtree live much earlier. |
| Reject requiring a tree, stable user keys or a second list wrapper. | Extra setup and autocomplete choices. A duplicate key can silently merge two occurrences. | Rust ownership can enforce trees where the data model allows them. Ordinary ECMAScript aliases already exist. | Simpler retirement at the cost of conversion, copies or indirection. | Excludes valid sharing and cycles. A key cannot authorize a write through an expired reference. | Splits the source model across UI and recording consumers. |

### Descriptors on shifted occurrences

| Direction and decision | Ergonomics | Prior art including Rust | Optimized engine cost | Correctness and liveness | Other |
| --- | --- | --- | --- | --- | --- |
| **Extend the existing splice through the last affected descriptor.** | One reversible operation, same fields in autocomplete. A retained placement may appear on both sides. | Rust `Vec::splice` expresses a range replacement. JavaScript additionally has per-index descriptors. | Compare attributes while checking moved storage. No added fields on homogeneous arrays. | Records the actual descriptor at each destination and preserves surviving placements. No extra language write. | Longer ranges count against the existing byte limit. |
| Reject moving the source descriptor with the value. | Simple replay looks right until enumeration or a later write. | Rust vector slots have a uniform element type and no enumerable flag. | Smallest common payload. | Produces the wrong descriptor at a heterogeneous destination. | Cannot invert faithfully. |
| Reject follow-up Sets or a parallel descriptor array. | Consumers must correlate a second sequence or interpret a second payload. | Rust can zip parallel sequences, with separate alignment and length invariants. | Can save bytes for distant, sparse boundaries. Adds another representation to validate. | Extra Sets invent observable intermediate versions. A side list could work with additional inverse rules. | Reserve a different encoding for a measured need. |
| Reject always copying the entire suffix or ending coverage. | A routine shift can discard undo for the whole session. | Rust vector movement can be linear without retaining a second copy for a log. | Full retained suffix cost or a fresh baseline per mismatch. | A wide splice can be exact, but an avoidable gap loses representable edits. | Penalizes ordinary lists and small budgets. |

### Borrowing a history method

| Direction | Ergonomics | Prior art | Optimized engine cost | Correctness | Host consequence |
| --- | --- | --- | --- | --- | --- |
| Accept possession alone. Rejected. | Easy to forward, easy to drain someone else’s reader. | A JavaScript iterator can usually be handed on. Rust needs an explicit move or borrow to transfer a reader. | One handle check. | Cannot enforce owner-realm admission or teardown. | Leaks the stream on accidental handoff. |
| Inspect the immediate built-in frame. Rejected. | A direct call and a forwarded call can disagree. | Built-ins enter their own realm. A Rust call through a wrapper does not give its caller a new borrow. | One frame load. | A borrowed forwarding method can make a foreign caller look local. | Lets the caller consume a group or suppress the owner’s delivery. |
| Check the nearest application or host caller. Adopted. | A borrowed method fails before touching the reader. The owner can export a deliberate function. | Rust can keep a reader private behind a function returning selected data. Realms are an additional JavaScript boundary. | Carry the caller realm across native forwarding or recover it at the history call. No check on ordinary stores. | Preserves agent and realm ownership and the unread interval. | Host entries supply an explicit realm. Revocation remains separate. |

## Fixtures

[Case manifest](examples/reactivity/cases.json) · [JSX macro](examples/jsx.md#the-macro) · [Runnable demo](examples/jsx.md#the-demo)

The sources are typed modules. The `typed+jsx` mode additionally requires the captured JSX preprocessor. Commands, host callbacks, clock ticks and frame controls in the manifest describe host scenarios. They are data, never dynamically evaluated. A command string is one event, with a drain at its end. For an empty command list, sample the named fields and drain once. For a variant, replay the indicated number of completed steps in a fresh instance before taking the alternate action. Zero means immediately after registration, before the first pull or drain. Two strings in one row include a drain between them. Mount precedes the first drain. Read expected fields in declaration order. A history target names the root eligible for an independent authorized recorder in that scenario. `none` requests no recording. All eighteen scenarios have executable checks. The ledger combines bounded host checks on a logical ten-million-row source with rendered-input checks on a small typed account. The sampler, repeated playlist, studio and tag editor exercise independent recording. Load the playlist adapter before the playlist module.

| Module | Checkpoints | Owner and purpose |
| --- | ---: | --- |
| [bindings](examples/reactivity/src/bindings.rt.js) | 5 | module with useLeft and the selected byte |
| [addresses](examples/reactivity/src/addresses.rt.js) | 9 | checkout with selected address and zip |
| [cart](examples/reactivity/src/cart.rt.js) | 6 | cart with quantity, unit price and discount |
| [search](examples/reactivity/src/search.rt.js) | 9 | search box with intent identity and result |
| [autosave](examples/reactivity/src/autosave.rt.js) | 12 | draft editor with draft, saved, busy and paused |
| [feed](examples/reactivity/src/feed.rt.js) | 7 | reader with room identity and headline |
| [editor](examples/reactivity/src/editor.rt.js) | 8 | quantity editor with raw text, parsed value and validity |
| [clock](examples/reactivity/src/clock.rt.js) | 8 | countdown with sample and deadline |
| [bulk](examples/reactivity/src/bulk.rt.js) | 11 | selection with row membership and private checked flags |
| [history](examples/reactivity/src/history.rt.js) | 6 | tag editor with label and operation groups |
| [cycle](examples/reactivity/src/cycle.rt.js) | 11 | formula sheet with branch, base and cyclic operands |
| [dispatch](examples/reactivity/src/dispatch.rt.js) | 8 | dispatch board with permitted jobs, watches, titles and query |
| [studio](examples/reactivity/src/studio.rt.js) | 9 | project editor with own accent or fallback, phone and print edges |
| [sampler](examples/reactivity/src/sampler.rt.js) | 9 | sample bank with logical slots, pin, span and borrowed byte |
| [ledger](examples/reactivity/src/ledger.rt.js) | 8 | current account with four visible IDs and amounts, start and selection |
| [playlist](examples/reactivity/src/playlist.rt.js) | 6 | replica owner with both passes, tokens and history epoch |
| [todo](examples/reactivity/src/todo.rt.js) | 5 | task list with task ID, title, done and remaining count |
| [picker](examples/reactivity/src/picker.rt.js) | 8 | role picker with eligibility, pins, history, IDs and labels |

In the picker, O, R, E, W, A, Au and M denote Opener, Reviewer, Editor, Owner, Author, Auditor and Manager by stable ID. Each section lists stable IDs in display order. W retains its ID when renamed Admin. Run each section policy in its own instance. In the ledger, start with ten million entries, amounts `10 + (i % 70)` and exact unsigned 64-bit base plus offset IDs. Stage and accept frames separately. For the playlist, run the exchange on two independent replicas. Also refuse the second write of undo on a fresh run. The removal survives, the command stays incomplete and further undo waits for resynchronization.

## Implementation choices for the first two phases

The first prototype has no cross-agent publication protocol. A thread can retain a writer after its creator returns. The question is what should happen if an application starts sharing its heap while it has reactive readers. The requirements are a predictable failure, no unreported stale hits, no transfer of authority and no overhead proportional to the storage graph for an unobserved write.

| Direction and decision | Ergonomics | Prior art | Optimized engine cost | Correctness | Host and lifetime |
| --- | --- | --- | --- | --- | --- |
| Keep agent-local subscriptions across sharing. Reject because writes can be missed. | Silent stale results are hard to diagnose. | A Rust thread-local cell is useful only while its writers remain local. | Cheap local invalidation. | Another agent can bypass every edge. | A delayed sink may publish a revoked value. |
| Refuse to create the worker. Reject because a reader would change existing application commands. | An unrelated display could break a valid worker launch. | Rust rejects some transfers statically via `Send` and `Sync`. Ordinary JS closures lack that proof. | One check per launch, plus tracking which readers survive. | Protects caches by blocking otherwise legal work. | Ownership leaks into host scheduling. |
| Prove isolation per source or synchronize all writers. Reserve until the proof and publication protocol exist. | Most precise for independent widgets. | Rust separates shared synchronized data from local data. A shared reference alone supplies no change notification. | Needs alias and escape analysis or coordinated write barriers, ordering and wakeups. | A precise implementation could satisfy all requirements. A single missed writer breaks recovery. | Needs explicit cross-agent revocation and teardown. |
| End observation at heap sharing. Adopt for the controlled profile. | A worker can start normally. Reactive reads then throw `TypeError` even for unrelated local data. | Closest to a Rust local executor with an explicit confinement boundary. This is a runtime restriction. | One domain check per demand and one walk over active subscriptions at the transition. No graph scan per store. | Deny cached pulls immediately. Invalidate staged work, retire runs at the next job and decline new registration. | The restriction lasts for the agent lifetime. Terminating the worker cannot prove its aliases disappeared. |

The first prototype attaches facts lazily and keeps reverse reader links weak. A production engine can guard unobserved stores in inline caches, install watchpoints on first use and deoptimize when coverage changes. Collect a location and its validity separately. Do not change the user-visible object shape or allocate one observer per array element. These are implementation strategies and cost expectations. The interpreter tests establish ordering, liveness and worklist behavior. They do not measure optimized engine throughput.


## Current checking boundary

The consumer-free binding control performs the switch through `switchToRight()`, as in the first example. On the baseline interpreter, a direct assignment after a closure declaration can produce `RT_CONSTANT_CONDITION` at the captured Boolean test before the script body runs. The engine driver keeps that spelling as a separate characterization. A delayed initializer is checked independently of this declaration-time narrowing. Both direct changes and changes through a helper are tested. A mutable input can change between demands.

## Checking fixtures

Run `node examples/reactivity/check.mjs` in this checkout. Pass the engine checkout as the final argument to compare the independent test copy. Add `--sync` before that path to write the reviewed sources and expectations. Digests are SHA-256 over UTF-8 with LF endings, including the final newline. For JSX, hash the first JavaScript fence under each linked heading. Update digests only after reviewing source or demo edits. The comparison checks all named files and rejects orphaned snapshots.
