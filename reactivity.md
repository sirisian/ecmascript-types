# Reactivity

## First milestone

The first working example will switch a formula between two ordinary bindings of equal value. Read the formula immediately, then let the host drain after each action. The fixture's local module stands for the proposed standard exports. The host supplies a bound, one-argument `record` sink. These are future semantics. The baseline tests exercise existing language behavior with the consumers absent.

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

## Fixtures

[Case manifest](examples/reactivity/cases.json) · [JSX macro](examples/jsx.md#the-macro) · [Runnable demo](examples/jsx.md#the-demo)

The sources are typed modules. The `typed+jsx` mode additionally requires the captured JSX preprocessor. Commands, host callbacks, clock ticks and frame controls in the manifest describe host scenarios. They are data, never dynamically evaluated. A command string is one event, with a drain at its end. For an empty command list, sample the named fields and drain once. For a variant, replay the indicated number of completed steps in a fresh instance before taking the alternate action. Zero means immediately after registration, before the first pull or drain. Two strings in one row include a drain between them. Mount precedes the first drain. Read expected fields in declaration order. A history target names the root eligible for an independent authorized recorder in that scenario. `none` requests no recording. Phase 0 checks source integrity and runs the unchanged JSX demo and the separate language controls. Every future application is marked `deferred` until its own engine assertions land.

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

## Current checking boundary

The consumer-free binding control performs the switch through `switchToRight()`, as in the first example. On the baseline interpreter, a direct assignment after a closure declaration can produce `RT_CONSTANT_CONDITION` at the captured Boolean test before the script body runs. The engine driver keeps that spelling as a separate characterization. Check both spellings when specifying delayed initializers. A mutable input can change between demands.

## Checking fixtures

Run `node examples/reactivity/check.mjs` in this checkout. Pass the engine checkout as the final argument to compare the independent test copy. Add `--sync` before that path to write the reviewed sources and expectations. Digests are SHA-256 over UTF-8 with LF endings, including the final newline. For JSX, hash the first JavaScript fence under each linked heading. Update digests only after reviewing source or demo edits. The comparison checks all named files and rejects orphaned snapshots.
