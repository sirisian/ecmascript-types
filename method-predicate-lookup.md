# Method lookup and entry predicates

A class declaration tells an editor which arguments a method accepts. A call also reads a JavaScript property. A program can change the function supplied by that read.

```js
class B {
  n(y: uint8): uint8 where y > 3 where return > 4 { return y; }
}
class D extends B {
  n(x: uint8): uint8 where return > 0 { return x; }
}
const d: D = new D();
const before = d.n;
D.prototype.n = x => 7;
const after = d.n;
d.n(2); // 7
```

The override adds a result condition. It keeps `B`'s entry and result conditions. Without the assignment, the call fails at `where y > 3` before evaluation. With the assignment, lookup finds the arrow. Applying `B`'s predicate to that arrow would reject a call that returns 7. The same reasoning applies in a Script, in a Module and through an alias of the receiver or constructor.

The saved functions make the difference observable. In separate calls, `before.call(d, 2)` fails the inherited entry, `before.call(d, 4)` fails the inherited result, and `after.call(d, 2)` returns 7. A later [partial declaration](live-inherited-methods.md) can contribute to the contract of the saved method. Assigning a new value to a property does not register an override.

## What is checked

1. First check the declarations. An incompatible override is an error even if the program intends to replace it immediately.
2. Check the call against the independently established view. With `d: D`, retain receiver requirements, parameter domains, argument labels and placement, reference permissions and result type. For example, `d.n("two")` still fails the `uint8` parameter check. A call through a written interface, structural method signature or abstract signature must satisfy that signature's own predicates.
3. Check a concrete method's single decidable entry or specialization condition before evaluation when the lookup still establishes it. This includes an entry inherited by a result-only override. If earlier effects could select a different function, leave this check to the function actually obtained. Keep the existing rules for [multiple alternatives](open-method-overloads.md).
4. At execution, perform the property read once. The chosen function checks its own specialization, entry and [result obligations](inherited-result-obligations.md). The receiving location enforces its type. An ordinary replacement with its own stricter entry can fail before its body. Its result condition can fail only after the body produces a result.

An editor can keep offering `n(x: uint8): uint8` on `d`. It can display the declaration's inherited clauses with their source. It should underline `2` for a known violation. When a write can displace the method, presenting that violation as certain would send the author to repair the wrong function.

## Which effects matter

Consider the search from the receiver up to and including the object supplying the property. For static calls the search goes through the constructors. A change to a link above the first matching property cannot redirect this search. The method found there can still have inherited obligations.

| Operation before or during the call | Consequence for the example |
| --- | --- |
| Write `d.n` through an erased alias, or define a getter on `D.prototype` | Either can supply a different function. Never execute a getter while checking. If it returns the old function, that function still enforces its entry. |
| Change `B.prototype.n` while `D.prototype` supplies `n` | Lookup still reaches the override. The rules for the override's inherited contract continue to apply. |
| Remove the override or change a link traversed to find an inherited method | Check the function found by the new lookup. Deletion can expose a base method or leave no callable. |
| Change a different key, another fresh instance or a shadowed class of the same name | Preserve the early error when the targets are disjoint. An unknown computed key can overlap. |
| Replace the method while evaluating the receiver or key | The write can change this lookup. A called helper, constructor or conversion can perform the write. |
| Replace it while evaluating the arguments or in a later statement | The selected function has already been read. Account for a possible earlier iteration or invocation before using source order. |
| Call a private method | A public property whose spelling resembles a private name cannot replace it. |

The analysis follows execution order across earlier Scripts and linked module dependencies. An immutable import tells us which constructor was read. Its prototype can still be edited. An unresolved lookup supplies no evidence for omitting a runtime check. As with other early obligations, an already checked body is judged with the evidence available when checked. A later consumer cannot retroactively change that judgment.

## References and performance

Suppose an argument reads a reference to the last element of an array. A getter for `n` can pop that element before argument evaluation. Reading the reference then throws before the replacement body runs. If the body pops the element, a later read throws even if the call returned normally. Saving the function neither pins the element nor renews a dead reference.

A production engine can index earlier effects by property key and track allocation identity and prototype dependencies. Ordinary dispatch still uses receiver shapes, prototype validity and an inline cache for the callee. A cache miss can recover at execution. It cannot undo a diagnostic that prevented evaluation. A shape alone also misses a new value stored in an existing data slot. A compiler that specializes the function must guard that value or depend on invalidation as well. None of these facts establishes storage liveness.

## Choosing the rule

The comparison uses [Rust method lookup](https://doc.rust-lang.org/reference/expressions/method-call-expr.html), [ECMAScript ordinary property access](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget) and [ECMAScript call evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall). Rust searches candidate receiver types for inherent and trait methods. It has no equivalent of assigning a different function to a JavaScript prototype slot.

| Direction | Ergonomics and editor feedback | Prior art and limits | Production cost | Types and liveness | Decision and other effects |
| --- | --- | --- | --- | --- | --- |
| Always apply the class entry | Consistent hints, but a valid replacement can prevent the whole module from starting. | Rust's inherent method lookup is closer to a fixed declaration. Ordinary JavaScript lookup can return an accessor result. | Cheap static decision. Inline caches cannot correct it later. | Attributes a condition to the wrong function and can suppress an observable reference failure. | Reject. Even a saved constructor leaves its prototype mutable. |
| Require every store to preserve the class contract | Stable hints. An ordinary write or descriptor change can now throw in unrelated code. | Rust checks a trait implementation when declared. A JavaScript setter or Proxy can decide what becomes observable later. | Requires guards across erased aliases, descriptors and prototype updates. | Future getter results cannot generally be proved. Checking by invoking them changes reference timing. | Reject. This would change ordinary property semantics. |
| Defer all method checks on mutable objects | Simple runtime model, but misses errors for untouched methods and weakens signature help. | JavaScript dispatch is dynamic. Rust retains obligations even across an abstract call. | Throws away useful proofs and moves more failures to execution. | Loses explicit signature obligations or requires a second rule to restore them. Runtime references still need checking. | Reject. It also misses statically decidable mistakes in uncalled bodies. |
| Separate the written view from the concrete lookup | Keep the signature and report only supported predicate failures. | Rust illustrates the value of a declared contract. JavaScript determines the function and timing. | Reuse effect analysis. Ordinary calls keep their allocation and cache strategies. | Preserves declared boundaries, actual predicates, capture order and fresh liveness checks. | **Choose this rule.** It handles both saved values without imposing a new write barrier. |
