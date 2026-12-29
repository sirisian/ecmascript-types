# Numeric arguments to array mutations

An array insertion can lose a digit before it reaches the array. The value of the following `id` in an ordinary JavaScript expression is the Number 9007199254740992. Its initializer still supplies 9007199254740993 to an eligible `uint64` destination.

```js
const id = 9007199254740993;
const ids: [].<uint64> = [];
ids.push(id);
ids["push"](id);
ids.unshift(id);
ids.splice(1, 1, id);
ids.fill(id, -1);
ids.map(x => String(x)); // three copies of "9007199254740993"
```

An editor can show the element type at the value positions of all four methods. It should keep the index and count positions separate. If a different function is known, its own signature applies. If a replacement is possible, suggestions based on the original array method describe the usual case. Only a proved contract can justify an early diagnostic.

## Follow the function selected by lookup

```js
const id = 9007199254740993;
const a: [].<uint64> = [];
a.put = a.push;
a.push = function (value) { return String(value); };

a.put(id);       // stores 9007199254740993
a.push(id);      // returns "9007199254740992"
a.put(...[id]);  // stores 9007199254740993

const copy: any = id;
a.put(copy);     // stores 9007199254740992
```

Resolve the callable and receiver once. The selected original works under an alias, through a getter, across realms and through a receiver whose static type was erased. An optional call that short-circuits has no arguments to process. A getter that throws keeps its ordinary effect. If an argument replaces the method, the change applies to later lookups. The storage contract can still change. An array can acquire its first contract while evaluating a later argument or coercing an index. In that case, an earlier input to the same call still receives the context when the method takes it.

An explicit `number` or `any` binding for the **input** ends source propagation. Erasing just the **receiver** leaves its backing storage in place. An untyped replacement sees the ordinary argument. A declared parameter supplies its own context. Forwarding an already evaluated value through `call`, a bound function or a wrapper gives the recipient that value. An ordinary array-like with a borrowed method has no typed destination. See [numeric constants across modules](imported-numeric-constants.md) for the same distinction at a live import.

## Use the receiving position

| Intrinsic | Value arguments | Destination |
| --- | --- | --- |
| `push` | All items | Each successive index starting at the captured length |
| `unshift` | All items | Positions starting at zero, before moving the old elements |
| `splice` | Items after `start` and `deleteCount` | Positions starting at the normalized start |
| `fill` | First argument | The common type of the selected nonempty range |

Evaluate each argument in source order. Retain only the eligible numeric expression of the operand that actually produced the argument. A named constant contributes its closed initializer after the ordinary read succeeds. A conditional contributes its selected operand. Keep the source with that occurrence even if a later argument recursively evaluates the same site. Neither a property read nor an imported binding is read again.

Use the original length, index conversion, extent checks, move order and store checks of the selected operation. Apply the existing numeric rules to the closed digits and operators when the method takes the item. A `number` destination still takes the ordinary Number. An integer destination can perform integer arithmetic. A numeric union uses the same ordering as an indexed assignment. A value such as `1e-900` that rounds to zero as a Number cannot silently pass a required integer conversion. An empty `fill` range has no run-time value conversion. Proven early errors are a separate judgment.

```js
const id = 9007199254740993;
const pair: [number, uint64] = [0, 0];
pair.splice(0, 2, id, id);
String(pair[0]); // "9007199254740992"
String(pair[1]); // "9007199254740993"
```

## When are insertion arguments checked?

For the original `push`, `unshift` and `splice`, the items of an owned typed Array behave like parameters once their destinations are known. A direct call can have a proved early error. For a dynamic call the sequence is observable.

1. Finish ordinary argument evaluation, including all spread iteration. A later iterator throw wins over an earlier bad yield. Preserve the values, numeric sources and construction choices of the actual occurrences.
2. Capture length and process the method's index and count arguments. Keep `splice(i)` distinct from `splice(i, undefined)`. Check the safe length, the [pure movement and extent plan](tuple-mutation-plans.md) and any [reference loop pin](reference-loop-liveness.md). An impossible move or resize fails before any item conversion.
3. Use the actual backing now. For a homogeneous array use its element type. For a positional tuple use each destination's type at the proposed final length. Check the items in argument order as at parameters of those types, stopping at the first failure. No items means no conversion. Apply the ordered exception below to the **entire** list.
4. After each successful conversion recheck that the proposed length respects any active reference loop. Check the published length, element contract, tuple shape, fixed extent and active guards against those at the end of planning. A change throws `TypeError` before the next item. An abrupt completion from the conversion wins. Reacquiring the same contract or changing capacity alone leaves the plan intact. The captured length still determines the geometry even if index coercion changed the published length.
5. Only now may the method allocate a removed segment, read or move elements, write, delete or change capacity. Use each prepared value once at its destination. Preserve the [ordinary store checks](typed-store-observations.md), [private insertion tail](array-insertion-initialization.md) and [removal checks](typed-storage-deletion.md). Later failures can leave completed writes visible.

```js
const xs: [].<uint8> = [1, 2, 3];
xs.shrinkToFit();
let ref last = xs[2];
const input: any = [4, "bad"];
try { xs.splice(1, 1, ...input); } catch (e) { /* TypeError */ }
String(last); // "3". No shift, growth or removal by splice.

Object.defineProperty(xs, "2", { writable: false });
try { xs.splice(1, 2, 4, 5); } catch (e) { /* TypeError */ }
xs.join(","); // "1,4,3". Only the second write failed.
```

A conversion can run a constructor. Both constructors below see the old first item. A constructor that writes through an alias leaves that effect visible to the next constructor, even on failure.

```js
class Item {
  v;
  constructor(v: any) { this.v = v === 4 ? v + rows[0].v : v; }
}
const rows: [].<Item> = [new Item(1), new Item(2)];
const replacements: any = [3, 4];
rows.splice(0, 2, ...replacements);
rows.map(x => x.v); // [3, 5]
```

Ordinary arrays without backing, array-likes, windows and Proxies keep their own protocols. Do not unwrap a Proxy to obtain a typed item contract. The separate length restriction follows the iterated storage. A contract first acquired in species code still applies at the store. A window or a reference can become stale even if the argument checks passed. A copy or move never inherits an argument's numeric source.

[Ordered scalar rests](scalar-rest-storage.md) can give the same index several possible owners. Preserve complete membership first. When conversion is needed, try the acquired contracts and candidate runs in their existing order. Only the supplied item receives the source, at the type of that candidate. For `[...[].<string>, ...[].<uint64>]` the string run can take the string form of the ordinary Number. Treating that index as a numeric union would give the integer run priority. Reacquiring a contract must leave the original order intact.

Use the early item check with ordered guards only for a homogeneous primitive backing when every guard has only concrete primitive runs, each run allows zero, and each guard has an unbounded run of exactly the backing type. That run alone can accept the entire backing. All other patterns keep the original item occurrences and candidate search at each reached write. Every active guard still applies at publication.

For `k` independent items on a homogeneous backing, preparation needs O(`k`) item checks and no scan of the previous contents. The engine can reuse evaluated argument slots or a temporary buffer and specialize on the intrinsic, backing type and shape. There is no observable rest array. A fast path must still respect a changed iterator, overlap, range failures, intervening effects and liveness. Moving a suffix and validating a dependent guard have their own costs. `fill` checks each reached store and `set(source, offset)` retains interleaved source reads and writes. Neither receives an eager list of items.

## Spread follows actual iteration

A direct element of a fresh literal in `a.push(...[id])` can supply its digits. The original Array value iterator has to read that element from that literal while the initializer still supplies the data property. Use the index actually consumed, even if the iterator has already advanced. Freezing the literal preserves the contribution. Assigning the same Number back to the slot replaces it. A getter, a wrapper iterator, an inner spread, or a previously stored sequence supplies ordinary values. An earlier spread of unknown length still advances the position for the following argument.

## Design decisions

[Rust's literal inference](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) and [`Vec::push`](https://doc.rust-lang.org/std/vec/struct.Vec.html#method.push) provide a useful expectation for an element input. Rust has a statically resolved element parameter. It has no corresponding mutable JavaScript prototype lookup or recovery of an untyped constant through a module. ECMAScript's [call evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall) and [`splice`](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.splice) determine observable lookup, coercion and move order here.

### Which calls receive the context?

| Direction | Completion and a wrong guess | Prior art and limits | Production cost | Types and references | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Convert the final Number | The suggested type can silently lose a digit. | Ordinary JS calls do this. Rust literals get a target. | Cheapest existing path. | Safe reads, lost numeric source. | Reject. Two different inputs have already become indistinguishable. |
| Require explicit conversion | The user must spell the type again for every insertion. | Rust converts typed values explicitly while inferring fitting literals. | Cheap after explicit conversion. | Preserves liveness but breaks parity with assignment. | Reject as a requirement. Keep as an explicit way to cross an erased boundary. |
| Use the receiver type and method name | A replacement unexpectedly receives another type. | Rust's static method resolution has no equivalent prototype mutation. | Cheap at one shape, incorrect after replacement. | Can reject a valid call or change its effects. | Reject. A name cannot establish identity. |
| Require a static proof for every conversion | Extracting a helper can change a digit. | Rust resolves the call statically. JS also resolves at execution. | Saves a dynamic guard. | Sound for replacements, incomplete for typed storage reached dynamically. | Reject. Proof precision would affect values. |
| Follow arbitrary forwarding | A completion would have to predict a wrapper's eventual callee. | Rust can type a wrapper's own parameters. JS can run arbitrary code. | Requires provenance across calls, proxies and escapes. | Reintroduces discarded digits and risks extending reference lifetimes. | Reject. Respect the forwarding boundary. |
| **Use the selected original and actual storage** | Indexing and insertion agree. Known replacements show their own parameters. | Rust supplies the expectation, JS the lookup order. | Check callee identity and backing at the call site's inline cache. No second lookup or new object shape. | Keeps early errors bounded, preserves reads and reference checks. | **Adopt.** Works for aliases and computed calls. |

### When should a mutator take its items?

| Direction | Completion and a wrong guess | Prior art and limits | Production cost | Types and references | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Convert during argument evaluation or immediately at entry | Looks like a fixed rest signature. A bad guess can suppress an iterator or index effect. | Rust `Vec::push` knows `T` statically. JS coercion can change the backing. | Simple for a stable type, speculative otherwise. | May use a stale destination or the wrong tuple index. | Reject. Geometry and effects have priority. |
| Always convert at each write | A bad last argument can move the suffix or append a prefix. | JS setters interleave. Rust has no dynamic conversion at such a write. | Fuses checks and stores but can do expensive moves before failure. | Keeps dependent order but can invalidate a live reference for a bad item. | Reject as the general rule. Retain for dependent stores. |
| Use a union or always prefer the homogeneous backing | Suggests every readable type works at every position. | Rust tuple positions have distinct types. | Cheap cached projection, extra union dispatch. | Can change the winning scalar run or lose exact digits. | Reject. Neither projection decides ordered membership. |
| Precheck only cheap primitives | The same signature would have two failure orders. | Rust's parameter meaning is independent of inlining. | Good fast path, poor semantic boundary. | Changes observable behavior with specialization. | Reject. Optimize only under the same rules. |
| Stage or roll back the entire mutation | Promises that a later descriptor failure undoes a good write. | Rust's exclusive borrow has no analogue for arbitrary JS aliases and setters. | Potentially copies the suffix or logs every store. | Cannot undo a callback or revive escaped references. | Reject. Preserve the ordinary publication rules. |
| **Check independent items together after planning** | Show the actual item types. A wrong item fails before movement. | Rust supplies the typed item analogy. [`Vec::splice`](https://doc.rust-lang.org/std/vec/struct.Vec.html#method.splice) accepts an iterator, unlike JS spread collected at the call. | Linear in supplied items for ordinary homogeneous storage. Stable shapes can reuse argument slots. | Preserves ordered selection, store checks and liveness. | **Adopt.** The argument check and the write can fail independently. |

### Which spread contributions qualify?

| Direction | Completion and a wrong guess | Prior art and limits | Production cost | Types and references | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Erase all spread sources | Wrapping a literal in a fresh spread changes its last digit. | Rust passes typed iterator items. JS iterates values. | Cheapest iterator path. | Safe, but drops an identifiable contribution. | Reject for identifiable direct elements. |
| Pair syntax with iteration ordinal | Skipping an item silently selects the wrong literal. | Rust iterators can skip items too. JS can replace the iterator. | Simple counter, incorrect on a resumed iterator. | Can attach digits to a different value or a getter. | Reject. Iteration order alone is insufficient. |
| Tag Numbers or store permanent element metadata | Copies can unexpectedly recover lost precision. | Rust's typed items carry their type. JS Numbers have no such origin. | Persistent tags on values or arrays burden ordinary storage and inline caches. | Violates erasure and could retain unrelated state. | Reject. Identical Number values can have distinct sources. |
| **Track a fresh contribution through the actual read** | Obvious inline spreads work. Stored inputs follow their value type. | JS specifies the iterator steps. Rust offers no mutable descriptor analogy. | Guard the original value iterator and data contribution. Use temporary call state. | Preserves replacement, read order and ordinary reference decay. | **Adopt.** An unfamiliar iterator can always use the ordinary path. |

For the arguments a consumer observes and the effects of a failed spread, see [array observations and borrow validity](reactivity.md#array-observations-and-borrow-validity).
