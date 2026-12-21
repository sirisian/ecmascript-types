# Readonly stores after constructing through a mutable binding

A call can establish which class a function constructs at a particular read. That can settle whether a store is forbidden even when a later caller could construct a different class. This extends [the rules for deferred constructor reads](deferred-global-constructor-origins.md).

```js
value class K { n: uint8; s: string; }
class H { readonly k: K = new K(); }
function f() {
  const h = new H();
  h.k.n = 5;
  return String(h.k.n);
}
f();
```

The Script fails checking at `h.k.n`. The diagnostic names `k` because `n` occupies part of its storage. The same rule applies if `K` has only the numeric field. Neither the representation of a value nor the presence of an enclosing `try` changes the check.

Now run the declarations alone as one Script and the following as another in the same realm.

```js
class R { k = { n: 0 }; }
H = R;
f();
```

The second Script returns `"5"`. With the original `H`, a later call would throw a `TypeError` at the store. A definition alone supplies no invocation. Even a known call that constructs the original class cannot impose that class on the result of a later call.

## Which evidence may the checker use?

Use the established invocation contexts when they agree at the actual read. The selected body must be determined and construction must preserve the instance, including through the base constructor. Use the type arguments in scope at the construction. A shadow introduced further down the path cannot change them.

For an otherwise unresolved receiver, check the store through the construction itself or a chain of simple unannotated `const` bindings of that result in this activation. Parentheses are immaterial. Stop at dynamic scope, mutable storage, an explicit view such as `any`, a reference binding, a nested deferred body or deferred class initialization. An independently stable capture still has its usual meaning. A `const` inside a factory can hold a different constructor or instance on the next call. Two closures from that factory can exist at once.

Keep the evidence local to the readonly check. It supplies no inferred local or return contract and grants no right to form or keep a reference. Written types, reference liveness and the run-time checks on the actual value continue to apply.

| Direction | Ergonomics and tooling | Prior art and limits | Production engines | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Defer every store in a deferred body | Completion can show the field but the user discovers the mistake only on a taken path | Dynamic JavaScript allows late failure. Rust checks known writes earlier. | No extra analysis or shape changes | Misses a provable error even in a skipped branch | Reject. The same call already establishes argument errors. |
| Fix the global to the declaration, or infer a permanent contract from known calls | Predictable completions become wrong after rebinding. Valid callers can fail. | Rust lexical bindings and TypeScript closure narrowing need stronger stability than a mutable Script global provides | A fixed shape assumption needs invalidation or guards at later calls | Incorrect for replacement constructors and closures from different activations | Reject. The current source cannot enumerate future Scripts. |
| Specialize the whole function for each call | Precise in each clone but the editor must reconcile incompatible return types and diagnostics | Rust monomorphizes explicit generic instances. A call through a changing global gives no such type parameter. | More compilation, guards and potentially polymorphic inline caches | Needs separate rules for escaping closures, recursion and unknown callers | Reject. It would make ordinary inference depend on callers. |
| Use agreed evidence only to check the store | Flag the target and name the field. Keep general completion tied to the independent view. | Rust's place analysis explains the write. TypeScript's narrowing illustrates why capture needs a separate proof. | Resolve the path during checking. No new object shape, call guard or inline cache entry. | Preserves later activations, explicit contracts and liveness | **Adopt.** Unresolved paths keep the existing fallback. |

## Which member owns the storage?

```js
value class K { n: uint8; s: string; }
class H<T: type> { readonly k: K = new K(); }
class H<uint8> { k: K = new K(); }
function f() {
  const h = new H.<uint8>();
  h.k.n = 5;
  return String(h.k.n);
}
f();
```

This returns `"5"`. The selected case supplies a writable field. A case that adds a readonly field absent from the primary has the opposite effect. Resolve inherited fields and Symbol keys by identity. Two Symbols described as `"k"` can name different fields.

```js
value class K { n: uint8; s: string; }
value class M { x: uint8; get v(): K { return new K(); } }
class H { readonly k: M = new M(); }
function f() {
  const h = new H();
  h.k.v.n = 5;
  return String(h.k.v.n);
}
f();
```

This returns `"0"`. Each getter call produces a fresh value. Replacing the getter with `v: K = new K();` makes the store a type error. A detached value can still be subject to the independent check for a lost store to a copy.

| Direction | Ergonomics and tooling | Prior art and limits | Production engines | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Treat everything reachable as readonly | Completion would forbid changing the object a field points to | Rust shared borrows constrain access, with exceptions for interior mutability. They are a different capability. | Deep enforcement needs additional checks on object access, including aliases | Would freeze references and detached copies | Reject. A field fixes the reference it stores. |
| Inspect the primary declaration by spelling | The editor and checker can disagree with the selected member | Rust resolves projections using the instantiated type. A textual search loses that information. | Cheap lookup but disconnected from the effective layout | Misses case-only fields and Symbols, and can reject writable cases | Reject. The primary can describe different storage. |
| Use only the projected property's readonly flag | A getter without a setter looks like a readonly field | JavaScript accessors can compute a result. Rust fields denote places. | Reuses type metadata with no shape cost | Treats a getter returning a fresh value as storage of the holder | Reject. Read permission alone cannot identify a field. |
| Use the effective field, its view and a continuous path through inline storage | Completion follows the selected case. A mistaken write points back to the owning member. | Rust field projections are close for inline values. JavaScript getters and Symbol identity need their own rules. | Use existing field keys and substituted property types. No getter execution or new inline cache state. | Stops at copies and references. Preserves independent readonly views and constructor permission. | **Adopt.** The same test works with or without a numeric layout. |

Include inline fields, fixed array elements and tuple positions. A `ReadonlySpan` independently forbids stores through its window. A reference-valued step ends the enclosing field's claim on storage. A declaring constructor can still build the field through `this`.

## When is the constructor read?

```js
value class K { n: uint8; s: string; }
class H { readonly k: K = new K(); }
class R { k = { n: 0 }; }
function f() {
  [new H().k.n] = (H = R, [5]);
  return "ok";
}
f();
```

This returns `"ok"`. The source changes `H` before the pattern evaluates the target. In `new H().k.n = 5` the constructor read precedes any setter invoked by that store. Earlier getters, setters, argument effects, defaults, iteration and suspension can still matter.

| Direction | Ergonomics and tooling | Prior art and limits | Production engines | Correctness | Other and decision |
| --- | --- | --- | --- | --- | --- |
| Treat every target as a pattern | A possible setter hides mistakes in an ordinary target | Rust's place evaluation gives no reason to put the final write first | Cheap conservative analysis, no shape change | Loses established evidence before the setter can run | Reject. It misses constructor argument errors too. |
| Follow textual order alone | Predictable highlighting gives false errors in patterns | Rust assignment and JavaScript assignment have different operand orders. Neither is reducible to source positions. | Cheap but would require speculative guards if used for optimization | Ignores prior source and pattern effects | Reject. It can select the wrong constructor. |
| Account for effects in evaluation order | Diagnostics reflect the constructor actually read. Uncertain calls keep runtime checks. | ECMAScript defines the order. Rust likewise specifies order separately from place mutability. | Reuse the effect analysis. No extra access, shape or inline cache. | Preserves earlier reads and includes intervening user code | **Adopt.** No syntax or runtime sequencing change. |

## References

- The Rust Reference describes [places and mutability](https://doc.rust-lang.org/reference/expressions.html#mutability) and [assignment evaluation](https://doc.rust-lang.org/reference/expressions/operator-expr.html#assignment-expressions).
- TypeScript 5.4 describes [preserved narrowing in closures following last assignments](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html#preserved-narrowing-in-closures-following-last-assignments).
- ECMAScript specifies [EvaluateNew](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatenew) and [assignment operators](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-assignment-operators).
