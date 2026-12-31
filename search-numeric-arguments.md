# Numeric arguments to array searches

The integer you just stored should be the integer you can find. These searches all take the same eligible input at `uint64`.

```js
const id = 9007199254740993;
const ids: [].<uint64> = [id, 1, id];
const viaAny: any = ids;
ids.includes(id);           // true
ids["indexOf"](id);         // 0
viaAny.lastIndexOf(...[id]); // 2

ids.findId = ids.includes;
ids.includes = function (v) { return String(v); };
ids.findId(id);             // true
ids.includes(id);           // "9007199254740992"
```

The original function carries the search behavior. Lookup selects the replacement in the last call. Its ordinary Number argument loses the low bit. A replacement with a declared parameter follows the same rules as any other call to that function.

Erasing the receiver preserves its storage. Erasing the argument loses the source that would distinguish these two integers.

```js
const id = 9007199254740993;
const ids: [].<uint64> = [id];
const y: any = id;
ids.includes(y);                      // false
ids.includes(uint64(id));              // true
Array.prototype.includes.call(ids, id); // false
```

A declared `number` also ends propagation. When the checker proves a `uint64` parameter, it rejects an argument declared as `number`. If the receiver is hidden behind `any`, the search takes the already rounded value at runtime and misses.

A value forwarded through `call`, `bind` or `Reflect.apply` has already crossed a call boundary. An explicit conversion before forwarding preserves the intended value. The [rules for mutations](array-numeric-arguments.md) and [copies](copy-numeric-arguments.md) also govern the producing operand, constant expressions, imports and spread contributions. A fresh literal spread can contribute the element that the original iterator actually read. A stored sequence, a generator or a replaced data property supplies its ordinary value.

## Which signature to show

Suggest `includes(value: T, fromIndex?)` with a Boolean result and `indexOf` and `lastIndexOf` with a result of `number | undefined` in typed code and `number` elsewhere. Keep the ordinary start-index coercions. A miss yields `false`, and for the index methods `undefined` in typed code and -1 elsewhere ([Searches](searches.md)). For an uncertain lookup, an editor can label the signature as conditional on selecting the original. Report a builtin argument error statically only when both the selection and the relevant contract are established.

| Receiver of the original | Comparison context |
| --- | --- |
| Array carrying an element type | Its actual element type, even through `any` |
| Tuple | The union of its position types. Each rest contributes its element types. An empty fixed run contributes nothing. |
| `Span`, `ReadonlySpan` or a view over a buffer | The exposed element type. A read-only window can widen it. |
| Array without typed storage in checked code | The receiver expression's static array element type can supply a context for an eligible numeric input. The array acquires no storage contract. |
| Other receivers | The ordinary argument value |

A union that accepts a Number directly keeps that Number. For example, on a `[uint64, number]` holding `[id, 1]` the search for `id` misses. Its ordinary Number is distinct from the first element. Use `uint64(id)` to request that representation. The same rule applies when a read-only window exposes `uint64 | number` over `uint64` storage.

In checked code `[1n].includes(1)` finds the BigInt. The array literal's static element type is enough to build the eligible input. An untyped script retains the JavaScript result `false`. Neither case needs a scan of the elements to discover their type. Native TypedArray searches keep their existing rules.

## When to take the argument

1. Select the function and receiver once. Evaluate the arguments, including spreads, in source order. A later argument can install a storage contract. It can also throw before the search begins.
2. For the original Array search, after converting the receiver to an object, determine the comparison context. Take the first argument once at that type, with `undefined` for omission. Use the existing numeric admission rules. Repeat no binding read, getter, condition or iterator step. A dynamic range failure occurs here even on an empty typed receiver.
3. Read the length. For nonempty receivers apply the usual start-index rules. Coercion can run code, but it cannot change the already selected search value. Omitting the start of `lastIndexOf` begins at the end. Passing `undefined` starts at zero.
4. Keep the original traversal. `includes` uses SameValueZero and reads holes as ordinary property lookups. The two index methods test presence and use strict equality. Keep all liveness checks at the operations that require them. A captured numeric source carries no reference or permission.

For example, `b.includes(1e-900, index)` on an erased receiver with `uint64` storage evaluates the expression `index` before failing the numeric check. It never calls `index.valueOf()`. If evaluating `index` itself throws, that exception wins. On a stale window, an invalid needle can fail before a read checks the window. A valid needle never makes a stale read legal.

## Decisions

[Rust slice `contains`](https://doc.rust-lang.org/std/primitive.slice.html#method.contains) takes a reference to an element and requires `PartialEq`. A caller can use an iterator predicate for another comparison. That is a close analogy for the expected input type. [ECMAScript Array searches](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.includes) supply dynamic lookup, coercion and the distinctions between the equality operations. Rust has no mutable method prototype or sparse slice positions.

### Which calls get a comparison context?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production cost | Types and liveness | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Always compare the ordinary value | An exact integer just stored can silently go missing. | Plain JS behavior. Rust supplies a typed search input. | No conversion or guard. | Preserves reads but loses eligible digits. | Reject. Breaks established typed searches. |
| Use the spelling and static receiver | A dot call can work while an alias misses. A replacement can be rejected before entry. | Rust resolves a method statically. JavaScript can replace it. | Cheap early specialization can target the wrong function. | Ignores late storage and can reorder failures. | Reject. Neither the property name nor an editor hint proves selection. |
| Convert only at statically proved calls | A harmless wrapper or erasure can change a successful search to a miss. | Rust resolves the call before execution. Dynamic JS lookups are common. | Cheap for proved calls. Dynamic sites lose specialization. | Keeps replacements safe but drops actual receiving contracts. | Reject. Proof strength would determine observable results. |
| **Use selected identity and the actual context, with a checked fallback** | Aliases work, and an explicit conversion handles forwarding. | Rust motivates the typed input. JS determines dispatch. | Guard the function and storage in the call site's inline cache. Reuse argument evidence. No new receiver properties or shapes. | Actual storage takes priority. The fallback grants no storage or reference rights. | **Recommend.** A runtime guard supports conversion. A static error requires independent proof. |

### When should conversion happen?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production cost | Types and liveness | Decision and other consequences |
| --- | --- | --- | --- | --- | --- |
| Convert during evaluation of the first argument | A later argument can change the applicable type or supply the exception the caller expects. | Rust already knows the parameter type. JS arguments can run code. | May require invalidating an early storage assumption. | Can fail before later effects and miss storage acquisition. | Reject. Lookup fixes only the function and receiver. |
| Wait for a nonempty range or first match candidate | Bad inputs sometimes look like ordinary misses. | Lazy iterator predicates in Rust can skip work. Here the input is a parameter. | Saves a conversion on empty ranges. Adds a branch. | Moves failures past length, coercion or liveness checks. | Reject. Changes the observable order. |
| Convert per slot or try every tuple representation | A search can match a different type depending on traversal direction. | A Rust slice has a single element type. A JS search uses one value. | Repeated conversions and potentially polymorphic inner loops. | Violates union admission and can change equality. | Reject. A search has no destination slot. |
| **Take one argument at entry to the selected search** | A single signature predicts the input and a range error has a consistent point. | Rust suggests one typed value. JS supplies the traversal. | Specialize once outside the loop. Keep ordinary indexed load caches. | Preserves argument effects, range errors, existing reads and reference validity. | **Recommend.** Retain the difference between omission and an explicit start. |

## A converted element and the selected operation

```js
let a: [].<uint8> = [(1 := uint8)];
if (false) a.includes("s");
```

The element is a `uint8`. In a fresh realm with the original methods, forming that value from the numeral leaves the Array and its lookup path intact. An editor can show the element contract and flag the unreachable call, just as it can with an empty initializer. The same reasoning applies to a converted argument. The conversion still checks its own input. A `uint16` value used as the search argument retains its type even if the original numeral would have fit in `uint8`.

An unrelated conversion matters too. In a previous Script, define a class whose converting constructor replaces `Array.prototype.includes`. Evaluating `(1 := Wrap)` between the declaration and the search now reaches the replacement. A getter resolving a type can change the lookup even during pre-evaluation. Source order alone cannot rule out that effect. The checker conservatively withholds the intrinsic judgment when such a conversion is unresolved in its source screen.

Keep the two proofs separate. Establish the intrinsic numeric target at the conversion, then establish the receiver and the actual function at lookup. A prior Script can introduce a lexical binding or a getter for the type name. A write through an alias can replace the method. Checking may inspect engine-owned identities and ordinary descriptors without invoking getters. When evidence runs out, the selected function still checks its own contract at execution. A later argument cannot retroactively change an already selected function.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Engine cost | Type and reference correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Discard lookup evidence on any conversion | Adding an explicit element type makes a useful squiggle and signature disappear. A mistake surfaces only if execution reaches the search. | Ordinary JS permits conversion hooks, but that concern does not apply to this established operation on a numeral. | Cheap check, more dynamic calls. | Conservative for replacement and liveness. Loses a required check on a proved call. | Reject the blanket rule. |
| Trust the annotation, method name or target spelling | Gives predictable completion until an own method or a shadowed name changes the answer. A valid program can be rejected. | [Rust slice search](https://doc.rust-lang.org/std/primitive.slice.html#method.contains) has an element contract. JS property lookup permits replacement. | A shape check or prototype guard can support a fast path only when execution reaches it. | Cannot establish callable identity before execution or preserve a reference across user code. | Reject. |
| Preserve evidence through a proved intrinsic conversion of a numeral | Keeps the precise signature on the common path. An uncertain lookup still allows a replacement. | Rust's element contract is useful once identity is established. JS still determines the function at lookup. | Reuse binding and effect facts during checking. No new shapes, inline-cache keys or runtime fields. | Keeps the converted domain and each existing mutation and liveness check. | **Recommend.** Applies equally to fixed-extent operations and searches. |

The implementation uses the same bounded intrinsic check for a plain or parenthesized numeral in an initializer or argument. This gives no general license to treat a conversion through an unknown value, a type alias or a parameterized target as effect-free. The analogous rule for a constructor read is described in [deferred constructor origins](deferred-global-constructor-origins.md).
