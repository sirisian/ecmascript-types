# When two shortest argument placements give different overload results

A caller whose parameter is declared `Animal` can receive a `Dog`. If the `Animal` overload promises a string, selecting the `Dog` body at run time must preserve that promise. Optional parameters and rests can make more than one argument order equally short. Check each distinct order. A single pair of calls that uniquely selects the broader and narrower bodies establishes the result obligation.

## A difference a caller can observe

```js
class Animal {}
class Dog extends Animal {}

function pick(value: Animal, ...first: [].<string>, middle: boolean, ...last: [].<string>): string {
  return "wide";
}
function pick(value: Dog, first?: boolean, middle: string, ...last: [].<boolean>): number {
  return 7;
}
function observe(x: Animal) {
  const result = pick(x, false, "s");
  return typeof result;
}
```

On the pulled engine, `observe(new Animal())` produced `"string"` and `observe(new Dog())` produced `"number"`. Both calls use the same source expression and result inference. Reversing the declarations produced the same observations. The two shortest suffixes after the nominal argument each contain one boolean and one string.

| Declarations and supplied suffix | Winner for an Animal | Winner for a Dog | Consequence |
| --- | --- | --- | --- |
| As written, `false, "s"` | Animal | Dog | The Dog result must fit the Animal result. |
| As written, `"s", false` | Animal | Animal | This order adds no obligation. |
| Change only the broader `...first` to `first?: string`, then pass `false, "s"` | No applicable overload | Dog | No broader call promised a result for this order. |
| Make the same change, then pass `"s", false` | Animal | Animal | Both calls keep the same result contract. |

The first declaration pair now fails before the containing Script body runs. The second pair remains usable. Changing both leading positions to rests makes *both* orders displace the broader body on the pulled engine. With compatible `Animal` and `Dog` results, the declaration is valid. A call through `any` evaluates three argument expressions once in order, selects the Dog body and can return the supplied object by identity. A library can also retain both body result representations by declaring a broader result that admits both, or give operations with different guarantees distinct names.

## Declaration rule

Within the existing concrete, nongeneric pairwise judgment, mark a by-value proper subclass argument. Find the minimum number of supplied arguments needed on each side of that position. For every distinct pair of typed prefixes and every distinct pair of typed suffixes of those lengths, join prefix, marked argument and suffix. Rank the *original two signatures* on the wider list and on the narrower list without a contextual result. If each uniquely selects its corresponding body, the narrower written result must be a subtype of the broader written result. A tie, failed call or unchanged winner supplies no such evidence. Another order can still establish it.

Equivalent parameter types, including aliases and invariant references to the same storage type, describe one typed contribution. A borrow of `Dog` storage cannot stand in for `Animal` storage. A conversion declaration alone supplies no nominal subclass relationship. Ordinary `where` clauses keep their timing on the selected body. Equal input domains continue to use contextual result selection. The existing required-only, full-list and fixed-count reference comparisons still apply alongside this rule. A host that exhausts its evaluation budget reports the limit before entry.

## Design choices

| Criterion | All distinct shortest orders, with ordinary ranking | Pulled rule or a single representative | Reject on any formal overlap | Broader redesign with all admissible calls |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | Allows heterogeneous rests, covariant APIs and both-optional control. Catches the misleading string promise. | The example type-checks with a result the body can violate. Requiring every order to displace also misses the as-written example. | Rejects the usable second pair in the table. Its author needs to split the API or widen the promised result. | Could also catch a mismatch possible only with a longer list. Gives an API author the strongest declaration-level result guarantee. |
| Ergonomics and tooling | Signature help can keep the promised result of the broader call. A diagnostic identifies the overload name and incompatible results. A tool can illustrate it with the actual argument order. | Reordering two equally short search alternatives could affect a first-choice check. The pulled unanimity rule is deterministic but leaves the failure to the caller. | Easy to state, hard to explain when no broader call is displaced. A diagnostic can show a formal overlap but may have no failing call. | A tool can show a longer counterexample if the decision procedure produces one. Explaining obligations arising from open generic families or future conversions requires additional rules. |
| Correctness and safety | The two uniquely selected bodies establish a genuine obligation. Equal storage types stay invariant. No argument, conversion or borrow is manufactured by the checker. | An unexamined order can switch to an incompatible result. A different order that keeps the broader winner cannot protect that call. | Conservative for the overlap it covers, including calls that tie or fail and have no wider promise to break. | Requires deciding reachability under actual admission, ranking and refinement. Merely intersecting formal domains does not establish that property. |
| ECMAScript compatibility and adoption | A previously accepted incompatible typed declaration can now fail before entry, including in unused code. Compatible calls retain ordinary evaluation, exceptions, identity and reflection. | Keeps checked source loading, including examples where a typed consumer observes the wrong result. | Breaks additional typed sources with no demonstrated displacement. Untyped clients of those libraries can lose access at module load. | Declaration checking could preserve call behavior for accepted groups. Widening every caller's inferred result to a union instead changes the published API and forces existing consumers to narrow. |
| Coherence and composition | Function, instance, static and object methods use the same pair rule. Declaration order, aliases, and splitting the declarations' type dependencies across modules preserve the decision. | Equivalent formal paths already coalesce. Losing every distinct order because two exist makes the decision depend on an irrelevant alternative. | Uniform across declaration forms, but diverges from the proposal's actual fixed, optional and rest ranking. | Needs a modular account of what overloads and conversions a declaration can see and when future extensions invalidate its result. |
| Prior art and its limits | Fortress relates a refined overload's result to the broader promise. C# consults the supplied arguments when choosing a better member. | Neither precedent makes a real displaced call safe because another list exists. | Rust trait coherence makes overlapping implementations a declaration issue. This proposal deliberately permits overlaps resolved by ranking. | Fortress provides a stronger comparison point using static exclusion and type relations. Its calling and type systems do not supply this proposal's argument placements or ECMAScript effects. |
| Production performance and resources | Build two grids once per relevant signature pair. Share common paths and rank distinct lists lazily. A conflict can stop at the first winning pair. Distinct typed alternatives can grow exponentially. | Keeping one representative is cheaper for conflicting alternatives. It trades away a demonstrated guarantee. | Can avoid ranking, while pushing wrappers, duplicate entry points or result narrowing onto authors and callers. | Arbitrarily long rest inputs need a symbolic decision procedure or a proof of a finite bound. Enumerating argument values or lengths individually cannot establish absence of a conflict. |
| Specification, evolution and other consequences | Minimum length, type equivalence and two ordinary rankings define the result independently of traversal order given adequate resources. The host reports exhaustion explicitly. | Unanimity is specifiable. A first-choice rule also needs a new order and a reason users should depend on it. | Would change which uses of overload intersections the language intends to support. | Worth adopting if a portable procedure covers additional real calls and composes with separate compilation. Deferring all checks to execution would change failure timing and require preserving the caller's promised result through erased calls. |

The tradeoff is visible in the table of calls. Ignoring one order accepts a broken promise. Treating placement alone as proof rejects a declaration for which the tested broader call keeps its body. Checking ordinary winners distinguishes the two. The effort required to change the reference engine does not decide between these rules.

ECMAScript specifies argument expression evaluation in source order. The reviewed rule operates on types at declaration time. Fortress's Return Type Rule addresses result promises when a more specific overload is selected. C#'s better-member rule uses a given argument list. Rust checks trait implementations for overlap, a stronger restriction suited to a different dispatch model. [ECMAScript argument lists](https://tc39.es/ecma262/#sec-argument-lists-runtime-semantics-argumentlistevaluation) / [Allen et al., modular multiple dispatch](https://people.mpi-sws.org/~skilpat/papers/multipoly.pdf) / [C# better function member](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/expressions#12643-better-function-member) / [Rust trait implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence)

## Cost, verification and limits

The reference checker represents shortest paths as a shared graph over the two lists of formal positions. With `m` and `n` positions it uses grids with `(m + 1)(n + 1)` cells. It groups equal next type pairs before expanding the next argument. Several marked subclass positions may propose the same whole call. The graph and enumeration are temporary declaration-checking data. Accepted functions need no new call-time branch, object field, inline-cache key or saved argument. Untyped declarations bypass this comparison.

A seeded comparison of 20,000 small signature pairs matched independent exhaustive enumeration of formal paths under each engine's rule. It found 11,311 distinct candidate pairs summed across the sample under the pulled rule and 11,528 under the reviewed rule. These are type-list counts, not calls that necessarily change a winner. In a separate family with 1, 4 and 8 independent choices, a single marked argument produced 2, 16 and 256 distinct pairs. When only the last pair established displacement, the checker found it. When the first pair did, it stopped after one ranking callback. With 1, 8, 32 and 128 equivalent optional positions, the checker submitted one pair each time. A low host budget produced the existing evaluation-limit diagnostic. These are reference-interpreter operation counts. Production latency and heap usage have not been measured.

The replay tries all 63 boolean/string suffixes up to five arguments in each of three declaration variants. The pulled engine changed winners on two, one and zero suffixes respectively. The replay also covers different places for the marked argument, reversed declarations, an extra disjoint overload, invariant references, a conversion with an observable body, gradual or missing result annotations, named type aliases and separately loaded modules. In the incompatible module graph the review engine rejected before any module body entered.

The rule addresses the distinct shortest lists in the concrete nominal judgment. Reopen its scope if a supported group passes all existing comparisons and a longer call still displaces its promised result. That case would distinguish symbolic all-length checking from the present rule. Generic-only displacement and competing conversions need their own examples, particularly where separate compilation or executing a conversion would affect the answer.
