# Inherited result obligations

A method can accept more arguments than its base and promise more about its result. These are separate choices. A method that states only a result keeps its inherited entry. A method that states only an entry keeps every inherited result. An unconditional result applies on every call the selected implementation admits.

```js
class Base {
  next(y: uint8): uint8 where y > 3 where return > y { return y; }
}
class Child extends Base {
  next(x: uint8): uint8 where x >= 3 { return x; }
}
const child: any = new Child();
child.next(5);  // The body returns 5. The base promised more than 5.
child.next(3);  // As a separate call, the base result must exceed 3.
```

Both calls throw `TypeError` after the body returns. On 2 the entry fails before the body. A base author who wants a promise only on the original domain can write `where if (y > 3) { return > y }`. With that promise the child can return 3 on input 3. A result predicate checks its explicit guard at completion. A mutable receiver getter read by a base entry has no implicit second read at that point.

## Subclass, interface and plugin behavior

| Situation | Observable behavior |
| --- | --- |
| A base promises `return > 4` and a child adds `return > 0` | A dynamic result of 1 fails the inherited check. A result of 5 satisfies both. The child can state a useful additional bound without restating its ancestors. |
| Left promises `return > 2` and Right promises `return < 9` | An implementation returning its argument rejects 1, accepts 5 and rejects 9. A replacing interface can add its own promise and the two earlier promises still apply. |
| A base and child both say `return > this.floor` | On an ordinary return the receiver getter runs once. Two explicit occurrences in a single declaration run twice when the first succeeds. An inherited restatement adds no third read. |
| Two factories close over independent objects with the same getter spelling | The child getter runs first. If it succeeds, the base getter runs in its declaring environment. Two import aliases for the same live binding can denote one promise. Independent mutable bindings remain distinct even if they happen to contain the same value. |
| A base method arrives while the child body is running | The current invocation finishes under the promises it took before formal initialization. The next call of the saved function observes the new promise. The same timing applies across `await`, `yield`, and async-generator completion. |
| A generic base permits `N > 3` and promises `return > N` | A child that adds only a result still refuses specialization at 2. At 5 the result must exceed 5, even if the child calls its parameter `M`. The receiver's class application supplies inherited class parameters. |

The selected implementation contributes its checks first, followed by the actual overridden method's effective checks and independent interface obligations in declaration order. Each declaration keeps source order. A failed check or throwing getter ends checking immediately. A throwing body supplies no result to check. An unrelated overload, a failed partial registration, and a yield from a generator each leave the corresponding result promise untested.

Repetition requires the same expression and the same operands after positional renaming. Receiver identity, property selectors, private names, live lexical bindings, applied parameters and the home used by `super` matter where the predicate reads them. A stronger bound alone cannot remove a weaker predicate with observable effects. An implementation can cache comparisons for a pair of method views without retaining the current receiver. The exact number of written occurrences matters independently in each declaration.

## Comparing the alternatives

| Criterion | Replace on any written clause | Prove the child's result implies its ancestors | Activate a base result only on its entry domain | Retain joint results on the effective entry |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | Adding an entry can erase a useful result bound in a library API. | Can certify a literal strengthening. Independent promises about two getters need both declarations or a richer proof language. | A child can return 3 for 3 after widening the domain, without the base author describing that exception. | A child can widen input, add an independent promise, or do both. Explicit conditional results express narrower applicability. |
| Ergonomics and tooling | A reader of the base signature receives a false promise. | A refusal at declaration is useful when proof is possible. Unsupported equivalents couple source spelling to admissibility. | Documentation must recover each ancestor's entry to explain a result. A getter can change before completion. | Signature help can show effective entries and all result promises. A known failing literal points to its return. A dynamic failure identifies the violated clause. |
| Correctness and safety | Returning 5 for 5 breaks the base contract. | Sound implications preserve fixed mathematical predicates. Mutable cells and throwing getters also have evaluation behavior. | Preserving the original admission decision requires extra state. Rechecking a mutable predicate later can suppress a real guarantee. | All accepted inputs get the effective result. A reference formal still reads its location. A normal async result uses the obligations of its original call. |
| ECMAScript compatibility and adoption | Saved functions preserve identity but promise different behavior through the same type. | Proof by running code would execute getters at registration. A closed pure proof can avoid that. | Sampling each possible entry can run ancestor getters before the body even when the child has already admitted the call. | Untyped methods with no contracts acquire no result checks. A previously accepted typed result can now throw or reject. Correct the body or express a genuinely conditional promise on the declaring member. |
| Coherence and composition | Adding only a result can also erase an entry. Interface replacement and a late partial can differ. | Separate compilation requires a portable proof system for captures, specialization, effects and multiple interfaces. | The outcome depends on which ancestor entries ran. Several independently sufficient entries can admit one call. | Entries admit alternatives, results accumulate. Concrete, abstract and interface declarations use the same distinction. Placement, selected overload and actual generic application determine the contributing members. |
| Prior art and its limits | Replacing a method body is familiar in ECMAScript. The old body alone cannot carry a guarantee for the replacement. | Rust checks trait implementation coherence and required items statically. Its rules do not prove arbitrary JavaScript result expressions or model late partial registration. | Ada's class-wide preconditions give a precedent for alternative entries. Its class-wide postconditions give a different rule for results. | Ada's inherited class-wide postconditions support accumulating obligations. ECMAScript defines fulfillment, generator return, live imports and getter effects. The proposal must choose observation order and publication timing. |
| Production performance and resources | One declaration is cheap to check at the cost of missing guarantees. | Work moves toward checking and registration. A richer proof still needs an effects model and a rule for undecidable cases. | Capturing every base entry scales with the number of alternatives and can allocate state across suspension. | Each distinct reached result checks once, with short-circuiting. A hierarchy can contribute many independent predicates. Store origins by method or application, reuse comparisons, retain only an active call's views until completion. No wrapper or receiver shape change is required. |
| Specification, evolution and other consequences | Small edits to a child weaken a published ancestor without a diagnostic. | General proof remains viable for optional diagnostics or eliminating a provably redundant pure check. Engines need identical semantics for observable predicates. | A material alternative for a language that treats every guarantee as conditional on historic entry. Programmers would need a way to express the other domain and to understand when its inputs are sampled. | The decision is portable across registration orders and predictably rejects newly exposed bad bodies. Evidence that a real API needs implicit historic-domain guarantees with stable, effect-free sampling would reopen the choice. |

Ada distinguishes alternative class-wide preconditions from cumulative class-wide postconditions. Rust's coherence rules illustrate a design based on statically identified implementations. ECMAScript supplies the suspension and completion boundaries used here. None of these precedents determines the order of arbitrary JavaScript getters in a partially extensible class. [Ada Reference Manual section 6.1.1](https://www.adaic.org/resources/add_content/standards/12rm/html/RM-6-1-1.html) | [Rust Reference, implementations](https://doc.rust-lang.org/reference/items/implementations.html) | [ECMAScript control abstraction objects](https://tc39.es/ecma262/multipage/control-abstraction-objects.html)

## Binding names in inherited predicates

A fixed object-property binding now uses its observation at entry. A child that takes the whole object can return 9 for an input whose `v` supplies 4 and must refuse it when `v` supplies 10. If the selected method already binds that property under another name, the promise follows that initialized local. A mandatory structural type check can perform its own read of the object. Defaults within a base pattern, computed keys and iterator-based projections have additional observable operations. [Inherited object-pattern bindings](inherited-pattern-bindings.md)
