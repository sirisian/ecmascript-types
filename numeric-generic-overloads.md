# Numeric arguments in inferred overloads

A library can offer a compact integer entry point and a generic entry point that accepts the caller’s numeric type. The distinction that determines overload selection is whether this argument occurrence can still construct a value in a written numeric context. Once evaluation has produced a value, its domain and payload are the available evidence.

```js
function pick<T: type>(v: T): string { return "generic " + String(T) + " " + String(v); }
function pick(v: uint64): string { return "uint64 " + String(v); }

const f: any = pick;
pick(9007199254740993);             // uint64 9007199254740993
f(9007199254740993);                // generic number 9007199254740992
f((9007199254740993 := uint64));    // uint64 9007199254740993
```

At the first call, the written integer target can use the source digits. The direct parameter can default the occurrence to Number. Both have the literal rank here, so the written concrete parameter wins on specificity. At the second call, ECMAScript has already produced a Number. The generic receives an exact Number match and the concrete overload would need numeric adaptation. At the third call the uint64 value is already constructed. Both receive its exact domain and the concrete parameter wins.

The same distinction applies to a smaller number. With a uint8 overload, a visible call with the eligible constant expression `2 + 1` takes uint8. A variable declared `number`, an immutable alias of that variable, a getter yielding Number, and a function returning Number all take the generic path in this pair. For a source value outside uint8, such as `256`, the generic overload accepts Number. A contextual result can also change which candidates are viable. When the generic returns `T` and the uint8 overload returns an unrelated class, a Number destination for `pick(3)` selects the generic and the class destination selects the concrete overload. A shared direct default contributes no concrete numeric preference. At another position accepting uint8 in one candidate and float32 in the other, the existing literal ranking still selects float32 for `1`.

## When the result fixes the numeric type

```js
function read<T: type>(key: Composite.<{ x: T }>, tag: T): T {
  return key.x;
}
function read(key: Composite.<{ x: uint16 }>, tag: boolean): boolean {
  return false;
}

const y: uint8 = read(Composite({ x: 300 }), 2);
String(y); // "44"
```

The caller asks for a byte. The first declaration returns its own unconstrained `T`, so this candidate has a destination for both `tag` and `key.x`. The literal 2 fits the byte parameter. The other overload cannot take this call. Now the [fresh key](contextual-composite-creation.md#which-overload-can-supply-the-shape) has a unique destination. Its field converts once, producing 44. Writing 300 **as the tag** would fail the direct argument check. Removing the other declaration or reversing the two declarations leaves the answer unchanged.

Apply this rule to a declared result that is the declaration's own ordinary, non-variadic type parameter of arity zero. Resolve aliases. Keep any explicit binding first. The expectation must independently determine one inhabited numeric type with its arguments fixed. This covers `number`, `bigint`, fixed-width integers, binary and decimal floating-point, rational and complex types. A [scalar constraint](dependent-overload-inputs.md#using-the-result-to-type-a-key) has its own exact-domain rule. A [structured result](dependent-overload-inputs.md#matching-a-nested-declared-result) must match its whole construction. An inferred return, a singleton or a choice of widths supplies no direct numeric binding by this rule.

Check every occurrence against the binding before allowing a candidate to win. A read of an annotated Number keeps that domain through an alias or a getter. An existing key keeps its shape. A `ref` requires the invariant location type and the usual permission and liveness checks at use. Another argument can invalidate a borrowed element. A competing fallback can prevent a fresh key from acquiring a shape. No default, predicate or getter is run to obtain the binding. The actual callee, placement and arguments still determine dispatch.

### What type should the caller see?

| Direction | Editing and failure cost | Prior art and limits | Production engine | Type and reference checks | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Always join the inputs first | A byte suggestion disappears when a sibling is added. The caller has to spell the type twice. | [C# method inference](https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/generics/generic-methods) relies on arguments. C# lacks this runtime construction step. | Few result-dependent variants, but loses an available width for the field layout. | Preserves established inputs and borrow checks. A fitting literal defaults too early. | Reject for a confirmed destination. Keep the join for unbound inputs. |
| Wait for a winner or retry after failure | Completion cannot show the field when it is being written. A failure can move to runtime. | Rust has no analogous runtime overload retry. | A second dispatch or a replacement allocation complicates inline caches. | A late choice cannot justify earlier construction, iterator effects or a borrow. | Reject because evaluation order is observable. |
| Let any compatible result view choose `T` | A union, base type or hidden member can change what the body observes. | Rust distinguishes subtyping and equality. This language also has mutable structural views. | Multiple instantiations per layout make a site more polymorphic. | Compatibility does not identify one representation or establish invariant storage. | Reject. This would silently choose among several solutions. |
| **Fix one independently known numeric type before defaulting** | Offer the actual width. Report a bad tag at the argument. | [Rust integer expressions](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) take an inferred type before fallback. Rust defaults to `i32` and has no erased JS call. | Reuse the known type and existing range guards. Keep one shape for each confirmed construction. | Test every source separately. Preserve direct joins elsewhere and check live locations at use. | **Choose this rule.** It agrees with an explicit application and with a matching result wrapper. |

### How should a confirmed parameter rank?

```js
function pick<T: type>(v: T): T { return v; }
function pick(v: uint8): number { return 7; }

const a: number = pick(2); // 7
const n: number = 2;
const b: number = pick(n); // 2
```

For `a`, the parameter written as `T` receives an eligible literal as Number. It keeps literal rank. Only the second declaration wrote a concrete parameter, so it wins the tie. For `b`, the generic receives an established Number exactly. A result binding gives no extra preference in the numeric ordering. Other positions can still break a tie.

| Direction | Editing and failure cost | Prior art and limits | Production engine | Type and reference checks | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Give the inferred Number an exact match on a source literal | Adding an annotation silently changes the selected body. | Rust can fix a literal's type but does not rank runtime overloads. | A special fast path splits otherwise equivalent numeric calls. | Conflates a default or inferred destination with an established argument. No borrow benefit. | Reject. The first call above would produce 2. |
| Treat the inferred target as a written numeric preference | Completion can favor a different width just because the result is annotated. | C# ranks applicable members statically. Its method inference has different inputs. | More ranking keys for equivalent declarations. | Substitution would manufacture specificity. Reference obligations still apply. | Reject. A generic could acquire the priority of a written parameter. |
| **Rank the actual match and retain the declaration** | Show the instantiated type and the winning written signature. | Rust's [contextual collection](https://doc.rust-lang.org/std/iter/trait.Iterator.html#method.collect) illustrates inference. The tie rule belongs to this proposal. | Reuse the existing rank and original parameter descriptor. No new shape or cache key. | Keep literal and established values separate. Preserve the original reference mode. | **Choose this rule.** It also handles a concrete rival in either order. |

### Which integer reaches bigint?

```js
function keep<T: type>(v: T): T { return v; }
function keep(v: boolean): boolean { return false; }
const hidden: any = keep;
const a: bigint = keep(9007199254740993);   // 9007199254740993n
const b: bigint = hidden(9007199254740993); // 9007199254740992n
```

A written `bigint` parameter has the same fit test. At a checked source occurrence, use the mathematical value of the eligible literal. At an erased call, use the actual Number. An integer-valued Number beyond the safe range still represents one integer exactly. An erased call cannot recover the original spelling. A fraction, infinity or NaN fails that test. A visible read of an annotated Number has no literal eligibility.

| Direction | Editing and failure cost | Prior art and limits | Production engine | Type and reference checks | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Require a BigInt argument for all overloads | A previously accepted integer needs a suffix after an unrelated overload is added. | Rust has no built-in arbitrary precision integer literal destination. | A tag guard is cheap and needs no shape change. | Disagrees with the direct parameter and existing numeric boundary. | Reject. It breaks substitutability of a single declaration. |
| Limit every path to safe integers or evaluate every literal as Number | Either reject exact large integers or silently round visible source digits. | JS Number arithmetic rounds. Rust infers integer literals before fallback. | One guard is cheap, but discards source information already available. | Fails either exact literal construction or the integer-valued dynamic boundary. | Reject both shortcuts. Neither preserves the two examples. |
| **Test source and evaluated values at their own boundaries** | Display the visible target and warn about precision loss at erasure. An explicit construction preserves digits. | JS `BigInt` accepts integral Numbers. Rust's compile-time context only models the source side. | Use existing source parsing and a cached integrality test. No conversion of losing candidates or new object shape. | Check finite integrality dynamically. Keep fixed domains and all reference checks. | **Choose this rule.** Each occurrence is evaluated once and only the selected parameter constructs a value. |

### Where does a written bigint parameter rank?

```js
function pick(x: uint8): string { return "byte"; }
function pick(x: bigint): string { return "big"; }
pick(2);   // "byte"
pick(2n);  // "big"
pick(300); // "big"
```

An integer literal that can take both written types prefers the other numeric destination over `bigint`. The rule applies at a tie on numeric adaptation. Fit comes first. A BigInt already matches `bigint` exactly. An inferred direct `T` still supplies no written preference. The comparison is pointwise, so `(bigint, uint8)` and `(uint8, bigint)` remain ambiguous on `(2, 3)`. A real literal can initialize the real component of a complex value. Giving `bigint` a fallback position leaves the relative order of complex and other existing destinations unchanged.

| Direction | Editing and failure cost | Prior art and limits | Production engine | Type and reference checks | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Keep `bigint` unranked | Adding a viable target makes calls such as `pick(2)` ambiguous. Completion must ask for a cast. | Rust can infer a fixed width but has no competing built-in BigInt type. | No new comparison, more sites need explicit disambiguation. | Both candidates fit. Ambiguity preserves safety but loses useful existing winners. | Reject. Eight working calls in the comparison became ambiguous. |
| Prefer arbitrary precision over all other numeric targets or treat it as the widest integer | A small constant can unexpectedly invoke the BigInt body. | Rust's default integer has fixed width. A JavaScript BigInt suffix expresses the choice explicitly. | More BigInt calls and potentially more heap allocations and polymorphic result sites. | Both routes can be valid. Width alone cannot justify changing the selected domain. | Reject both priorities. They redirect existing fixed-width calls. |
| Place `bigint` after fixed-width integers and before rationals | Integers continue to work, but rational calls change body and complex calls can become ambiguous. | The existing table covers bounded integers. Rust has no corresponding rational order. | A scalar rank is cheap. Existing rational specializations lose calls. | Legal values can still acquire different domains. This cannot resolve a tie with an unranked complex destination. | Reject because it changes observable calls without an explicit request. |
| **Use `bigint` as the fallback among written numeric destinations** | Offer the previous destination when it fits. Suggest `2n` to request BigInt. | JavaScript already distinguishes `2` and `2n`. Rust suffixes similarly select a domain, with different fallback rules. | Two type tags suffice. Existing shapes and inline caches remain usable. | Check fit before ranking. Keep exact matches, independent positions, invariant locations and liveness intact. | **Choose this rule.** A new viable destination no longer displaces an existing winner on the same literal. |

## When the argument chooses a value

```js
function pick(v: uint8): string { return "byte"; }
function pick(v): string { return "other"; }
function example(c: boolean) {
    const erased: any = pick;
    const saved: 2 | 3 = c ? 2 : 3;
    pick(c ? 2 : 3);       // "byte"
    pick(c ? 2 : 256);     // "other" for either value of c
    pick(saved);           // "other"
    erased(c ? 2 : 256);   // "byte" for true, "other" for false
}
```

At a checked call the editor can offer `uint8` for both result operands in the first call. The second call cannot promise a byte. To get a range diagnostic even with the catch-all present, give the expression an explicit byte context. To request wrapping, use an explicit conversion. The third call reads a Number already stored in a union. The fourth call passes the value that ECMAScript evaluated. Only the first two calls offer the original alternatives for construction.

Check each candidate against the source expression. A conditional passes the receiving context to each alternative under its own flow facts. In `a ?? b`, only a non-nullish value of `a` can contribute from the left. Apply the corresponding truthiness tests for `&&` and `||`. A value of type `any` still needs a runtime check. An expected result, an explicit type argument or an invariant input can supply a destination for a direct parameter. A pending dispatch can use a destination shared by all its remaining placements. None of these rules authorizes running the test, a getter, an iterator or a conversion during selection.

A **union parameter** offers one contract. In `pick(c ? 2 : 300n)` with a parameter of type `uint8 | uint16`, the first operand can construct a byte and the second a 16-bit integer. A union first preserves ordinary membership, then prefers an exact numeric representation and the narrower applicable width. **Separate overloads** must each accept the whole occurrence. For separate `uint8` and `uint16` overloads only the latter can do so here. Keep the normal rank of an existing match, including a matching singleton union. A required adaptation has literal rank at a scalar and assignable rank at a union.

[Rust's coercion sites and least upper bounds](https://doc.rust-lang.org/reference/type-coercions.html#least-upper-bound-coercions) explain how several expressions can share an expectation. [C# target-typed conditionals](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/conditional-operator) similarly require conversions for both alternatives. Neither comparison settles what a later JavaScript method lookup can do with an already constructed argument.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Join first and require casts when the join loses information | Completions disappear on adding a conditional. Simple alternatives need repeated annotations. | Rust permits expectations to reach both branches. | Simple checking, extra intermediate Number conversions. No new shapes. | Safe if conservative, but can lose the source digits needed for `uint64`. No reference benefit. | Reject. A single signature and a group with an irrelevant sibling should agree. |
| Adapt any union whose possible payloads fit | Suggests a byte even for a saved Number. Moving a value to an alias can change the selected body. | Rust does not re-infer the type of an integer local at every use. | More value guards at typed reads, more dispatch targets per cache. | Conflates membership with construction. A narrowed read cannot change the type of its location. | Reject. It would also make a later method group reinterpret checked inputs. |
| Dispatch separately for each executed alternative | The user sees several possible bodies and may discover a range error on one path only. | Dynamic JavaScript provides this model after erasure. Rust checks both branches. | Value-dependent dispatch and potentially polymorphic result sites. | No common checked result or construction guarantee. Delaying evaluation of a captured location would change liveness. | Reject for a checked call. Keep value-based dispatch through erasure. |
| Require one common member even within a union | Autocomplete suggests the widest member and hides an otherwise valid narrow construction. | A Rust branch join has one type. A union here can preserve its member's domain. | Fewer numeric representations, at the cost of changing observable values. | Defeats ordinary membership and member selection. Gives no new evidence about a borrow. | Reject. The parameter is already a shared contract. |
| **Check all contributions per candidate and commit only the selected context** | Offer each valid destination and point to an out-of-range alternative when a destination is known. | Uses the Rust and C# expectation model with a separate checked-call boundary. | Cache fit per source and target. No speculative shapes or additional property reads. | Preserve typed operands, check dynamic ones, and leave invariant locations and later invalidation checks alone. | **Choose this rule.** It permits independent construction of a companion Composite only when the surviving placements justify it. |

### What survives when another argument has type `any`?

Suppose `pick` accepts `(uint8, boolean)`, `(float32, string)` or `(any, any)`. In `pick(c ? 2 : 256, tag)` with `tag: any`, the first position independently rules out a byte. The remaining positions disagree on a destination. A Boolean tag reaches the catch-all even when `c` is true. A String tag can still select the float. Changing `256` to `3` also permits the byte. With an erased callee the dispatcher sees only the actual values. There is no prior trial to retain.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Start over with the executed value | A body already ruled out in the editor can run when a fallback is added. | Fits erased JavaScript. Rust does not reopen an impossible coercion after evaluating a branch. | Value-only caches, potentially more targets. | Loses the checked source constraint and may expose a result excluded by it. No new location evidence. | Reject. One dynamic position would erase another. |
| Fix the ordinary domain whenever the remaining destinations disagree | Hides the valid float choice or requires a cast. | Rust can require a common type. It has no equivalent pending runtime overload. | Monomorphic input, fewer conversion paths. | Suppresses a valid adaptation without improving reference checks. | Reject. An unsettled destination does not imply an established binding. |
| Preselect a declaration or evaluate the tag first | Offers a convenient signature, but can change effects or captured values. | Rust resolves statically. A JavaScript tag can execute arbitrary code. | More speculative calls, guards and cache invalidations. | Reordering, replay or retaining a location past invalidation is unsound. | Reject. |
| **Retain disproved adaptations at their source occurrences** | Offer the surviving choices. A later value can still distinguish them. | Combines Rust's branch checks with JavaScript's dynamic dispatch. | A call site can cache a mask of excluded targets. No value tags, speculative shapes or extra loads are required. | Test actual fit again, preserve normal membership, follow names and spreads, and discard superseded evidence. No reference authority follows the evidence. | **Choose this rule.** A common destination still reaches each result operand before evaluation. |

If the count or names are unresolved, [numeric arguments beside a spread](argument-spread-routing.md#numeric-arguments-beside-a-spread) explains when the same rule still fixes a width, and how a failed adaptation follows a direct data read through dispatch.

### Which BigInts can adapt?

An eligible BigInt constant supplies its exact integer, including a folded expression such as `2n ** 8n`. A sized integer requires range fit. At `number` or a binary float, round once to the requested width and require a finite result. For example, `2n ** 60n + 2n ** 36n + 1n` is just above a `float32` midpoint. Going through Number first loses the deciding bit. An exact `bigint` match wins before any adaptation. Between adaptations use the written order, including `number` first. A checked `bigint` read or its immutable alias stays in that domain. At an erased call the evaluated BigInt can be tested directly. In neither case can a later dispatch undo a conversion already performed.

[Rust integer suffixes](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) determine a type while an unsuffixed literal can take its surrounding integer type. JavaScript's `n` supplies arbitrary precision and [explicit Number conversion](https://tc39.es/ecma262/#sec-number-constructor-number-value) has its own rounding behavior. Neither implies a general implicit conversion of stored BigInts.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Require an explicit cast for every other domain | Easy suffix rule. Adding `n` to preserve digits loses otherwise valid destinations. | Close to a Rust suffixed integer, which already has a machine width. | Simple domain checks and stable sites. | Safe for locations but loses eligible integer constants and erased boundary conversions. | Reject. It would remove existing useful calls. |
| Admit by type and convert after choosing the body | Offers a byte for `300n`. The user gets a late error or a wrapped value despite a valid fallback. | JavaScript permits an explicit conversion. Rust does not implicitly truncate a suffixed input. | Fewer checks before dispatch, extra throwing paths or retries after selection. | A failed fit must exclude the candidate. A reference cannot be adapted this way. | Reject. Keep wrapping explicit, as in `uint8(300n)`. |
| Require exact representation at every float | Hides ordinary finite rounded results from completion. | Rust distinguishes integer and float literals. JavaScript Number conversion can round. | Exactness tests are useful for ranking union members. Applying them everywhere changes dispatch. | Safe but stricter than ordinary float construction, without improving location checks. | Reject. Exactness is a preference within a union. |
| Convert through Number before checking the target | Apparently valid suggestions can produce the wrong last bit or a spurious overflow. | JavaScript Number fixes one width. Rust can construct a float at the destination width. | Reuses a common path but adds conversion work and discards precision. | Can miss a valid `float128` or double-round a `float32`. No liveness advantage. | Reject the intermediate conversion. |
| **Test the exact integer at the receiving width** | Offer fitting destinations. An out-of-range constant leaves the fallback available. | Combines Rust's contextual checking with the existing JavaScript dynamic boundary. | Fold at check time or guard the evaluated integer at dispatch. Reuse the selected scalar representation without changing shapes. | Distinguish fresh, established and erased inputs. No speculative user conversion, writable adaptation or lifetime extension. | **Choose this rule.** The same fit test serves a literal, a result operand and the evaluated BigInt at erasure. |

## When an inferred result becomes a public promise

```js
class Animal {}
class Dog extends Animal {}
class Good {}
class Other {}

function route<T: type>(x: Animal, a: T, b: uint8): Good { return new Good(); }
function route<U: type>(x: Dog, a: uint8, b: U): Other { return new Other(); }
```

Take two values already constructed as uint8. Both candidates can infer uint8 in their direct positions without reading source text or converting either value. On the pulled engine, Animal selected the first declaration and Dog selected the second, even through a caller that knew only Animal. That caller’s written Good result was false. The same counterexample works with ordinary Number in place of uint8. Reject the declaration before entering a Script or any module body. Returning a subtype of Good from the Dog overload permits both calls.

The declaration check needs an inhabited domain and two confirmed winners. It can use ordinary Number, bigint, legal fixed-width integers, binary and decimal floating-point values, representable rational types, and complex types with a Number or binary-float component. A direct ordinary type parameter preserves each established domain. Repeated occurrences join their supplied types. For example, uint8 and Number can infer a union that admits either as a result. If the Dog overload loses on both calls, this pair of calls creates no result obligation. A required `never` or `rational.<1>` slot supplies no witness. A rational needs a positive denominator, and the signed one-bit integer admits only −1 and 0. Width two admits zero as 0/1. A union of empty types is empty, and so is an intersection with a known empty component. An unresolved type or a candidate requiring other inference needs its own evidence.

## Calls that separate source construction, checked values and erased values

Consider a wider overload taking `(Animal, T, T)` and a narrower overload taking `(Dog, uint8, string)`. Both bodies report which overload ran. An eligible literal can improve the concrete candidate. A checked Number keeps its existing domain, and the generic infers `number | string`. With an erased callee, the evaluated Number can compete at the ordinary intrinsic checked boundary.

| Arguments after the Dog receiver | Selected body | Reason |
| --- | --- | --- |
| Visible call with `3, "s"` | Dog | The written uint8 destination admits the literal. |
| Visible call with a variable declared Number or `(3 := number)`, then `"s"` | Animal | The checked Number keeps its domain. This also holds when the caller sees Animal. |
| Erased call with Number 3 and `"s"` | Dog | The evaluated magnitude fits uint8, and the repeated generic’s two matches widen to a union. |
| Erased call with Number 256 and `"s"` | Animal | The concrete candidate cannot receive 256. |

A fit check uses the intrinsic boundary’s own range. A Number of 0.125 fits rational8 as 1/8. The evaluated Number for 0.1 has reduced denominator 36028797018963968 and exceeds that bound. A finite value that overflows float16, decimal32, or a complex64 real component likewise cannot select that scalar candidate. An erased call to the sole concrete function still reports its boundary error. The existing separate rule for entering a numeric union through an evaluated Number uses its fixed-width integer and binary-float members.

For checked redispatch, retain the receiving occurrence through named arguments, spread and specialized method groups. For example, let a visible method receive `(Animal, uint8 | 1)` and a subclass add `(Dog, float32)`. A call through the wider method with a Dog and `1` reaches the wider body with Number 1. The erased call can reach the float32 body. Optional and defaulted parameters, a rest collecting Number values, and two rests separated by a class and a numeric parameter preserve the checked Number. A custom iterator’s actual yielded value determines singleton membership. Taking an ordinary Number as evidence preserves its exact match against `number` and its weaker match against `number | string`. A getter, comma prefix and iterator keep their original evaluation order and count.

## Alternatives against the design criteria

| Criterion | Source construction and established-domain inference | Give the generic an exact Number match at every call | Favor concrete numeric conversions wherever possible |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A library can offer a compact representation and a generic fallback. Explicit construction carries a wide integer through an erased API. | A new unconstrained generic captures visible literals previously accepted by the written integer. Callers must annotate literals to recover the compact path. | Numeric annotations on variables and generic fallbacks lose force. A representable value can silently take a different representation or enter an unexpected body. |
| Ergonomics and tooling | Signature help can show the source target, the inferred default, the selected result, and which range excluded a candidate. Explicit construction communicates a required representation. | A single default is easy to explain. Predicting the fate of exact source digits requires noticing a new generic declaration. | Knowing a numeric value or its effects can become necessary to predict a call even when its declared type is visible. |
| Correctness and safety | Compare each candidate’s own result. Require two actual winning calls for a result obligation. Pure intrinsic range checks prevent a losing conversion from throwing. References retain their independent storage rules. | A universal exact rank misclassifies a contextual construction choice as existing value identity. A literal beyond binary64 precision can reach the wrong body already rounded. | Reusing source digits after erasure cannot recover them. Trying conversions by execution could also expose losing exceptions, mutations and allocations. |
| ECMAScript compatibility and adoption | Untyped evaluation keeps its usual Number and BigInt behavior. Arguments run once. Code relying on an unintended concrete winner can request that destination explicitly. | Visible typed calls lose useful behavior already pinned by the proposal’s literal-ranking tests. Erased Number calls are predictable. | Preferring an applicable intrinsic at an erased call is compatible with some existing calls. Extending priority to every concrete target can displace an exact ordinary Number receiver. |
| Coherence and composition | Uses the same source eligibility as parameter construction and preserves established domains through named calls, inheritance, specialization and module imports. Repeated generic arguments expose real rank differences. | Visible and erased syntax look more uniform, at the cost of a different outcome when the same literal meets a sole written target and when a generic is added. | An unrelated overload can change the treatment of already typed arguments. Replaying source across a module or callback would require provenance unavailable to ordinary JavaScript values. |
| Prior art and its limits | Rust contextually types unsuffixed literals. C# gives certain representable integral constant expressions implicit conversions. ECMAScript supplies Number evaluation. Fortress supplies the result obligation for multiple dispatch. Their combination here needs the proposal’s own ranking. | ECMAScript’s default numeric evaluation supports this rule after erasure. Rust’s integer fallback is i32 and C#’s conversions have different source and destination restrictions. | Conventional overload conversion systems can rank an applicable destination. They supply no evidence that this ECMAScript extension can repeat an evaluated expression or preserve unavailable digits. |
| Production performance and resources | Checking uses the finite pairs already considered. Dispatch can share each intrinsic scalar test per argument and candidate target. Exact rational and wide-integer checks depend on precision. Checked placement can be reused without tagging every JS Number. | Cheap to rank at the source. Its displaced concrete calls may need new explicit constructions. | Eagerly materializing candidate values incurs work proportional to viable destinations and can allocate wide numeric values that are discarded. A pure preflight avoids those effects. |
| Specification, evolution and other consequences | Specify source eligibility, value admission, ranking and early declaration failure separately. A compiler can cache static evidence and invalidate a method choice when the available group changes. Other inference and user conversions require further rules. | Deterministic, but changes a published overload preference whenever a generic is added. | Needs a coherent policy for distinct feasible destinations, failure timing and effects. Requiring an explicit cast for every ambiguous conversion is viable, though it does not resolve the incompatible result declaration. |

Primary definitions cover ECMAScript’s numeric literal evaluation, Rust’s unsuffixed literal inference, C#’s specific implicit constant conversions and Fortress’s Return Type Rule. [ECMAScript numeric literals](https://tc39.es/ecma262/#sec-literals-numeric-literals) · [Rust literal expressions](https://doc.rust-lang.org/reference/expressions/literal-expr.html) · [C# conversions](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/conversions#10211-implicit-constant-expression-conversions) · [Fortress modular multiple dispatch](https://people.mpi-sws.org/~skilpat/papers/multipoly.pdf)

## Evidence and limits

The 640 generated arrangements per revision cover ten established numeric domains, four declaration layouts, both class-argument positions, both declaration orders, checked and erased calls, and compatible and incompatible results. In the reviewed engine 240 incompatible declarations fail before entry, their 240 compatible counterparts reach both bodies, and 160 controls keep the wider body. On the pull 160 arrangements returned an unrelated result, 160 reached a compatible narrower result, and 320 stayed on the wider body. Sixteen three-module graphs exercise four imported numeric aliases in both declaration orders. The eight incompatible reviewed graphs fail before the first module body. The other eight evaluate all three modules. Eight broad and eight narrow calls with 1, 4, and 16 numeric tags evaluate 32, 80, and 272 argument expressions respectively on both revisions. These are observable counts. Production allocation, cache behavior and latency remain unmeasured.

The rule would need revision if an admitted witness cannot reach its predicted bodies, an ineligible source regains lost digits, a losing candidate can change the winner without a stronger match, or an argument runs twice. Competing user-defined conversions remain open. A single parameter of class Left can accept a Source through its constructor. On both the pull and the reviewed engine, adding an unrelated boolean overload makes the same call report no match. Giving a second destination its own Source constructor also reports no match, with neither constructor entered on an erased call. Explicitly constructing Left enters its constructor and the selected body once. The next comparison must separate discovering a viable conversion from performing the winning one.
