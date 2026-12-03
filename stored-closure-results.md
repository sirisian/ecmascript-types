# Recursive results of stored closures

A checked function can move from a declaration into an immutable arrow or function expression and keep its return contract. This matters when two library helpers call one another and a consumer relies on their result without repeating the whole signature.

```js
// Each producer can occupy a separate module that imports its peer.
export const first = (b: boolean) => b ? new Dog() : second(true);
export const second = (b: boolean) => first(b);

// This consumer is never called.
function dormant() { const text: string = second(true); }
```

The engine at `fbd7eaf6` accepted this assignment in one module and in either split entry order. Cutting the recursive edge exposed the error. Writing both storage views as `(b: boolean) => Dog` also exposed it. In the revised engine the original assignment fails before any module body starts. Replacing the destination with `Dog` succeeds and returns the constructed object.

## What establishes the result

When an immutable binding directly stores a literal with a written parameter or result, establish its callable contract in the lexical environment that creates it. The binding and a transparent immutable copy can denote the same function while its inferred result is still open. An internal function-expression name denotes that same function in its body. A closure that escapes a generic factory takes the enclosing bindings for that application and retains its own generic parameters. An arrow captures its receiver. An ordinary function obtains its receiver at invocation. Written and adopted results continue to supply the contract at their respective positions.

Use the existing contribution equations for ordinary results, promise fulfillment, generator yield and completion. A previously unanswered recursive call contributes the initial `never`. A completed unknown branch can withdraw the result. Ordinary users of the function consume its written or published result. If a result stays unknown, the parameter contracts still apply. For a closed cycle of parameter-preserving calls through array or object constructors, the semantic diagnosis requests a written result. An implementation running out of its allowance for a different equation reports the resource limit.

A successful inference describes a binding that will hold a callable if its initialization succeeds. The check itself performs no binding read or function call. A failed link restores the previous source export tables, inferred storage and runtime return contracts. This lets an independent consumer or a retry see the same state it observed before the attempt. [Inference fixpoint](https://sirisian.github.io/proposal-runtime-types/#sec-inference-fixpoint) � [Callable value publication](https://sirisian.github.io/proposal-runtime-types/#sec-callable-value-publication) � [Module checking order](https://sirisian.github.io/proposal-runtime-types/#sec-module-type-checking-order)

## Alternatives under the design criteria

| Criterion | Infer in the creating environment | Require a written recursive result or defer to a runtime call | Share one answer per literal or eagerly evaluate producers |
| --- | --- | --- | --- |
| Usefulness and expressiveness | An exported helper exposes Dog, a finite union, or a symbolic generic result. An uncalled consumer can be checked. | A written result expresses the contract. Deferring the check misses the invalid dormant consumer. | A source-wide answer works for a single top-level instance. One factory must be able to produce both Dog and Cat closures. |
| Ergonomics and tooling | The call diagnostic can name the binding and the origin of its inferred result. Moving one helper to another file preserves the result. | Public annotations can document intent. Requiring them for every such cycle makes a refactoring add a new declaration obligation. | A cache by syntax gives tools inconsistent hover types across applications. Running user code to answer an editor query can trigger observable effects. |
| Correctness and safety | Resolve binding, lexical receiver and generic declaration identities. Retain the runtime return check and each local class activation. | A correct written result is a sound boundary. An unexecuted erroneous assignment would escape a dynamic-only policy. | Conflating factory activations can reject a valid Dog call or admit a Cat at a Dog boundary. A producer or getter may have effects or diverge. |
| ECMAScript compatibility and adoption | A plain unchecked arrow keeps its ordinary storage behavior. Earlier genuine reads still throw ReferenceError. | Requiring an annotation changes eligibility for existing checked code. A runtime-only check preserves initialization order but changes the promised failure phase. | Early evaluation changes initialization order, captured values and module side effects. A per-source cache can conflate distinct ordinary closures. |
| Coherence and composition | Declarations, checked stored values, immutable aliases and resolved exports use the same equations. Erasure, contextual adoption and mutable replacement retain their respective semantics. | A storage annotation already composes with these features. Making it mandatory for checked arrows creates a difference between equivalent function forms. | A source location omits lexical applications and the contract adopted at its position. A module cycle alone does not establish a recursive call. |
| Prior art and limits | ECMAScript supplies the lexical environment when creating an arrow and enforces initialization on a binding read. Rust closure captures and compiler queries illustrate which inputs a compiler records. | Explicit callable signatures are familiar. This proposal separately specifies inference at checked boundaries and before execution. | Source-based caching becomes viable when the implementation also establishes equivalent environments. Rust closure code generation supplies no ECMAScript initialization rule. |
| Production performance and resources | Share work for an established binding and its immutable copies. Retain the creating environment, observed dependencies and the affected publications until the link completes. | Annotations can reduce inference. Checking only at execution moves cost into user calls and loses static diagnostics. | Single-source caching is cheap on simple examples but can produce a wrong result. Evaluating every producer makes compilation cost depend on arbitrary user behavior. |
| Specification, evolution and timing | Specify the resulting contract, its prerequisites, failure timing and atomic publication. Implementations can use source passes or more granular queries. | A mandatory annotation would be a new language rule with a migration cost. Existing users can already choose explicit contracts. | A source cache or eager planner must reproduce the same judgments, including failed links and different activations. Premature execution violates an observable guarantee. |

The distinguishing tradeoff is the contract a consumer can rely on when a checked helper escapes or moves between files. Computing it requires additional compiler work. The user-visible rules need no cutoff based on file size or number of passes. [ECMAScript arrow instantiation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-instantiatearrowfunctionexpression) � [ECMAScript declarative binding reads](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-declarative-environment-records-getbindingvalue-n-s) � [Rust closure captures](https://doc.rust-lang.org/reference/types/closure.html) � [rustc queries](https://rustc-dev-guide.rust-lang.org/query.html)

## Falsification and costs

| Vary one fact | Observation on the revised engine |
| --- | --- |
| Change one branch to construct Cat | Both signatures publish `Cat \| Dog`. Valid calls return objects of the respective classes in all three layouts. The incompatible string assignment fails. |
| Supply an untyped global on one branch | Both signatures keep their Boolean argument. Their working joins become unknown and their inferred runtime return boundaries disappear. A string supplied at execution passes. |
| Return the same stored literal from two generic factory applications | The actual Dog and Cat closures have distinct instantiated runtime return types. Returning an independently generic callable also preserves its own binder. |
| Construct a local class on two calls to a factory | The returned objects belong to the corresponding classes. Passing the second object through `any` to the first activation's typed parameter throws at execution. |
| Forward through a later checked literal or through two immutable copies | The original result can be established before an actual call. Where an initializer itself first reads an uninitialized binding, the program still throws ReferenceError if checking succeeds. |
| Change a copied argument in a growing equation | The small-budget run reports `rt-inference-limit`. A proved growth cycle reports `rt-return-inference`. A finite projection and an unknown absorption control retain their own outcomes. |
| Put the invalid assignment inside the cyclic component and retry | All three attempts reject before body entry. The two export tables and two alias tables, both stored callable contracts and both runtime return slots retain their previous identities or absence. |

The comparison contains 189 source graphs and 191 entry evaluations on each engine. Eighty-five graphs change observation. All 41 triples covering the implemented cases agree on status, error class and diagnostic rule in one module and both split entry orders. Independent inspections of 18 families also agree on the declared, working, published, stored and runtime slots. Eleven existing assignment fixtures now identify the inferred return as the source of an already diagnosed mismatch. They retain their original error class and failure phase.

The counter measures entries into the import-aware checker. Each entry order uses fresh module records. It excludes parsing, body evaluation and the individual contribution operations inside a check.

| Modules in the ring | Pulled, either entry | Revised, entry at zero | Revised, entry at last index |
| ---: | ---: | ---: | ---: |
| 3 | 4 | 8 | 10 |
| 8 | 9 | 18 | 25 |
| 24 | 25 | 50 | 73 |
| 48 | 49 | 98 | 145 |

With 2, 8 and 24 external consumers sharing one recursive pair, the revised totals are 7, 13 and 29 checks. The pulled totals are 4, 10 and 26. These observations quantify the cost of these graphs. They do not establish a general complexity bound.

## Explicitly inferred storage with an unannotated literal

A separate case uses `const f := b => 7; const g := b => f(b);`. Both engines accept the single-source program and reject the split versions with `rt-declaration-inference`. A pair that returns an imported Dog through an otherwise unannotated arrow also rejects its valid consumer in the tested layouts, even with the recursive edge removed. Ordinary `=` storage with no written signature retains its gradual behavior. Four triples in the replay isolate these facts.

The high-confidence direction is to judge `:=` from the completed Static Type of its initializer in its source environment, as the typed-initializer rule already requires. A move between modules should preserve the answer when its type inputs are the same. Distinguish formation of a callable type from publication of a body-inferred result. An explicit request to infer storage does not itself give a return expression declaration-derived provenance. The next implementation should compare a declared body anchor, a literal-only result, a truly unknown call and a written callable view. Measure both import orders and verify the diagnostic for a completed `any` initializer. These controls distinguish that direction from making every unannotated literal opt into the type system or requiring annotations on both sides of the import. [Typed initializers](https://sirisian.github.io/proposal-runtime-types/#sec-typed-initializers-semantics) � [Anchored contributions](https://sirisian.github.io/proposal-runtime-types/#sec-anchored-contributions)

| Criterion for the `:=` follow-up | Deciding evidence and acceptance condition |
| --- | --- |
| Usefulness and expressiveness | An explicitly inferred binding should carry the initializer's established callable contract to another module. Compare the Dog client with the same client using a written signature. |
| Ergonomics and tooling | Point an inference error at the first initializer whose completed Static Type is actually `any`. A user should be able to distinguish that failure from a later incompatible destination. |
| Correctness and safety | Keep callable shape, private body evidence and the public result distinct. Check separately a typed construction, an untyped number literal and a read of an unknown global. |
| ECMAScript compatibility and adoption | Keep the additional storage obligation tied to the written `:=`. The ordinary `=` control exercises existing gradual code with identical bodies. |
| Coherence and composition | The split numeric example changes judgment even without recursion. Resolve that discrepancy through ordinary imports before adding recursive equations, renaming or re-exports. |
| Prior art and limits | The proposal's own typed-initializer and participation rules directly govern this syntax. ECMAScript supplies lexical scope and initialization order. Other languages' default local inference policies cannot decide this opt-in boundary. |
| Production performance and resources | Reuse completed callable and binding queries, including a completed unknown. Compare checker entries for a chain of imports and for many clients sharing one callable. |
| Specification, evolution and timing | Make the failure depend on the completed input to the storage judgment. Rejecting every imported unannotated literal would also reject established types. Publishing a result merely because storage was requested would need a separate change to the participation rule. |

The follow-up resolves the direct `:=` examples and records the remaining ordinary immutable-alias question. [Callable values in explicitly inferred storage](inferred-callable-storage.md)
