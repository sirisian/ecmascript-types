# Defaults in displaced overload results

If a narrower overload wins a call, an inherited result clause reads the selected method's live parameters. An omitted argument can still have such a parameter. Pair the supplied argument occurrences first. Then pair the remaining unfilled positions, in declaration order on each side. Let ordinary parameter initialization supply their values. This follows the existing rule for equal-signature overrides and the [rule for reordered supplied arguments](overload-argument-correspondence.md).

## What the caller can observe

```js
class Animal {}
class Dog extends Animal {}
class Base {
  read(x: Animal, n: number = 8): number where return > n { return n + 1; }
}
class Target extends Base {}
const target: any = new Target(), saved = target.read, dog = new Dog();
partial class Target {
  read(x: Dog, n: number = 2): number { return 4; }
}
```

| Call | Binding read for the base's `n` | Outcome |
| --- | --- | --- |
| `target.read(dog, 8)` or `target.read(n: 8, x: dog)` | The supplied 8 | `TypeError` |
| `target.read(dog)` | Selected default 2 | `4` |
| `target.read(dog, undefined)` or `target.read(n: undefined, x: dog)` | The explicit argument occupies a slot. Ordinary initialization gives 2. | `4` |
| `target.read(dog, 2)` | The supplied 2 | `4` |
| `saved.call(target, dog)` | The saved base method's default 8 | `9` |

Swapping the two defaults makes omission fail in the selected body. Assigning `n = 2` in the body can make an explicit 8 pass. Assigning `n = 8` can make an omitted argument fail. Even the base's own body can reassign its parameter before satisfying the result clause. A library author who promises a fixed lower bound can write `where return > 8`. That bound survives both a changed default and reassignment. A selected method that requires the numeric argument can displace the base on supplied numbers while the base continues to serve omission.

## Which omissions correspond

Ordinary binding decides which supplied occurrence each formal receives, including the last occurrence retained for a repeated fixed label. Two viable fixed signatures retain the same supplied occurrences. Remove their occupied slots. Pair the first unfilled old slot with the first unfilled selected slot, then the second with the second, continuing until every old slot has a binding. An extra selected slot can keep its own default. Where the old list is no wider than the selected one, the number of unfilled selected slots is sufficient. This operation uses the actual placements after any type-dependent routing. It adds no argument, initializer, rank, conversion or inference evidence.

For old `(x: Animal, p: number = 6, q: number = 7)` and selected `(x: Dog, q: number = 2, p: number = 8)`, let the old method promise `return > p` and the selected body return 4.

| Call | What old `p` reads | Outcome |
| --- | --- | --- |
| `read(dog)` | First unfilled selected slot, `q = 2` | `4` |
| `read(dog, undefined)` | The selected `q` that received the positional occurrence, initialized to 2 | `4` |
| `read(dog, p: undefined)` | The selected `p` that received the labeled occurrence, initialized to 8 | `TypeError` |
| `read(dog, q: undefined)` | The remaining unfilled selected slot, `p = 8` | `TypeError` |
| `read(dog, q: 8, p: 2)` | The selected `p = 2` | `4` |

A selected body's ordinary `arguments.length` stays 1 for the first call and 2 for the second. The third call pins the selected third slot, so ordinary named placement materializes its preceding hole and the body sees 3. Pairing results changes none of those counts. A named call can also leave different type-dependent holes in two heterogeneous lists. Reusing the binder's actual placements preserves this distinction.

Result checks still run on normal completion, including fulfillment and final iterator return. A conditional clause retains its explicit guard. Duplicate clauses from different declarations share a check only when their expressions and actual bindings agree. When an old second formal maps to the selected third, the selected second binding keeps its own identity, even when both currently contain 2. Explicit duplicates within a declaration retain their multiplicity. A captured limit also belongs to the declaring factory activation. No mapping changes the receiver, method identity or declaring environment.

## Alternative rules and language design criteria

| Criterion | Selected live bindings and ordered omissions | Initialize a separate old default | Require the same defaults | Only supplied occurrences carry promises |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A library can specialize its default while keeping an inherited relation to the initialized parameter. It can write a constant predicate for an absolute bound. | A base default can encode an independent bound even if the selected parameter changes. A live relational predicate then needs a rule for two values. | Callers see a stable initial value, but a specialization that normally chooses a smaller limit needs a wrapper or a new API. | An optional part of a signature can remove a guarantee merely by being omitted. |
| Ergonomics and tooling | Signature help can show the winning default and the inherited predicate. A diagnostic can identify the old formal and its selected binding. Explicitly naming an otherwise omitted slot can change which binding it describes. | A debugger must display a value that the executing method never received. Reassignment is difficult to explain if two defaults differ. | A declaration error is easy to locate. Equivalence across separately evaluated defaults is harder for tools to establish. | A caller reading an unqualified result promise cannot tell why omitting an unrelated optional argument disables it. |
| Correctness and safety | Explicit 8 fails and selected default 2 passes. Reassignment, aliasing and converted inputs retain their ordinary meanings. A bare optional may contain undefined after initialization. | Running a losing initializer can run code again or produce a different identity. A snapshot cannot in general follow the selected local through mutation. | Equal initial values do not establish equal final values. Positional, named and mixed bindings still need a correspondence. | The unchecked factory example already returns a value below a supplied 8. Omissions also lose receiver-only or constant obligations under a blanket exclusion. |
| ECMAScript compatibility and adoption | Argument expressions, spreads, ordinary default initialization, ordinary argument count and abrupt completion keep their behavior. Saved base functions continue to use their own bodies. Existing typed callers with unsatisfied promises now get a result error. | Evaluating two initializers can affect exceptions and order. Using a caller-selected default would require dispatch information at erased and dynamic calls. | Independent JavaScript implementations can use different defaults today. Enforcing equality on typed extension changes which declarations can load. | Preserves some formerly accepted invalid calls. A later correction would change their results. |
| Coherence and composition | Equal overrides and displacing overloads both read selected live locals. Explicit undefined follows normal binding. Re-exports, borrowed functions and outstanding async or generator invocations retain the same rule. | Agrees with a static call-site default convention but differs from this proposal's equal overrides. Stored functions could lack a unique static view. | Makes the presence or spelling of a default influence compatibility even when the caller supplied a value. | A supplied undefined and an omission can initialize the same binding yet acquire different guarantees without any changed operand. |
| Prior art and its limits | ECMAScript initializes missing and undefined ordinary arguments in the selected function. Rust's parameter grammar provides a comparator for explicit arguments but has no function-parameter default syntax for this choice. | C++ selects a virtual call's defaults from the static declaration. That convention supplies no unique default to a JavaScript call through an erased function. | Kotlin requires an overriding method to use the base defaults. This proposal already allows distinct defaults on exact overrides. | Neither ordinary JavaScript initialization nor the Rust argument list establishes a conditional inherited-result rule for optional slots. |
| Production performance and resources | Build one selected occurrence index and list of holes, then map each contributing view linearly. A positional identity can use the ordinary retained activation. No second default or conversion executes. | Costs range from retaining an immutable value to a second initialization per call. Observable work limits caching. | Closed constant identities could be compared during checking. Contextual values and partial publications would require validation and invalidation. | Omissions are cheap to detect. Callers wanting the lost guarantee would have to reproduce the check. |
| Specification, evolution and other consequences | Two placements and an order on their unfilled slots determine the result across engines. The current proof and the shorter-signature counterexamples below make the boundary testable. | Requires a timing rule for the old default and a decision about its relationship to the selected activation. | Needs a portable notion of equality for expressions, captures, numeric identity and cross-module applications. | Requires specifying exactly which omission disables which clauses through inheritance and deferred completion. |

ECMAScript's binding algorithm evaluates a default on an undefined value. The C++ working draft describes default arguments for virtual calls. Kotlin explicitly fixes the base default on overrides. The Rust Reference spells out function parameters and patterns. Only the ECMAScript model directly explains the default initialization already used by this proposal. [ECMAScript binding initialization](https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-runtime-semantics-iteratorbindinginitialization) | [C++ working draft, default arguments](https://eel.is/c++draft/dcl.fct.default) | [Kotlin functions](https://kotlinlang.org/docs/functions.html#parameters-with-default-values) | [Rust Reference, functions](https://doc.rust-lang.org/reference/items/functions.html#function-parameters)

## Checking, effects and scope

The rule here covers ordinary fixed simple by-value lists with a leading required class parameter, closed receiving types and optional/defaulted parameters after all required parameters. The old list is no wider than the selected list. A required selected binding can serve a value supplied to an old optional parameter. The previous group must have a unique winner for the actual call. A new-only call has its own result.

A source-known partial can prove that every possible pair supplies a live type usable as the old formal. For an equal-width list with just one position after the common class prefix, the existing fixed-argument proof applies to both a filled slot and the unique omitted slot. With longer tails, aligned common labels and equal receiving types and optionality allow aligned bindings. Otherwise the reference checker tests possible tail pairs conservatively. A common label that crosses the prefix can also connect the two regions. The upper bound is quadratic in list width, apart from subtype comparisons, with linear temporary storage. This sufficient proof can diagnose a safe source when some potential pair is unreachable.

On an evaluated target the engine knows the actual placements. A bare optional `n?: number` has a live type that includes undefined, even when a number was originally passed. It cannot generally serve a guaranteed number `n: number = 8` through reassignment. The known partial receives an inherited-contract diagnostic. On a shared call to the deferred target, the incompatible tail binding throws before conversion or body entry. A bare optional base used in a conditional promise can instead accept a selected defaulted number. Successful result comparisons preserve the normal timing of throwing getters and bodies.

A finite comparison independently bound both lists with the engine's named binder and sequence assignment. Across 1,176 combinations of names, widths, required positions and optional value domains, 23,885 admitted calls produced 85,302 parameter pairs. Every accepted declaration proof was sound for those inputs. Some refusals had no unsafe pair in this finite model. This separates proof precision from the chosen correspondence. Production implementations can specialize a stable pair of shapes and retain per-call maps only for differing placements. Any cache must account for publication and selected routes. Ordinary untyped functions carry no displaced declarations.

The replay counts two distinct initializer literals in the interpreter. At declaration validation each is evaluated once in the example. Across 16 calls with an omitted parameter, 16 with explicit undefined and 16 with an explicit high value, the selected default is visited 32 times and the displaced default zero times. A separate call to the saved base function visits its own default once. The selected body executes 48 times and 16 results fail. Widths of 1, 4 and 12 trailing parameters use 1, 4 and 16 repetitions. The included timings measure parsing, checking, class formation and execution in fresh reference-interpreter realms. A typed default that reads mutable state is rejected at declaration checking and supplies no runtime initializer measurement.

## The next case has no selected binding

Keep the base `read(x: Animal, n: number = 8)` promising `return > n` but give the narrower method only `read(x: Dog)`, returning 4. On a factory target, `read(dog)` still returns 4. Supplying 8 selects the base and returns 9. On the omitted call there is no selected local corresponding to `n`.

A second example removes `n` from the predicate and promises `return > this.bound`, with a getter returning 8. The omitted call currently returns 4 without reading the getter. Its result obligation can still be checked using the retained receiver even though an unused formal disappeared. The first example needs a rule for a referenced missing formal. Compare a retained, validated declaring default, a declaration-time coverage restriction and a conditional obligation whose guard never reads that formal. Test captured values, a bare optional, equal intervening overrides, a throwing getter, separate modules and suspension. Evidence that a proposed fallback runs losing user code or changes getter order would rule it out. References, rest parameters and specialized method selectors need separate binding proofs.

When the selected list runs out of formals, a reached old default supplies a separate binding. [Inherited method selection and completion](inherited-method-completion.md)
