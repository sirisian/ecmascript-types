# Inferring a recursive result across modules

A developer moves one of two mutually recursive functions into a separate module. With the same declarations, selected calls and type arguments, the move should preserve the inferred result and the diagnosis in a third module. A real read of an uninitialized binding still occurs at the point prescribed by ECMAScript. The two rules answer different questions about the same program.

## The distinguishing program

Assume each source imports the names it uses. The third module contains an uncalled function.

```js
// left
export function first(b: boolean) {
  if (b) return new Dog();
  return second(true);
}

// right
export function second(b: boolean) { return first(b); }

// consumer
function dormant() { const wrong: string = second(true); }
```

At engine commit `e82eb284`, the single-source version rejected the assignment. Both split entry orders linked and evaluated. Writing a Dog result on either declaration exposed the bad assignment. In the revised engine the unannotated programs all reject before any module body runs. Replacing the consumer with an actual call assigned to Dog succeeds and returns an instance of the original class.

## Which results belong together?

Record a dependency when a contribution computation uses a selected signature's result. Resolve that signature to its declaring environment through named imports, namespace members, re-exports and a binding that retains the signature. An import cycle can have no recursive result dependencies at all. A shadowing parameter, a replaced callee, a written result and a storage view typed as `any` each supply their own evidence. Overload selection still uses declared positions. Read the result of the selected arm after selection.

A recursive contribution with no answer yet starts at `never`. Copying or joining established types can then reach a finite result. A completed unknown join absorbs its alternatives and withdraws an earlier publication. The declaration's participation rules decide which results reach ordinary callers and runtime enforcement. Apply a generic call's substitutions to the result in the declaring binder's environment. An async fulfillment and a generator's yield and completion retain their respective components.

An immutable alias can close a dependency even when the declaration that supplies its callable identity is still computing its result. For example, replace the call to `second` in `first` with `next(true)` and add `const next = second` to its source. The declared Boolean parameter already establishes a callable view. Waiting for its result to establish the identity of the alias makes the computation wait on itself. The checker can describe the identity, finish the dependent result when the capture is ready, then check the dormant destination. Evaluating a real initializer that reads an uninitialized imported binding still throws.

## Alternatives under the design criteria

| Criterion | Use the selected declaration's recursive contribution | Keep file-local inference or require annotations on cycles | Treat a module cycle as one recursion group |
| --- | --- | --- | --- |
| Usefulness and expressiveness | An exported recursive API can express a Dog base case, a union of two classes, or an independent generic result without duplicating a type. A written `any` remains available. | File-local inference accepts a demonstrably incompatible consumer. Mandatory annotations recover the check at each annotated boundary, including when the source already establishes the result. | Pooling all signatures can recover the Dog example. Unrelated functions and calls with erased contracts can then acquire evidence from the pool unless the algorithm reconstructs the actual dependencies. |
| Ergonomics and tooling | An editor can show the selected call and its Dog-producing branch. A completed unknown, a proved growing equation and a host limit have distinct explanations. | An annotation is easy to inspect. A file boundary that silently erases a result gives the reader little guidance about a distant assignment. | A warning that names a file cycle gives no account of which call changes the result. Guessing `never` for every import makes an unrelated import affect an explanation. |
| Correctness and safety | Private information serves contribution inference. Publication, substitution, unknown absorption and rollback retain their existing obligations. Closed growth needs a proof. | Requiring written results could be sound as a new source restriction. Retaining the current fallback loses diagnostics for known incompatible destinations. | Reading every missing answer as `never` can suppress a genuine unknown. Treating every constructor in the import graph as growth would reject valid projections and callers outside the cycle. |
| ECMAScript compatibility and adoption | Previously accepted checked programs with an impossible result can fail during linking. Valid calls, borrowed writes, initializer effects and actual temporal dead zones keep their timing. | Annotation requirements change the accepted syntax of existing programs. Keeping the current behavior avoids a migration but makes moving a function observable to the checker. | Concatenating module bodies would change lexical scopes, bindings and evaluation effects. A compiler may combine static descriptions if it retains every module's binding and execution boundary. |
| Coherence and composition | Use the same equation for a direct name, namespace path, re-export or stable alias. Generic declarations retain their own binders. Target types and same-spelled names cannot create an anchor. | Explicit types preserve written APIs across moves. With local-only inference, moving the same declaration behind an import can lose a result even when its consumer is untouched. | An import component can contain unrelated result components and multiple instantiations. One approximation for all of them cannot distinguish their answers. |
| Prior art and limits | ECMAScript resolves an export to a module and binding. rustc's query system illustrates tracking actual reads and revisiting dependent answers. This proposal supplies the gradual participation and recursive join rules. | Rust function item signatures make an annotation boundary a coherent alternative in a different language. That precedent does not determine JavaScript's inferred public results. | ECMAScript's linking component identifies a publication boundary. The module algorithm supplies no rule for the value of an inferred return. |
| Production performance and resources | Retain declaration identities, dependency edges, answer snapshots and the old publications for failure. Charge attempted computations and distinct available answers. A compiler can solve individual queries to reduce expensive source rechecks. | Written results simplify API checking. Local-only checking takes less work on the failing rings measured below and leaves incorrect consumers accepted. | Whole-component rounds can revisit unrelated modules on each change. An invariant pass limit makes program length observable. A demand-driven solver can avoid this work while preserving the same language rule. |
| Specification, evolution and timing | Specify the completed answer, the inference limits and the failure boundary. Implementations can schedule work eagerly or on demand. The declaration environment is part of a query about a particular result. | A mandatory signature is a new language decision requiring a migration story. An implicit file-local rule would need to explain its conflict with inference after transparent re-export. | An eager solve remains viable if it preserves selected identities, prerequisites and effects. Executing module bodies early to obtain a result changes the language. |

ECMAScript defines export resolution. The Rust reference describes function item signatures, and the compiler guide describes recorded query dependencies and incremental evaluation. [ECMAScript ResolveExport](https://tc39.es/ecma262/multipage/ecmascript-language-scripts-and-modules.html#sec-source-text-module-record-resolveexport) · [Rust functions](https://doc.rust-lang.org/reference/items/functions.html) · [rustc queries](https://rustc-dev-guide.rust-lang.org/query.html) · [rustc incremental compilation](https://rustc-dev-guide.rust-lang.org/queries/incremental-compilation-in-detail.html)

## Falsification and measurements

| Change one fact | Observation on the revised engine |
| --- | --- |
| Add a Cat-producing base case in the other module | The ordinary result is `Cat \| Dog` in all three layouts. A string destination fails. Both base values fit the union. |
| Remove all base cases | A pure copy cycle with declared Boolean parameters publishes `never`. With untyped parameters and no anchor it keeps the approximation private. The tests inspect the signature without invoking the diverging functions. |
| Return the untyped global on a possible branch | Both inferred signatures and ordinary runtime return boundaries are absent. A string supplied at run time passes. An inferred binding written with `:=` fails. |
| Use an untyped numeric literal as the sole base case | Both private answers are Number. With no participating declaration an ordinary call has no published result. A typed peer can publish Number. |
| Insert an array or object constructor | A closed, parameter-preserving growing cycle reports `rt-return-inference`. A constructor outside the cycle or a balanced projection has a finite answer. Changing the recursive arguments falls outside this proof and reaches `rt-inference-limit` at the bounded allowance. |
| Make the call generic, async, a generator, or pass a borrowed byte | Each generic call uses its own substitution. Promise fulfillment retains Dog. Generator yield and completion agree with their respective single-source controls. The valid borrowed call returns the Dog and leaves the byte at 7. |
| Exhaust an allowance or fail a judgment inside the cycle | A zero evaluation allowance can fail before any body runs. Retrying a pure copy cycle with one distinct answer per declaration succeeds. Repeated failed links restore the exact source tables and runtime return boundaries seen before the attempt. |

The comparison records 182 module graphs and 188 entry evaluations on each engine. All 42 single-source/left-entry/right-entry equation triples agree on the judgment and error class. Direct inspection of thirteen families in all three layouts also compares written, private, published and runtime result slots. A private approximation explains how inference proceeds, while ordinary source consumers observe the declared or published contract.

The following figures count calls into the import-aware checker. Each row uses a fresh host. Rings have one anchored branch. The entry at the last module, which owns the anchor, and the entry at module zero are measured separately. Fan-out consumers call the same recursive pair.

| Modules in a ring | Pulled, either entry | Revised, entry at index 0 | Revised, entry at last index |
| --- | ---: | ---: | ---: |
| 3 | 4 | 8 | 10 |
| 8 | 9 | 18 | 25 |
| 24 | 25 | 50 | 73 |
| 48 | 49 | 98 | 145 |

With 2, 8 and 24 external consumers the revised totals were 8, 14 and 30, compared with 5, 11 and 27 on the pulled engine. In these cases a single module was checked at most three times. Parsing, type comparisons, contribution evaluations and runtime execution are outside this counter. The measurements give neither a general visit bound nor a latency estimate.

## Function values at the twentieth review

A pair of recursive function values stored in `const` bindings still admits the dormant string assignment in all three layouts. This holds for arrows and ordinary function expressions. Removing the recursive edge from the arrow pair exposes the error. Writing the two storage views as `(b: boolean) => Dog` also exposes it, and the valid unannotated call returns a Dog.

Prefer the same contribution rule when a stable function value's declaration, contextual signature and activation are established. A mandatory written storage type imposes a visible cost on refactoring a checked function. Identifying a value by its literal's source location alone can conflate calls to a factory. Describing a closure neither constructs it nor initializes its binding.

| Criterion | What decides the next implementation |
| --- | --- |
| Usefulness and expressiveness | A typed recursive arrow should support the same Dog API after an ordinary move between declaration forms. The acyclic arrow and written-storage variants already support it. |
| Ergonomics and tooling | Show which immutable binding holds the callable and which branch supplies its result. A requirement to repeat the callable's full storage type obscures the working evidence. |
| Correctness and safety | A generic factory returning the same arrow syntax produced independently usable Dog and Cat closures. Assigning the Cat closure's result to Dog failed. A private answer keyed only by the syntax node could violate this distinction. |
| ECMAScript compatibility and adoption | An actual invocation before a lexical initializer threw ReferenceError in one import order and succeeded in the other. Preserve both observations when inferring through a stored closure. |
| Coherence and composition | A typed storage view can supply an adopted parameter and result. Two distinct typed views accepted their own arguments. A separately captured value retained its Dog-producing behavior after a mutable location received a string-producing replacement. |
| Prior art and limits | ECMAScript gives the lexical binding an identity. The value it holds also has an environment. A module export reference or a Rust function item alone cannot identify arbitrary JavaScript closures. |
| Production performance and resources | Permit equivalent declaration-context queries to share work. Retain enough context to distinguish captured and adopted types. Charging or allocating compiler state on every ordinary invocation would require a separate justification. |
| Specification, evolution and timing | Reuse the existing recursive contribution, contextual adoption and initialization rules. Require a proven stable callable before an early rejection. A failing capture, replacement or temporal-dead-zone control would reopen this implementation strategy. |

The five activation, context and replacement controls ran separately from the module matrix. The subsequent review extends result ownership to directly stored, visibly typed literals. It records the closure-activation, initializer-timing and failed-link controls, along with the remaining explicit-storage case. [Stored closure results](stored-closure-results.md)
