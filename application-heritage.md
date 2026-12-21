# Which superclass does a generic construction use?

A mismatch between two applications can be known even when the family has no single known superclass. The question at a receiving boundary is what this construction can return.

```js
class V {}
class W<T: type> extends V {}
const v: W.<string> = new W.<number>();
eval("1");
```

Report `RT_ASSIGNABILITY` on `new W.<number>()` before entering the body. Both applications use the original `V`, and neither constructor replaces the allocated instance. A later eval cannot change that result. Replacing its string with `"V = class {}"` leaves the same error. Checking needs no information about the string.

## The same binding can lead to two different results

```js
class V {}
class R { constructor() { return new Good(); } }
class W<T: type> extends V {}
const Good = W.<string>;
const Original = V;
V = R;
const Saved = W.<number>;
V = Original;
const v: W.<string> = new W.<number>();
String(v instanceof Good);
```

This evaluates to `"true"`. The first application of `W.<number>` captured `R`. Repeating the application reuses that constructor. The inherited constructor returns a genuine `W.<string>`. Using `new Saved()` gives the same result.

Moving just the `Saved` line before `V = R` changes which parent is captured. The resulting object is a `W.<number>` and cannot be received as a `W.<string>`. Here is a version that makes the difference observable without a failing annotation.

```js
class V {}
class R { constructor() { return new Good(); } }
class W<T: type> extends V {}
const Good = W.<string>;
const Original = V;
const Saved = W.<number>;
V = R;
V = Original;
const v: any = new W.<number>();
String(v instanceof Good);
```

This evaluates to `"false"`. In both programs `V` has its original value at the `new` expression. Reading that binding there cannot distinguish the two histories.

## Rebinding and changing a superclass have different effects

```js
class V {}
class R { constructor() { return new Good(); } }
class W<T: type> extends V {}
const Good = W.<string>;
const N = W.<number>;
Object.setPrototypeOf(N, R);
const v: W.<string> = new N();
String(v instanceof Good);
```

This evaluates to `"true"`. The operation changes the constructor that the derived constructor uses for `super`. Changing the binding `V` at the same point would leave that link intact. Moving the operation after the initialization of `v` would be too late.

An immutable `const Base = V` in the heritage expression prevents rebinding through that name. It leaves the constructor link mutable. Earlier eval code or a helper reached while evaluating an argument can still perform the same operation. Where such a change is possible, check the actual result at runtime. A later eval supplies no such possibility.

## Evidence at a receiving boundary

1. Account for application in the receiving annotation before its initializer. Resolve each family operand at its own read. In particular, a saved constructor keeps its application when a binding is reassigned.
2. Match arguments to parameters, including labels. A completed application of the same family and admitted tuple reuses its selection and captured parent. A new one evaluates its selected heritage and initialization in the prescribed order. A different spelling alone cannot prove a miss. Two numeric inputs can round to the same `float32` value.
3. Follow the actual construction. Capture the operand before evaluating arguments. Account for changes to each active superclass up to that constructor's lookup, including reentry and parameter initialization. A base constructor can return another object even if the derived constructor simply calls `super()`.
4. If all successful possibilities preserve the allocated instance, compare its known family and arguments with the receiver. The possible parents need only agree about result preservation for this comparison. They need not have the same members. If a replacement remains possible, apply the existing rules to the actual result and retain any independent diagnostics.

A throwing path supplies no result. Checking must preserve the order of effects on paths that continue. It must never run a constructor, getter or eval to settle the question. A local proof supplies no general superclass for the family, member layout, permission to form a reference or extension of its lifetime. Keep the [ordinary rules for incomplete ancestry](eval-name-stability.md) for comparisons that need the missing parent.

## Choosing the evidence

[Rust generic types](https://doc.rust-lang.org/book/ch10-01-syntax.html) and [nominal structs](https://doc.rust-lang.org/reference/types/struct.html) give a useful model for comparing established applications. Monomorphization does not model executable JavaScript heritage. ECMAScript's [super constructor lookup](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-getsuperconstructor) and [constructor return rules](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ecmascript-function-objects-construct-argumentslist-newtarget) explain why identifying an application alone is insufficient.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Defer every result when the family has no invariant parent | Definite errors surface only when the line runs. Completion loses a known application. | JavaScript checks actual results. Rust retains known argument mismatches. | Little bookkeeping and no new shapes, but fewer opportunities for static checks. | Safe as a fallback for uncertainty. Loses the required early error in the first example. | Reject as the general rule. |
| Always use the nominal application | Suggests members of an object that may never reach the caller. | Rust struct construction preserves the declared type. A JavaScript constructor can replace the result. | Cheap comparison. A predicted instance shape could direct an inline cache at the wrong storage. | Allows false errors and unjustified reference paths. | Reject even for an empty derived body. |
| Fix the parent at declaration | Stable suggestions become stale at the first application. | Ordinary JavaScript classes evaluate heritage at definition. A generic body is deferred. | One parent per family is cheap but can give the wrong layout. | Misses the replacement in the second example and cannot justify storage identity. | Reject. |
| Read the parent binding at every construction | Users see a different prediction for a saved constructor and its identical application. | Resembles a JavaScript factory that builds a fresh class on each call. Completed applications are reused. | Repeated lookup defeats reuse and still requires prototype guards. | Forgets the capture and can conflate two different result objects. | Reject. |
| **Follow possible applications and active constructors at this use** | Point to the failing initializer. Keep completion limited to established facts when a replacement remains possible. | Compare known arguments as in Rust. Follow JavaScript construction for the result. | Reuse argument matching and ordered effect analysis. No extra instance slots, shape transitions or inline cache keys. | Requires agreement on the relevant result fact. Confers no ownership, addressability or lifetime. | **Adopt.** Retain runtime admission when the proof is incomplete. |

## Establishing reuse without running the program

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Compare argument text or source order | Reordering labels can change a diagnostic. | Rust generic identity depends on resolved arguments. Its positional syntax does not settle labels here. | Cheap keys, but distinct entries can describe one runtime constructor. | An apparent miss can repeat a static write or predict a different object and storage. | Reject. |
| Run normalization, selection and initialization speculatively | Completion could run user code or throw. | Rust compile-time evaluation is restricted. JavaScript type formation can call user code. | Requires isolation of side effects, allocations and cache entries. | Can create a live object or populate a cache ahead of execution. | Reject. |
| Treat every repeat as unknown | A simple alias loses a diagnostic that direct use retains. | More conservative than Rust for established identities and than JavaScript for a captured value. | No key table, but forces repeated joins. | Safe for unknown calls and prior Scripts, unnecessarily discards proved hits. | Reject as a blanket policy. |
| **Use proven equality, proven separation and otherwise join** | Reordering labels preserves results. Ambiguous rounded values retain runtime checks. | Rust's distinction between syntax and identity applies. JavaScript determines observable evaluation order. | A bounded table per fresh family suffices for the simple cases. Discard it on unknown effects. No runtime object changes. | A hit retains the parent. A possible hit cannot justify a conflicting result, write or reference. | **Adopt.** Match the proof to the fact needed at the use. |
