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

Resolve the callable and receiver once. The selected original works under an alias, through a getter, across realms and through a receiver whose static type was erased. An optional call that short-circuits has no arguments to process. A getter that throws keeps its ordinary effect. If an argument replaces the method, the change applies to later lookups. The storage contract can still change. An array can acquire its first contract while evaluating a later argument or coercing an index. In that case, an earlier input to the same call still receives the context at its write.

An explicit `number` or `any` binding for the **input** ends source propagation. Erasing just the **receiver** leaves its backing storage in place. An untyped replacement sees the ordinary argument. A declared parameter supplies its own context. Forwarding an already evaluated value through `call`, a bound function or a wrapper gives the recipient that value. An ordinary array-like with a borrowed method has no typed destination. See [numeric constants across modules](imported-numeric-constants.md) for the same distinction at a live import.

## Use the receiving position

| Intrinsic | Value arguments | Destination |
| --- | --- | --- |
| `push` | All items | Each successive index starting at the captured length |
| `unshift` | All items | Positions starting at zero after the required moves |
| `splice` | Items after `start` and `deleteCount` | Positions starting at the normalized start |
| `fill` | First argument | The common type of the selected nonempty range |

Evaluate each argument in source order. Retain only the eligible numeric expression of the operand that actually produced the argument. A named constant contributes its closed initializer after the ordinary read succeeds. A conditional contributes its selected operand. Keep the source with that occurrence even if a later argument recursively evaluates the same site. Neither a property read nor an imported binding is read again.

Use the original length, index conversion, extent checks, move order and store checks of the selected operation. At a reached write, apply the existing numeric rules to the closed digits and operators. A `number` destination still takes the ordinary Number. An integer destination can perform integer arithmetic. A numeric union uses the same ordering as an indexed assignment. A value such as `1e-900` that rounds to zero as a Number cannot silently pass a required integer conversion. An empty `fill` range has no run-time value conversion. Proven early errors are a separate judgment.

```js
const id = 9007199254740993;
const pair: [number, uint64] = [0, 0];
pair.splice(0, 2, id, id);
String(pair[0]); // "9007199254740992"
String(pair[1]); // "9007199254740993"
```

Ordered scalar rests can give the same index several possible owners. Preserve complete membership first. When conversion is needed, try the acquired contracts and candidate runs in their existing order. Only the supplied item receives the source, at the type of that candidate. For `[...[].<string>, ...[].<uint64>]` the string run can take the string form of the ordinary Number. Treating that index as a numeric union would give the integer run priority. Reacquiring a contract must leave the original order intact.

A failed conversion follows the operation's existing failure and publication rules. Earlier visible writes remain visible. A move does not reuse the source of an insertion. A read-only window, a stale reference, growth invalidation and a frozen array retain their respective checks. Numeric information conveys no permission to retain a reference or write through it.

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

### When is the target known?

| Direction | Completion and a wrong guess | Prior art and limits | Production cost | Types and references | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Convert at argument evaluation | Later arguments can change the target or fail to run. | A Rust vector has a stable element type. JS coercion can reenter. | Cheap if monomorphic. | Can precede a bounds or liveness error. | Reject. The destination can still change. |
| Preconvert the whole planned range | Looks atomic even for a method with visible earlier writes. | Rust's homogeneous arguments do not model JS's interleaved writes. | Temporary list and a separate pass. | Changes failure order and bypasses per-write checks. | Reject. Preserves too few observable effects. |
| Use the union of possible positions | Suggests values the selected slot may refuse. | Rust tuple positions are distinct. An enum is a different contract. | A cached union is cheap to access but needs dispatch. | Loses ordered rest priority and actual tuple ownership. | Reject. A possible read type cannot choose the write. |
| **Convert at each reached destination** | One relevant slot explains both the suggestion and failure. | Rust supplies the target analogy. JS supplies write order. | Cache a pure specialization per source and type. Guard each store as usual. | Preserves candidate order, move checks and liveness. | **Adopt.** Works with partial progress and private insertion. |

### Which spread contributions qualify?

| Direction | Completion and a wrong guess | Prior art and limits | Production cost | Types and references | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Erase all spread sources | Wrapping a literal in a fresh spread changes its last digit. | Rust passes typed iterator items. JS iterates values. | Cheapest iterator path. | Safe, but drops an identifiable contribution. | Reject for identifiable direct elements. |
| Pair syntax with iteration ordinal | Skipping an item silently selects the wrong literal. | Rust iterators can skip items too. JS can replace the iterator. | Simple counter, incorrect on a resumed iterator. | Can attach digits to a different value or a getter. | Reject. Iteration order alone is insufficient. |
| Tag Numbers or store permanent element metadata | Copies can unexpectedly recover lost precision. | Rust's typed items carry their type. JS Numbers have no such origin. | Persistent tags on values or arrays burden ordinary storage and inline caches. | Violates erasure and could retain unrelated state. | Reject. Identical Number values can have distinct sources. |
| **Track a fresh contribution through the actual read** | Obvious inline spreads work. Stored inputs follow their value type. | JS specifies the iterator steps. Rust offers no mutable descriptor analogy. | Guard the original value iterator and data contribution. Use temporary call state. | Preserves replacement, read order and ordinary reference decay. | **Adopt.** An unfamiliar iterator can always use the ordinary path. |
