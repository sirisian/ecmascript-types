# When can strict equality succeed?

A condition such as `if (saved === new SavedTicket())` can deserve an impossible-test error. Swap the operands and the answer can change.

```js
let saved: object = {};
class Ticket {
  constructor() { saved = this; }
}
const SavedTicket = Ticket;

// Check each condition separately.
if (new SavedTicket() === saved) {} // succeeds
if (saved === new SavedTicket()) {} // impossible in checked code
```

The immutable alias keeps the constructor known across both examples. In the first condition the constructor publishes its result before the read. In the second the read has already captured an object. Changing the binding cannot change that captured value. The same order matters in a `switch` and in the entries of a `WeakMap` seed.

## What the checker must establish

1. **Which equality runs?** A value class compares by fields. Two evaluations of `new Point()` may be equal. Forming the same Composite twice may recover the same interned identity. Neither supplies the object-identity proof.
2. **Which constructor was read?** Use the [constructor origin at that read](class-origin-order.md). An annotation over a constructor, its spelling, or its declared result alone cannot establish that it returns its receiver. A constructor can return a shared object. A derived constructor can receive one from a superclass, whose link can itself change.
3. **When could the other operand obtain that object?** A later allocation excludes every earlier value. An earlier allocation excludes a later value only when the allocated identity stayed private until the first expression completed. Two independent allocation proofs need no assumption about the first constructor's effects.

Ordinary array, regular expression, object, function, arrow and class literals allocate. Exclude decorators that can replace the result. Also exclude publication through element decorators or static initialization when relying on privacy. For ordinary `new`, require an established undecorated reference class with no heritage or placement. The primary and each possible case must retain the instance. An implicit constructor qualifies. In an explicit constructor, permit bare returns, `this`, primitive literals and `void` results. Only returns belonging to this constructor count. To rely on privacy for construction, also require the existing transparent-construction proof.

Apply this judgment to checked `===` and `!==` conditions, with the success and failure edges exchanged for `!==`. Require either two proofs or a participating type other than `any` for the other operand. A plain comparison used to produce a result remains a comparison. Losing the proof leaves ordinary evaluation intact. No proof reads a reference, calls user code or elides an effect.

In a switch, capture the subject first. All clauses share a lexical environment. Search the labels in order, including the labels past `default`, before entering the selected body. Only ordinary strict-equality comparisons use the proof. Sealed-class dispatch, enum coverage and range membership have their own rules. A possible range membership call can expose the subject before a later label.

### Which allocation proof?

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Treat every `new` or every nominal result as unique | Easy completion hint, but rejects working equality tests. | Rust pointer equality concerns addresses. JavaScript constructors can return a shared object. | Cheap syntax or type test. | Misses value comparison, substitution and publication. | Reject. Reversing the operands can change the answer. |
| Guard unavailable types and leave all construction unknown | Stable completion but misses a definite mistake even for a saved ordinary constructor. | Rust separates value equality from pointer equality. Neither answers an unresolved JavaScript call. | Minimal checking. No runtime work. | Safe fallback with no extra reads. | Reject as the general rule. Keep as fallback where proof fails. |
| Only recognize a fresh right operand | Predictable, but reversing two effect-free expressions loses a useful diagnostic. | Rust and JavaScript evaluate these operands left to right. Order alone gives only half the proof. | No escape analysis or runtime state. | Sound for earlier captured values. Discards transparent construction evidence. | Reject as incomplete for private left results and switch subjects. |
| Analyze arbitrary constructor escapes | More warnings, but unrelated changes in called code can affect diagnostics and completion. | Rust borrow analysis has stronger alias restrictions than JavaScript. | Interprocedural summaries need dependencies across calls, modules and invalidation. | Sound only with a specified bound, including references, eval and decorators. | Reject as a required language judgment. Implementations can optimize independently. |
| Separate allocation and privacy with bounded evidence | Useful diagnostics for each provable order. Wrong guesses remain ordinary code where the facts are open. | Rust distinguishes pointer identity from `PartialEq`. ECMAScript supplies constructor return and operand order rules. | Reuse origin and effect facts. No allocation tags, shape changes or inline-cache guards. | Covers replacement, publication and value equality without observing a location. | **Adopt.** The proof has the same meaning at every use. |

## Which WeakMap entries survive?

```js
const shared = {};
class R { constructor() { return shared; } }
const m = new WeakMap.<object, uint8>([[new R(), "temporary"], [new R(), 7]]);
m.get(shared); // 7
```

A seed is evaluated in order. At acquisition the first entry above is gone. For an established intrinsic seed, check a value when its key is private or every later key is independently fresh. The last entry always survives. A possible duplicate prevents this proof, yet key admission and reference validity still apply. With an ordinary empty `class R {}` the first value survives and the same seed is rejected.

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Check every value at insertion | Earlier errors, including false ones on transient values. | Rust `HashMap::insert` has an already typed destination. This proposal can adopt after construction. | Extra checks and possible conversions per write. | Moves conversions across evaluation and can observe stale locations early. | Reject. Changes adoption semantics. |
| Check just the final pair | Predictable but misses independent invalid keys earlier in the seed. | Rust and ECMAScript maps replace an entry for a matching key only. | Constant extra checking. | Safe lower bound that loses proved survivors. | Reject as the general rule. |
| Reuse ordered identity evidence | Report earlier invalid survivors. No guess about a shared key. | Rust's map replacement is similar, but its key equality can be user-defined. WeakMap uses identity. | One backwards scan for the suffix of new keys. No runtime key tagging or IC changes. | Preserves every evaluation, key check and liveness check. | **Adopt.** Covers explicit construction and contextual adoption alike. |

## Which class or declaration does an expression denote?

Inside a selected case, a saved alias of the inner class name carries the [case application](class-case-self.md). An explicit application supplies a new argument list to the primary. A nearer declaration wins. A mutable outer Script binding can change before a deferred method or function runs. A precondition on the original method is an early obligation only when that receiver is established. A saved constructor can establish it. For an erased call, run the actual target's contract at entry.

A higher-kinded position binds a declaration. Match named arguments to the captured family's parameters first. Declaring a generic alias and passing it as a declaration do not apply its body. An inferred `const` and an explicit annotation must agree on the argument's evaluated declaration identity, including across a rebind of the family name. Separate activations can capture different inputs. Only a proved inert application preserves mutable evidence. In particular, static initialization still runs on a cache miss.

A property read precedes the call's argument list. An established original `Proxy.revocable` data read preserves a following constructor read. A getter installed in its place can change that constructor. Apply the same distinction to empty typed weak collections, a registry with a simple arrow callback, and an intrinsic buffer constructed with primitive arguments. A seed iterator, option getter or coercion can intervene. Do not execute one to recover evidence.

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Use the spelling or the first declaration | Plausible but stale completion after shadowing, replacement or a second Script. | Rust `Self` has a lexical meaning. A mutable JavaScript class variable need not retain its first value. | Cheap lookup, incorrect assumptions across unrelated shapes. | Can reject valid calls and validate the wrong reference contract. | Reject. A label or name cannot identify an activation. |
| Forget the source at every alias, application or property read | Misses useful completion and moves a known mismatch to a late error. | Rust keeps declaration identity through aliases, but lacks these reified applications. | Less checking, more polymorphic runtime admission. | Avoids a guess but loses immutable captures and independent evidence. | Reject for established reads. Keep for genuinely unresolved effects. |
| Specialize or inspect the candidate value to recover a type | Completion depends on what has already run. An initializer could select its own target. | Rust type checking does not invoke an arbitrary runtime getter. | Speculative calls and allocations would disturb caches and observable order. | Can run effects twice, consume a reference or confuse two activations. | Reject. A type obligation must be independent of the candidate. |
| Follow lexical and captured identities in evaluation order | Stable names retain signatures, argument labels and case members. An unresolved call defers safely. | Rust `Self` is the closest analogy for the inner binding. JavaScript additionally needs the evaluated family. | Reuse binding metadata, immutable declaration descriptors and existing constructor analysis. No public shape changes. | A proven data read preserves facts through the read alone. Reference checks still run at invocation. | **Adopt.** Keeps reflection and inferred admission aligned. |

## When does a replacement satisfy its primary?

```js
class A {}
class B<T: type> { m(x: T): T { return x; } }
class B<uint8> extends A {}
A = class { m(x: uint8): uint8 { return x; } };
const b = new B.<uint8>();
b.m(9); // 9
```

Check independently established failures at the declaration. If the selected case's base is still open, test the dependent obligations of the evaluated body before publishing the specialization. Compare effective declared members with field precedence, separate read and write capabilities, callable contracts and invariant reference targets. The quoted property name `"#x"` is public. A private identifier `#x` is excluded. Two Symbols with the same description are still distinct keys. Use each ancestor's own bindings. Do not invoke a getter, setter, constructor or parameter default to compare contracts. A failure raises `TypeError`. Static effects that already ran remain observable. A failed application leaves no completed entry, so a retry can see a different base. A completed application retains its identity.

A typed class with a proved constructor-free chain admits zero arguments. Such a primary promises `new B.<T>()`. Conversely a primary accepting `x?: T` promises both omission and a supplied argument. A zero-argument constructor alone cannot fulfill the latter promise. A written untyped constructor retains ordinary JavaScript argument handling. A default derived constructor passes argument items to the actual parent at invocation, even if the link changed after class definition.

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Treat unknown heritage as empty | Immediate diagnostics can reject working inheritance. | Rust knows the implementations it checks and has no mutable superclass link. | Cheap, but the empty shape is wrong. | Loses inherited fields, overloads and forwarding constructors. | Reject. Missing evidence cannot prove absence. |
| Freeze the current global superclass | Early completion can promise a method absent at selection. | Rust's statically chosen implementation is a poor analogy for a later JavaScript read. | Would require invalidation across scripts or guards on every read. | Can accept the wrong setter or parameter mode. | Reject. Changes the time at which heritage is evaluated. |
| Trust the case or wait for the first member call | Late failures can appear far from the application. | Rust checks implementation obligations before use. JavaScript must also account for evaluation order. | Repeated per-call checks and more IC states. | Publishes an invalid constructor and can expose unusable reference contracts. | Reject. Unused obligations still matter. |
| Check closed facts now and remaining facts before publication | Completion can rely on the primary. A bad application fails at its first selection. | Rust checks declared contracts under substitution. Only this model needs an evaluated superclass and a cache boundary. | Compare declared shapes once per successful specialization. No per-instance metadata. | Preserves omission, overloads, writes and reference modes without invoking bodies. | **Adopt.** Reuse the same compatibility relation at both phases. |

### Which argument lists does an implicit typed constructor preserve?

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Leave implicit signatures out of replacement checks | Completion can offer a zero-argument call that fails in the selected constructor. | Rust constructors are functions or explicit initializers. JavaScript supplies a default constructor. | No comparison, but a bad shape can enter the cache. | An added required parameter breaks the primary's admitted call. | Reject. The original promise includes omission. |
| Compare only the minimum count | Omission works but an optional argument can silently disappear. | Rust checks function arity and lacks this optional-argument model. | One integer comparison. | Loses the upper bound, rest extent and reference permissions. | Reject. Each admitted call matters. |
| Compare all accepted lists, using the zero-argument contract when established | Completion reflects both supplied and omitted positions. Explicit untyped constructors keep ordinary behavior. | Rust checks signatures as a whole. The zero-argument promise here follows the typed-class rule. | Reuse parameter-sequence compatibility and the existing constructor-free ancestry proof. No runtime arity tags. | Conserves counts and reference permissions without invoking defaults. | **Adopt.** A typed implicit base and an implicit forwarding constructor have different evidence. |

### Where should forwarded arguments bind?

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Bind or decay at each implicit constructor | Rejects inherited labels or loses a write through `ref`. | Rust distinguishes passing a borrow from copying a value. An implicit JavaScript constructor has no written parameters. | Repeated argument distribution and needless reads. | A getter may run early and a stale location may be observed at the wrong boundary. | Reject. The wrapper contributes no parameter list. |
| Bind once to the definition-time ancestor | Plausible completion, wrong mapping after a superclass relink. | Rust has no mutable constructor link. ECMAScript looks it up at invocation. | Cached slot mapping needs guards on every intervening link. | Can bind against the wrong reference permission. | Reject. Earlier evidence cannot replace runtime selection. |
| Forward evaluated items to the actual parameter list | The reached constructor sees the written labels, spreads and references. A wrong mode fails at the real boundary. | Rust borrows motivate preserving locations. This proposal also checks liveness after argument effects. | Pass a list through default constructors. Bind once, no extra instance shape. | A later argument can invalidate a location. A failed read unwinds the call before entry. | **Adopt.** Ordinary value-consuming built-ins retain decay. |

## Diagnostic controls

An explicit conversion without a source uses `rt-explicit-conversion`. An overload group rejecting a converted argument uses `rt-call-argument`. An expression body violating its declared result uses `rt-return-contract`, including a Boolean switch expression. The assertions check the responsible rule and phase. The wrong argument and wrong result remain errors.

## Prior art

- [Rust pointer equality](https://doc.rust-lang.org/std/ptr/fn.eq.html), [value comparison](https://doc.rust-lang.org/std/cmp/trait.PartialEq.html) and [operand order](https://doc.rust-lang.org/reference/expressions.html#evaluation-order-of-operands)
- [Rust map insertion](https://doc.rust-lang.org/std/collections/struct.HashMap.html#method.insert), [type paths and Self](https://doc.rust-lang.org/reference/paths.html), [borrowing](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html) and [the limits of the inheritance analogy](https://doc.rust-lang.org/book/ch18-01-what-is-oo.html)
- [ECMAScript ordinary construction](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ecmascript-function-objects-construct-argumentslist-newtarget) and [class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation)
