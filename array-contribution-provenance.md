# Declaration provenance of array contributions

An array literal retains declaration provenance from the values that supply its known element contribution. Wrapping a typed value in an array must not erase the annotation that lets a factory publish its result.

```js
function make() {
  const value: string = "s";
  return [value];
}
const wrong: number = make(); // StaticTypeError, before evaluation
```

The array contribution anchors `make`, which publishes `[].<string>`. Naming the array with an unchanged local, nesting it in another array or an object, or narrowing `value` to its singleton value does not remove that provenance. Use the same query-specific provenance for an unannotated immutable initializer. This creates no storage type for an ordinary unannotated `let` and does not make elements readonly.

Literal-only elements, elisions and an annotation used only to select literal arms supply no anchor. An explicit `any` retains its ordinary erasure. Under the existing array-literal Static Type rule, an unknown element or spread contribution makes the literal's result unknown, even beside another annotated element. Empty arrays retain the existing unknown-result rule. Provenance does not create a tuple shape or fixed extent from an array literal's initial length.

For a spread, first determine the static iteration contribution. Retain declaration provenance only through a known contribution of the selected protocol. A mutable Array or tuple storage annotation does not constrain a replaceable `Symbol.iterator`, its yielded types or its count. What it holds types the spread [without proof](spreads-and-patterns.md), and is no provenance. An immutable tuple Composite can supply the sequence its iteration rule guarantees. A declared structural iteration protocol can supply its yielded type without supplying a count. Do not read an iterator hook or run an iterator to discover this information.

## Requirements and decision

The result must preserve annotation-seeded participation, value provenance through equivalent forms, singleton annotations, explicit erasure, protocol uncertainty, independent receiving boundaries and reference liveness. It must not turn control dependence, storage knowledge or a previous query's answer into provenance for this query.

| Direction | Ergonomics and wrong-guess cost | Prior art, including Rust | Production performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Leave all direct array results unanchored | Wrapping a typed value loses return information and autocomplete; extracting an intermediate local can change the phase of a failure. | Rust arrays retain an element type and tuples retain field types. Neither motivates erasing a typed element. | Cheap classification discards already computed evidence; no object-shape or inline-cache advantage. | Violates declaration-derived contribution and immutable-initializer rules. | Reject. |
| Publish every known array shape | Literal-only JavaScript factories gain enforced results and new early errors. | TypeScript infers array types broadly, but erases its checks. Rust's statically typed model has no equivalent gradual participation gate. | Adds compilation and admission work to otherwise untyped code. | Violates annotation-seeded compatibility; provides no liveness evidence. | Reject. |
| Remember any annotation or non-literal type anywhere in the syntax | A typed condition can unexpectedly type literal arms; narrowed singleton annotations can disappear. Autocomplete follows incidental syntax. | Neither Rust field types nor TypeScript element inference justifies control dependence as value provenance. | A scan is cheap but builds the wrong inference dependencies; no layout benefit. | Confuses type shape with derivation, and can override erasure. | Reject. |
| Infer a spread from indexed array or tuple storage | Predictable only while the iterator remains the default; a replacement iterator can yield unrelated values. | Rust iterator associated types describe the actual protocol; its array iteration is not JavaScript's mutable property lookup. | Would require runtime guards that cannot justify a source-level early error. | Contradicts the existing static iteration judgment and can publish an unsound result. | Reject. |
| Retain provenance during each array-contract query, using element derivation and the established iteration protocol | Direct, nested and named forms preserve the same useful contracts; wrong known results fail before execution and unknown protocols retain runtime checks. | Consistent with Rust's component types and protocol-oriented iteration, and TypeScript's element-based inference. Neither determines this proposal's runtime participation or liveness rules. | Reuses the element walk and compiler-owned query metadata. No public property, user-object shape change, wrapper or new inline-cache key is needed. | Preserves declaration identity, erasure, protocol uncertainty, runtime admission and reference liveness without source execution. | Choose, independently of implementation effort. |

[Rust arrays](https://doc.rust-lang.org/reference/types/array.html) are homogeneous fixed-size sequences; [Rust tuples](https://doc.rust-lang.org/reference/types/tuple.html) retain positional field types. [Rust iterators](https://doc.rust-lang.org/std/iter/trait.Iterator.html) describe yielded values through their associated `Item` type. Those facts do not imply a fixed extent for this proposal's inferred dynamic arrays. [TypeScript inference](https://www.typescriptlang.org/docs/handbook/type-inference.html) considers array element types, but its broader erased inference is not an implementation model for enforced runtime boundaries. The performance assessment is a design analysis, not a benchmark.

## Receiving checks after backing mutation

An inferred immutable initialization can preserve an already conforming plain array without installing typed storage. Its static array or tuple view therefore does not prove that a later property read still has the established type. For example:

```js
const value: string = "s";
const values = [value];
function replace(target: any) { target[0] = Symbol(); }
replace(values);
const result: string = values[0]; // TypeError at the receiving boundary
```

Keep the receiving check unless an independent proof establishes the actual storage or property-read contract. Merely holding the array through `const`, or successfully checking its membership at initialization, is insufficient. A failed receiving check leaves the backing replacement in place; a later compatible replacement can be read successfully. A Number replacement instead undergoes the ordinary admitted conversion to String at the receiving boundary. No extra property read, iterator step or source evaluation is needed.

| Direction | Ergonomics and wrong-guess cost | Prior art, including Rust | Production performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Treat every static array or tuple view as authoritative storage | An erased mutation silently invalidates a later annotated value; the displayed type becomes unreliable. | Rust can rely on its storage and safe-access rules. A structurally checked plain JavaScript array lacks that premise. | Fewer checks by assuming an unproved invariant; shape or IC caching cannot make that assumption sound. | Confuses membership at one time with an enforced storage contract. | Reject. |
| Promote every inferred plain array to typed storage | Aliases gain new write failures and observable storage behaviour merely because another binding uses inference. | Rust's typed allocation model does not justify changing a pre-existing JavaScript object through a new binding. | Adds mutation barriers and storage changes; may change layout choices and IC behaviour. | Contradicts the existing preservation rule for conforming inferred aggregates. | Reject. |
| Erase inferred array and tuple views | Removes useful autocomplete and known incompatibility errors to avoid maintaining the view. | Neither Rust nor TypeScript discards all component information for this reason. | Avoids required work by withdrawing the feature. | Breaks immutable inference and contribution propagation. | Reject. |
| Keep receiving checks unless independent storage or property stability is proved | Known types remain useful; incompatible backing changes fail at the next required boundary. | Rust's guaranteed typed storage explains when checks can be eliminated; this proposal must establish its own equivalent premise. TypeScript has no corresponding runtime guarantee. | A real engine can use storage identity, guarded shapes or IC information to remove redundant checks. The proof of concept conservatively retains checks for array/tuple member derivations. | Preserves plain-object identity, admission order, failure state and reference liveness. | Choose, independently of implementation effort. |

## Audit scope

This increment repairs array contribution provenance, applies the existing unknown-element rule consistently, and retains receiving checks on array/tuple member derivations. It preserves the separate static iteration and runtime storage rules. Literal-derived member reads and provenance of named callable declarations remain separate audit work; this change does not silently decide those questions.

## Captured dependencies in inferred arrays

A factory can publish one signature whose construct predicate closes over a different binding on each call.

```js
function make(limit) {
  return (k: { new(n: number): object where n > limit }, n) => new k(n);
}
function Body(n) { this.n = n; }
const a = make(1), b = make(3);
const items = [a, b];
items[0](Body, 2); // enters Body
items.reverse();
items[0](Body, 2); // TypeError before Body
```

The author sees one callable shape in signature help. Forming the list must succeed without invoking the functions or their predicates. Invoking either function still uses its own captured environment. Two calls of `make(1)` can contribute different activations even when the limits happen to compare equal.

### Which contracts can occupy an index?

Where the existing rules establish an inferred array boundary, keep the array homogeneous. For each alternative of the inferred element type, complete its unresolved dependencies independently from the checked contributions actually supplied. A function created directly in the literal can supply its own creation context. Respect the same declaration, binder, parameter, result and predicate checks as for an individual result. Join distinct completions **of the whole element**. Keep an alternative unchanged if no dependency was supplied. Preserve every written or erased constraint, elision contribution, extent and access mode. Neither evaluating a predicate nor inspecting the current contents of an array can supply a missing identity.

For `[[a], [b]]`, each row can satisfy either complete row contract. A row combining the two activations is a different contract. Likewise `[{ f: a, g: b }, { f: b, g: a }]` gives two alternatives for an entire record. It provides no evidence for a record with both fields set to `b`. An individual read can project the alternatives for a path common to every member, such as `rows[0].f`. The dependency stays private to the receiving operation and its checked view. It does not change the symbolic signature shown by tooling.

A plain array that already conforms retains its identity and ordinary mutation semantics. After `items[0] = make(5)` through an erased alias, the next required receiving check through the old view fails for that new activation. Restoring `a` or `b` repairs the read. If an existing boundary establishes typed storage, its writes enforce the completed domain immediately. Both forms permit reordering. Checking a value neither authorizes a reference after its location disappears nor guarantees that future reads still have that value.

The [Rust array model](https://doc.rust-lang.org/reference/types/array.html) provides a useful comparison for a common element type. [Rust closures](https://doc.rust-lang.org/reference/types/closure.html) distinguish an anonymous closure type from the values it captures. Rust's fixed length and static borrow checks do not determine JavaScript's rules for mutable aliases or runtime contract identity.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine cost | Type and liveness checks | Decision |
| --- | --- | --- | --- | --- | --- |
| Erase the element or skip admission | Signature help disappears or a bad value survives to an unrelated use. | Rust trait objects still have a callable interface. | Saves a check by discarding useful specialization information. | Loses anchored obligations and gives no proof of a live location. | Reject because wrapping a value would remove a contract. |
| Demand a single activation or choose the first | Ordinary factory output can fail at initialization or depend on source order. | Rust permits many values of one closure type. | A single environment guard is cheap. | Conflates distinct predicate contexts even for equal captures. | Reject because the second value has its own legitimate contract. |
| Remember a separate contract for every index | Reversing or growing a dynamic list becomes surprising. Tuple completions imply fixed positions. | Rust tuples distinguish positions. Arrays share an element type. | Per-index bookkeeping and invalidation on shifts complicate indexed inline caches. | Changes array extent or mutation rules. A saved index cannot keep a reference live. | Reject because positions are interchangeable. |
| Accept any activation of the same declaration | Completion looks precise but a later write can silently change what a call accepts. | Rust captures affect behavior without entering type identity. This proposal expressly distinguishes predicate environments. | A code-identity guard alone is attractive. | Admits unrelated contexts and weakens an established storage contract. | Reject because code identity alone is insufficient. |
| Reconstruct the target from current backing | An alias can make its own incompatible write appear valid. | Safe Rust storage already enforces its type. Mutable JavaScript backing can have getters. | Rescans can invoke user code and invalidate shape guards. | Makes a candidate its own witness and can repeat a read after invalidation. | Reject because the obligation must be independent of the candidate. |
| Join captures separately at every leaf | Help suggests combinations never contributed by any row. | Rust distinguishes a sum of structs from a struct of independent sums. | Avoids some whole-record tests at the cost of a broader domain. | Invents field combinations and can alter parameter variance. | Reject because it loses correlations. |
| **Join independently completed whole elements** | Preserve common signature help and ordinary reordering. Incompatible writes fail at the established boundary. | Rust's uniform array type is the useful analogy. Runtime capture identity requires an additional check here. | Share templates and guard a set of distinct context identities off the array shape. A direct identity lookup can avoid a linear scan for common callable cases. | Preserve each contribution, its own predicates and existing storage and reference checks. | **Choose.** No new inference anchor, ambient specialization or permanent per-index metadata is needed. |

### Which read supplies the value?

Apply the view to the value obtained by an indexed read after ordinary reference checks. The same projection applies when the intrinsic Array iterator reads that source for a value step, including a bound step on the same iterator. A custom iterator can return anything, including values from another array. Follow its actual result, default selection and closing behavior. A mutable spread with unknown static yield stays unknown. An old checked view cannot supply a fresh read or revive a removed reference.

Several completions of one element alternative can require the same nested read. Retain the first answer for that occurrence through membership and conversion. A changing getter that first supplies a foreign activation cannot make the check pass by supplying a compatible value on retry. Two different positions containing the same inner array still perform independent sequence reads.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine cost | Type and liveness checks | Decision |
| --- | --- | --- | --- | --- | --- |
| Project by iteration count regardless of protocol | Tooling promises an element even when a replacement iterator yields something else. | Rust's `Iterator::Item` is declared by a particular implementation. JavaScript can replace the method. | Cheap counting bypasses the necessary method and receiver guards. | Can attach an unrelated array's obligation to a result. | Reject because iteration need not read the corresponding slot. |
| Read again for every completion | A getter's side effects and the answer to one check depend on alternative order. | Rust matching can inspect one scrutinee repeatedly without performing another JavaScript property read. | Repeated calls disrupt inline caches and magnify work. | Can admit a second answer after rejecting the value actually supplied. | Reject because the alternatives complete one obligation. |
| Snapshot eagerly or cache by object across checks | Unused getters run or later writes disappear from view. | A Rust borrow has a defined lifetime. These aliases have no comparable freeze. | Requires traversal or mutation tracking and retains objects across unrelated operations. | Changes abrupt completion order and can reuse stale observations. | Reject because distinct positions and operations can observe different values. |
| **Observe on demand for the current occurrence** | Respect actual iteration, ordinary side effects and the first failure. Signature help follows the established source. | Rust's distinction between collection and iterator is useful. Dynamic dispatch still requires a guard. | Guard the intrinsic and source. Retain only demanded reads in temporary state with no new object shape. | Reuse inputs across completions of one obligation. Discard failed admission evidence and check reference liveness at use. | **Choose.** Preserve independent union candidates, reentrancy and iterator closing. |
