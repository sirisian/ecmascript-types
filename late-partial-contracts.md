# Late partials and inherited contracts

A plugin can supply a base method after a library has exported its derived class or a caller has saved a method. The first question is which overloads can safely coexist. The second is how a compatible arm becomes callable through the original function object. This review resolves the first question for ordinary methods and records the cases the current engine can enforce. The original function now gains compatible inherited arms on successful publication. [First inherited overloads on saved methods](saved-partial-methods.md)

## A call whose promise must survive

```js
class Animal {}
class Dog extends Animal {}
class Base {}
class Derived extends Base {
  n(x: Animal): number { return 7; }
}
const d = new Derived();
const view: (this: any, x: Animal) => number = d.n;
partial class Base {
  n(x: Dog): string { return "dog"; }
}
```

If a call on a dog selects the new body, the old callable can return a string. This occurs in the experimental live dispatcher in the earlier review. On the pulled engine the saved function keeps returning 7 because it misses the late arm. A change that simply makes more overloads visible would expose the broken promise. Reject the declaration that brings the incompatible arms together. A base overload accepting a string, or one returning a number for a dog, passes the same check.

Use the established overload ranking in both directions. A derived dog arm can also displace a base animal arm. Equal parameter types identify an override, whose effective result may narrow and whose accepted argument lists must include the inherited ones. An omitted argument can make `n(x?: string)` and `n(x?: boolean)` ambiguous even though their one-argument forms are distinguishable. Apply these judgments separately to a prototype and a constructor. A nearer field or replacing untyped method can end lookup for that key.

## What each declaration knows

The heritage expression captures a constructor when the class is defined. A partial reads its target later. Saving `const Family = Base`, reassigning `Base = Other`, then extending `Family` and extending `Base` can affect different subclasses. A read-only import can refer to a live binding, so the producer's declaration evidence matters. A selector such as `<9>` for `N: uint8` matches the previously admitted value in application 9 and leaves application 8 alone.

When declarations in a guaranteed sequence establish the target, matching application, overloads and conflicting call, report the early type error at the declaration that creates the conflict. A target returned by a function can require a catchable check when registration runs. Use the evaluated class families and the actual tuple in that activation. A skipped registration has no effect. On failure the newly declared methods are absent and a later compatible registration can succeed. The checked signature of a call in earlier source does not gain names or argument types from a future registration.

## Choosing the language rule

| Criterion | Accept the earlier group's fixed membership | Reject every apparent source overlap | Check established declarations and validate the actual registration |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A saved method remains callable, but a plugin cannot add its first base arm to that function. | Rejects plugins with disjoint families or applications under common names. | Supports compatible extensions and protects callbacks already handed to another library. |
| Ergonomics and tooling | Identical declarations can give different callable surfaces depending on capture time. | Predictable source diagnostics can reject a branch that never registers or an unrelated constructor. | Show the conflicting arm, winning parameter list and promised result. Distinguish a source error from an error a plugin loader can catch. |
| Correctness and soundness | Freezing the old group conceals the conflict until a live dispatcher is used. | Can diagnose real source overlaps, but syntactic spelling misses aliases, omitted arguments and the other direction of covariance. | Rank both arms on a shared argument list, preserve exact override obligations and validate before publication. |
| ECMAScript compatibility and adoption | Preserves the ordinary function identity while splitting ordinary base lookup and overload availability. | A checker changing the behavior of unexecuted paths and unrelated classes imposes a migration cost. | Reuse the captured superclass, lexical binding rules, lookup masks and TypeError boundary. Preserve descriptors, source and identity when later implementing live compatible dispatch. |
| Coherence and composition | Load order can change which promises one class publishes. | An alias, re-export or repeated function activation can alter the verdict without changing the two constructors. | Compare instance and static keys separately. Compose through intermediate classes, captured tuples, producer contexts and distinct activations. |
| Prior art and its limits | Julia explicitly specifies when new definitions become visible to running code. JavaScript method reads have no equivalent world-age boundary. | Rust rejects overlapping trait implementations within its coherence rules. A JavaScript partial can conditionally extend a mutable runtime value. | Use Rust's requirement to resolve conflicting promises at their introduction and ECMAScript's actual superclass selection and evaluation order. Neither defines this proposed overload rule. |
| Production performance and resources | Cheap membership snapshots trade away late applicability. | A global comparison of every declaration pair spends time on unrelated families and names. | Index potential conflicts by family, side and key. Keep proof and dispatch off ordinary calls where possible. Compare bounded candidate sets at registration and avoid strong retention of all descendants. |
| Specification and evolution | Requires a permanent order-dependent split for saved and fresh views. | Stronger future identity analysis could change whether a program is even accepted. | Specify behavior at the declaration that joins incompatible arms. Refine static evidence while preserving an equivalent registration-time check for an unknown target. |

Checking only at invocation would defer the error until a consumer calls the plugin's method. It could also return the wrong value through an earlier typed callback. Attaching a contract to each callable admission could protect its consumer, but two callers could then observe different winners or different failures when invoking the same function. The long-term rule gives one effective overload set to the method and makes the party introducing a conflict responsible.

ECMAScript class definition evaluates the heritage expression and records the selected superclass. Rust coherence concerns trait implementations, while Julia documents versioned visibility of newly defined methods. [ECMAScript class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation) | [Rust trait implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) | [Julia method redefinition](https://docs.julialang.org/en/v1/manual/methods/#Redefining-Methods)

## Implementation and remaining evidence

The engine checks ordinary nongeneric derived declarations visible to the registration's lexical source, including a known imported superclass and concrete generic base applications. It records conditional conflicts where class identity or execution depends on the registration. An established re-exported family can reject before any module body. A consumer calling an exported registration function can catch a failure after entering the producer, bridge and consumer. At 1, 4 and 16 failed registrations, the target function ran 1, 4 and 16 times and none installed the first member. These are observable effects. A whole-Script timing experiment and the limitations of its measurements accompany the review.

At this review's baseline, two controls still passed that a complete contract-enforcement design must catch. One registration runs in a helper before its future subclass is constructed. In another, a subclass is declared in a separate module and the partial's source has no lexical access to it. A case-dependent intermediate, an unknown computed key, a value-dependent guard or a generic derived class can likewise exceed the current proof. The design calls for registration and class formation to consult complementary evidence. A weak index by actual family, method side and key is a candidate to measure against lazy validation. Reopen that choice if it retains dead families or adds work proportional to unrelated classes at ordinary calls.

The follow-up implements both declaration orders across actual families and independent modules and measures the cost of retaining signature obligations. [Class families and partial registration](partial-family-contracts.md)

The engine still exposes a compatible first base arm through `super` while a previously saved derived function can reject that same argument. Accepting the registration alone does not implement live dispatch. The next experiment must make the compatible arm visible across both module orders, without changing the receiver, equality, source text, function kind or existing property descriptors.
