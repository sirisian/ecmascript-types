# Length changes during reference iteration

A reference loop fixes the length of the storage it walks. A rejected resize throws `TypeError` at the operation, even if the allocation has room and even if the body would restore the old length before the next iteration.

```js
const a: [].<uint8> = [1, 2];
a.reserve(10);
let inner = false, outer = false;
try {
  for (let ref item of a) {
    try { a.push(3); } catch (error) { inner = error instanceof TypeError; }
    item = 7;
    break;
  }
} catch { outer = true; }
String([inner, outer, a.length, a]); // "true,false,2,7,2"
a.push(3); // succeeds
```

The distinction matters for a UI or a logger. The write of `7` is real. The rejected push creates no new element, length change or removal to report. An ordinary effect of evaluating an argument still happened.

## Which operations fail

| Operation on the loop's storage | Result of the loop check |
| --- | --- |
| `push(x)`, `pop()` on a nonempty array, `shift()`, `unshift(x)`, a splice that grows or shrinks | Throw before insertion checks, species lookup, element reads, movement, deletion or growth. This includes an ordinary Array, a tuple with a variable rest, and calls through an alias. |
| `a.length = n`, a length descriptor, an indexed definition at or past the end | Apply ordinary count conversion first when applicable. Reject an actual length change before defining an element, preparing gap defaults or truncating. `Reflect` also throws. |
| `a.push()`, `a.unshift()`, `a.splice(i, 1, value)` replacing one existing item, an equal length assignment | Continue with the usual rules. Types, writability, counts and live locations still matter. |
| `item = value`, a store through a span, a replacement at an existing index, `reverse()` | Keep ordinary location and store checks. A window into an owned array still checks its own bounds and source lifetime. |
| `reserve(n)` or `shrinkToFit()` | Allowed by the loop. A move invalidates the current borrow immediately. Its next use throws. A no-op preserves it. |
| Growable SoA `push` and nonempty `pop` | Reject before growing any column, reading fields for scatter or gathering and removing a row. Field stores and mutable whole-row stores remain available. |
| A standalone `ref`, ordinary value iteration or a callback receiving `ref a[i]` | These introduce no loop pin. The [existing location rules](references.md#reference-iteration) apply, including permanent invalidation on removal of an owned element. |

Keep the [insertion order](array-numeric-arguments.md#when-are-insertion-arguments-checked). Evaluate actual arguments and collect a spread once. Then the intrinsic obtains its receiver, length, indices and counts. A throwing iterator or index coercion wins. Check the proposed final length against the **current** storage length when validating the mutation plan. For a same-length replacement an invalid item can still fail at the argument boundary. Existing early errors are unchanged.

A getter, conversion, species constructor or setter may start a generator and leave it suspended in a loop. After such effects, check again before continuing an incompatible mutation. Stop at the first conflict, keep completed effects, and propagate an earlier throw. An independent operation in a callback has its own checks. A setter that consumes a direct store without extending the array may still run. An ordinary index assignment can already have checked its value when it reaches the own definition. If a trap starts a suspended loop instead of forwarding the last element store of `push`, keep the trap's effects and refuse a conflicting final length write before calling the trap again. Likewise, a loop started by a `splice` species constructor can stop the call before it fills in the result.

Use storage identity across `any`, reflection, borrowed methods and eligible Proxy aliases. Get the loop bound once through the original receiver. Keep normal traps for element access. A Proxy's reported bound does not redefine the target's physical length. Compare a resizing intrinsic's proposed length with that physical length without another observable `get`. This grants no permission to read typed argument contracts through a Proxy or to proxy a layout-backed array. Direct forwarding still checks the actual destination. Independent arrays with identical contents are unrelated.

## How long the rule lasts

Acquire the pin after the single length read and before the first borrow. Each iteration borrows its own current location. `continue`, rebinding the iteration variable and closing an inner loop leave the outer loop in force. On any exit, release just that loop after cleanup inside the loop and before control reaches enclosing code. This includes a labelled transfer, return, error and generator close. A closure retaining an element after exit retains its original liveness requirements.

```js
const rows: [].<uint8> = [1, 2];
function* walk() {
  for (const ref row of rows) {
    yield row;
  }
}
const it = walk();
it.next();
try {
  rows.pop(); // TypeError while walk is suspended
} catch (error) {
  if (!(error instanceof TypeError)) throw error;
} finally {
  it.return(); // closes walk even when pop throws
}
rows.push(3); // succeeds
```

Suspension at `yield` or `await` retains the pin, including during [asynchronous cancellation cleanup](threading.md). Other agents accessing the same storage see it too. A worker discarding a pending continuation on exit releases its pins. A yielded generator exported to another agent can still resume and keeps its pin. Explicit close or completion is deterministic. A discarded continuation may cease to protect the storage once it can no longer resume. There is no collection deadline. Close a cursor or arrange cancellation when other code needs to resize promptly.

```js
const xs: [].<uint8> = [1, 2];
let seen = "";
for (const ref x of xs) {
  xs.reserve(64); // moves on the first visit only
  try { seen += x; } catch (e) { seen += e.name; }
}
seen; // "TypeError2"
```

A stored element reference carries the allocation generation and removal identity it acquired. Replacing a value keeps the location. A removed owned element stays invalid after regrowth. An ordinary Array property reference still denotes its key. Buffer-backed views retain their [bounds and recovery rules](resizable-view-lifetime.md). Nothing here adds an iteration protocol for other iterables, freezes the values or makes simultaneous element accesses race-free.

## Why enforce this at the operation

Requirements include catchability in the body, no transient resize, unchanged capacity on refusal, usual argument effects, no scans of the existing contents and no count of individual borrows. Completion can show the normal methods. An editor can warn on a proved resize yet must still allow a user to catch the runtime failure.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production cost | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Compare length or a mutation epoch at the next iteration | The wrong catch runs after writes have escaped. | Java's fail-fast iterators detect modification. Rust's live mutable iteration prevents conflicting access sooner. | Cheap comparison, an epoch adds resize traffic. | Length misses paired changes. Either detects too late. | Reject. Observers can already see the edits. |
| Rely on a static exclusion or count all live borrows | A disabled method or unexpected error follows even a standalone borrow. | Rust's `iter_mut` requires exclusive access. `RefCell` enforces broader borrowing rules dynamically. | Proof through dynamic calls is incomplete. Counting adds work per borrow. | Forbids allowed aliases and growth within capacity outside a loop. | Reject. Abandoned borrows could block the container. |
| Check only at the final length write or undo earlier writes | The method throws in the right place but the user may lose data. | JS methods perform ordered effects. Rust does not supply rollback for arbitrary callbacks. | Late check is cheap. Undo needs saved state and cannot retract setter effects. | A shift can already overwrite several elements. | Reject. Loses the preflight guarantee. |
| Guard planned changes and the actual storage operations | No new API. The caller can recover locally and keep using a live element. | Rust motivates protecting the traversal. JS keeps aliases, traps and ordered effects. | One guard per active loop and a check on resize paths. No content scan. | Catches transient changes and reentry, preserves capacity-only relocation checks. | **Choose this.** Works for ordinary Array storage and column sets. |

## Suspension and abandonment

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production cost | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Forbid suspension or close the loop at suspension | A helper using `await` becomes illegal or loses work. | Rust permits borrows in suspended computations subject to lifetime checks. | Simple synchronous guard. | Changes valid control flow. | Reject. Breaks asynchronous cleanup. |
| Release on suspension and revalidate on resume | An unrelated task succeeds, the reader fails later. | A versioned iterator can do this. Rust's active borrow is a stronger constraint. | Needs a version check and a rule for shrink then regrowth. | Violates operation-time refusal and the captured bound. | Reject. Changes which caller must handle the error. |
| Retain every suspended loop strongly until explicit exit | Easy to explain until a discarded iterator blocks writes forever. | JS has no guaranteed close on abandonment. Rust drop has different lifetime rules. | Simple count, potentially retained frames. | Protects resumable loops but can orphan a pin. | Reject. Storage must not keep discarded work alive. |
| Keep the pin while resumable, release on exit, allow weak cleanup | Closing works immediately. Dropping a handle gives no timing guarantee. | Matches JS weak liveness and generator close, with a narrower restriction than Rust exclusivity. | A suspended frame can own a weakly linked record. Ordinary loops need no heap registry of elements. | Covers nested and out-of-order closes, cancellation and abandoned work. | **Choose this.** Never release a still-resumable loop merely because its worker returned. |

A production engine can keep a flag or nesting depth in backing metadata and move a guard to the continuation on suspension. The ordinary element load and in-range store inline caches can retain their shapes. Only transitions that might grow or shrink need a guard, with revalidation after calls capable of invalidating the plan. A shared heap must coordinate pin acquisition with length publication across agents. No global lock, proxy allocation, reversible log or per-element observer is implied.

Prior art includes [Rust vector iteration](https://doc.rust-lang.org/std/vec/struct.Vec.html#method.iter_mut), [Rust conflicting borrows](https://doc.rust-lang.org/error_codes/E0502.html), [Rust dynamic borrowing](https://doc.rust-lang.org/std/cell/struct.RefCell.html#method.borrow_mut), [Java ArrayList](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html) and [ECMAScript liveness](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-liveness).

For a suspended sample editor that permits position edits while pinned, see [array observations and borrow validity](reactivity.md#array-observations-and-borrow-validity).
