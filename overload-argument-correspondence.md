# Argument correspondence in displaced overload results

A base method can promise a result greater than one of its arguments' limits. If a narrower overload reorders its parameter labels, which parameter of the new body supplies that limit? For a call both declarations accept, follow the supplied argument occurrence through the two placements. Read the live binding in the selected body when its result is checked. The old declaration supplies the meaning of the predicate and the call determines where its operands live. [Result promises on displaced overloads](displaced-overload-contracts.md)

## A call that distinguishes the rules

```js
class Animal {
  limit: number;
  constructor(limit: number) { this.limit = limit; }
}
class Dog extends Animal {}
class Base {
  read(x: Animal, y: Animal): number where return > x.limit {
    return x.limit + 1;
  }
}
class Target extends Base {}
partial class Target {
  read(y: Dog, x: Dog): number { return 4; }
}
const target: any = new Target();
const low = new Dog(2), high = new Dog(8);
```

Each row is a separate call after publication. In the positional rows the old first parameter receives the first occurrence. In the named rows it receives the occurrence labeled `x`.

| Call | Selected binding for the base's `x` | Limit | Outcome |
| --- | --- | --- | --- |
| `target.read(low, high)` | `y` | 2 | `4` |
| `target.read(high, low)` | `y` | 8 | `TypeError` |
| `target.read(y: low, x: high)` | `x` | 8 | `TypeError` |
| `target.read(y: high, x: low)` | `x` | 2 | `4` |

A saved base function called with `high, low` still returns 9. A factory-produced superclass, a static method, a call through `Reflect.apply` and an ordinary derived class declaration follow the same correspondence. A label introduced only by the selected declaration can make the inherited view inapplicable.

## Binding and repeated checks

1. Evaluate arguments once in call-site order, including expressions for overwritten labels and values yielded by a spread. Resolve the selected group and each relevant inherited group using the same occurrences, labels, evidence and result context. A view contributes the effective results of its unique displaced winner.
2. For each required formal of that winner, locate the occurrence retained in its argument group. Find the selected formal that retained the same occurrence. Two occurrences can carry the same object and still designate different formal bindings. For these fixed formals the resulting map is a permutation of the required prefix.
3. Perform the selected conversions and parameter initialization. A result checks the paired binding in this activation, so a reassignment in the body is visible. Each predicate keeps its original captures, receiver, private environment, application and home. A thrown body supplies no result. Each outstanding promise or iterator keeps its own correspondence through normal completion.
4. For repeated result clauses, compare the actual operands after pairing. If the selected body's `return > y.limit` and the base's `return > x.limit` use one binding on this call, one getter read suffices. If they use two bindings, read both in contract order, even when both bindings currently contain the same object. Repetition stated twice in one declaration remains observable. In the replay two duplicate base clauses and one selected clause read `aa` on a positional call and `abb` on a named call.

A conversion example distinguishes initialization from hypothetical base execution. A source can convert to an animal with limit 2 or a dog with limit 8. A second dog selects the derived method. The winning conversion runs once, the body returns 4, and the inherited clause reads 8 and refuses it. A call to the saved base function runs the animal conversion and returns 3. The observed conversion and body order is `CDCDAR` for a named call, a positional call and a saved base call (`C` converts to dog, `D` is the derived body, `A` converts to animal, `R` is the base body).

## Alternatives and design criteria

| Criterion | Same occurrence and live binding | Same declared position | Same declared name | Separate old parameter values |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A specialization can reuse an API with reordered labels and a precise result. | Positional examples work, but named callers can receive a result below the promised bound. | Named examples work, but positional calls lose their old bound. A rename can leave no matching name. | A predicate can describe a hypothetical base call, a different guarantee from the derived method's live result. |
| Ergonomics and tools | A diagnostic can identify the original argument, the selected formal and the inherited promise. | A named argument visibly labeled `x` can be checked against the other argument. | Renaming a local parameter could change the meaning of a positional API. | A debugger needs a second set of parameter values to explain one call. |
| Correctness and safety | Reassignment, aliasing, duplicate labels and independent completions read the right binding. | The third example incorrectly succeeds and the fourth fails. | The first example incorrectly fails and the second succeeds. | A snapshot misses reassignment. Initializing the old bindings can invoke a second conversion and yield a different limit. |
| ECMAScript compatibility and adoption | Call-site evaluation order, saved function identity, ordinary receiver binding and abrupt completion retain their existing effects. | Preserves evaluation order while giving labeled calls surprising results. | Existing positional callers become sensitive to implementation names. | Re-evaluating an argument, iterator or conversion can change user-observable effects. Retaining snapshots introduces a new contract meaning. |
| Coherence and composition | The same two overload placements determine applicability, formal correspondence and equivalence of repeated clauses. | Placement would govern overload selection but a different correspondence would govern named results. | Identical spellings can designate different selected bindings on a positional call. | Base and derived checks could independently convert one occurrence, complicating coalescing and suspension. |
| Prior art and fit | ECMAScript evaluates argument lists in order. C# named arguments separate evaluation order from parameter association. Rust specifies order of evaluation for call operands. These precedents cover evaluation order; the inherited-result rule is specific to this proposal. | Equal-signature overrides already use ordinal correspondence. Displacement can select on a different placement. | C# names associate supplied arguments with parameters of the invoked declaration. It supplies no general correspondence across two declarations. | A separate call can initialize separate parameters. Here overload resolution selected one body. |
| Production performance and resources | For each contributing view, a linear join of two fixed placements gives a map for this activation. Identity correspondences of equal width reuse the ordinary binding path. | Constant-time indexing and no map, at the cost of incorrect named calls. | A declaration-level map can be cached but cannot reflect each mixed call. | Snapshots allocate per invocation. Replaying conversions or iterators adds user code and may retain unrelated objects through suspension. |
| Specification and evolution | Extends ordinary binding by a relationship between two existing placements. Omission needs a separate rule when there is no supplied occurrence. | Simple until named arguments mix with positionals or move in a later declaration. | Needs fallback rules for absent labels and for independently renamed parameters. | Needs independent rules for side effects, lifetime, ordering, exceptions and whether either set of local bindings can change. |

The C# guide describes argument evaluation in textual order even when names reorder the parameters. The Rust Reference lists calls among expressions with ordered operands. ECMAScript's ArgumentListEvaluation specifies the call and spread order to preserve here. [C# named and optional arguments](https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/classes-and-structs/named-and-optional-arguments) | [Rust Reference, evaluation order](https://doc.rust-lang.org/reference/expressions.html#evaluation-order-of-operands) | [ECMAScript ArgumentListEvaluation](https://tc39.es/ecma262/#sec-runtime-semantics-argumentlistevaluation)

## Declaration proof and implementation evidence

The implemented result rule covers a previous winner whose parameters are all required simple by-value class bindings, a selected required class prefix of the same length, and optional or defaulted trailing bindings belonging only to the selected declaration. The selected binding must remain usable as the old type after the body reassigns it. A source-known partial can establish this when the selected type is a subtype for every structurally reachable pair. Different class types can occupy different slots. A factory target can defer the choice of the actual winner to invocation. A selected-only trailing default can initialize an omitted slot. Explicitly supplying that extra argument can make the old view inapplicable.

A common label can pin a slot in each declaration. All remaining required slots consume positional arguments in order. For two unpinned slots to pair, they must have the same number of free predecessors. Pinning a common label before just one slot shifts this difference by one. The available labels on each side give an interval of attainable differences after excluding pins that would occupy the two slots themselves. A matching named label can also pair directly. Testing the interval for each pair takes quadratic time in the prefix width and linear temporary space. When all common labels keep their positions, the test is linear. Comparing actual placements at call time takes linear time per contributing view, apart from overload ranking, subtype tests and predicate execution. An unproved relation can still be unreachable for actual values. The source checker uses a sufficient proof here.

Checking only all-positional and all-named inputs misses a reachable pair. With old `(a: Animal, b: Dog, c: Animal)` and selected `(c: Animal, a: Dog, b: Dog)`, naming only `a` sends the first positional occurrence to old `b` and selected `c`. The selected body could assign an ordinary animal there. The source-known partial receives an inherited-contract diagnostic. Exhaustive comparison against the actual argument binder agreed for 15,125 normalized pairs of declarations at widths one through six, covering 312,516 placements of common labels. The comparison includes fresh labels and every subset of common ones.

The replay varies widths 2, 4 and 16 and uses 1, 4 and 16 pairs of calls. At width 16 with 16 pairs, 512 argument evaluations enter 32 selected bodies, read 32 limits and produce 16 result failures. The losing body runs zero times. Three fresh interpreter realms per measurement include parsing, checking, class formation and execution. These counts constrain observable behavior; the timings describe this interpreter.

## The next case has a default on the displaced declaration

A base `read(x: Animal, n: number = 8)` promises `return > n`. A selected `read(x: Dog, n: number = 2)` returns 4. On the factory target, supplying 8 positionally or by name still returns 4. Both inputs supply an occurrence for `n` and the inherited promise requires rejection. Omitting `n` also currently returns 4, while a call to the saved base body with the argument omitted returns 9.

Investigate the supplied case separately from omission. For omission, compare the selected initialized binding (2) with an obligation tied to the displaced default (8), alongside the established rule that an equal-parameter override evaluates its own defaults. A deciding test should distinguish different defaults, an explicit `undefined`, explicit values, named omission and reassignment while counting conversions and initializers. An object allocation as a shared type default and a default reading mutable state are refused during checking in this engine. Neither measures runtime effects. The choice must preserve prior contractual meaning, describe what a caller can observe, and compose with repeated and suspended checks without executing a losing body. If two admitted placements cannot identify one well-typed live binding, this fixed-parameter proof no longer suffices. References, rest bindings, and methods with specialization inputs have separate proof obligations.
