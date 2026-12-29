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
| Demand | Evaluate the initializer, check the result and cache the exact value or error until invalidation. A changing input can repair a failed check. |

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
| `isCycle(error)` | Accepts any value, returns `boolean` |

Both registrations return before selection. Stop cancels initial or pending work and is safe to repeat. The host stages selections after the command and outer group finish. A write invalidates synchronously. Recheck each candidate before delivery and again after cleanup. Skip obsolete values and schedule a fresh pass. Compare with the last successful delivery using SameValue, including the signed-zero and NaN rules. Only selection collects. Calls to sinks, setup and releases are ordinary typed calls with exactly the arguments shown.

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

A row's position, occurrence and application key answer different questions. Overwriting position one retains that occurrence. Splicing out a row and inserting the same object creates a new occurrence. Stable sorting moves occurrences, including duplicates. In the ledger, selection follows the exact `uint64` ID. IDs `9007199254740992` and `9007199254740993` must never share a Number key. Prepending changes the visible offsets to −1, 0, 1, 2. Scrolling two rows shows 1, 2, 3, 4. Switching accounts resets selection even if revisions match.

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

## Fixtures

[Case manifest](examples/reactivity/cases.json) · [JSX macro](examples/jsx.md#the-macro) · [Runnable demo](examples/jsx.md#the-demo)

The sources are typed modules. The `typed+jsx` mode additionally requires the captured JSX preprocessor. Commands, host callbacks, clock ticks and frame controls in the manifest describe host scenarios. They are data, never dynamically evaluated. A command string is one event, with a drain at its end. For an empty command list, sample the named fields and drain once. For a variant, replay the indicated number of completed steps in a fresh instance before taking the alternate action. Zero means immediately after registration, before the first pull or drain. Two strings in one row include a drain between them. Mount precedes the first drain. Read expected fields in declaration order. A history target names the root eligible for an independent authorized recorder in that scenario. `none` requests no recording. The bindings, cart, search, autosave, feed, clock, bulk and cycle traces run with the standard bridge. The sample editor, ledger and studio also have standalone storage or host checks. Their complete applications still need later query, JSX or history features.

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
