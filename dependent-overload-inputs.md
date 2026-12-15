# Generic overloads with dependent inputs

Adding an unrelated Boolean overload should preserve this call.

```js
type W = Composite.<{ x: uint16 }>;

function f<T: type>(key: Composite.<{ x: T }>, tag: T) {
  return String(key.x);
}
function f(key: W, tag: boolean) {
  return "wide";
}

f(Composite({ x: 300 }), uint8(2));                  // "44"
f(Composite.<{ x: uint8 }>({ x: 300 }), uint8(2));   // "44"
f(tag: uint8(2), key: Composite({ x: 300 }));       // "44"
```

The tag rules out the Boolean declaration. It also fixes `T` in the first declaration. Completion can now show `key.x` as `uint8`. The first call constructs the key at that width, so the body observes 44. In the second call the key already exists. An existing key keeps its shape.

## Which arguments supply a binding?

1. Work separately for each declaration. Map surviving arguments to the positions determined by names, counts and known spread contributions. A repeated fixed name supplies its last contribution. A named rest collects each occurrence. An [argument of type `any`](erased-overload-arguments.md) leaves the choice pending only if it survives placement. Evaluate every argument once in source order. Do not guess which element of a type-dependent rest will receive a value.
2. Keep explicit arguments and independent result bindings fixed. For each ordinary type parameter, first enforce any invariant location requirement, then join direct by-value occurrences for a parameter still unbound, following [inferred overload ranking](inferred-overload-ranking.md) and [numeric inference](numeric-generic-overloads.md). For [constrained scalar inference](generics.md#direct-and-nested-evidence-in-a-call), each by-value input contributes its admitted literal. An unknown value keeps the binding pending. A numeric adaptation retains its adaptation rank. A direct `ref tag: T` with a known location contract contributes that invariant contract. An observed `uint8` in a `uint8 | uint16` slot cannot turn the slot into a `uint8` location.
3. For parameters still unbound, use established types at ordinary structural positions such as data properties, array elements, tuple elements and Composite shapes. Then use applicable defaults. Check a nested occurrence of a bound parameter against its substitution. A mismatch can eliminate a candidate. It cannot silently widen the direct binding. For an existing [composite with a singleton requirement](composite-singletons.md#a-direct-tag-and-a-stored-key), test the stored domain and the required payload after substitution. An unresolved payload can leave the winner pending. Existing rules for constraints, opaque computed positions and contextual results still apply.
4. Withhold **all** proposed [fresh Composite creations](contextual-composite-creation.md#which-overload-can-supply-the-shape) together when establishing their destinations. A known tag, a separately formed key or an independent default can determine a shape. Two fresh keys cannot bootstrap one another. A possible catch-all still blocks the contextual construction. Confirm a statically decidable call against the whole group.
5. Test applicability and rank with the instantiated signatures. Keep the original positions for specificity, including the distinction between a written concrete parameter and a type parameter. Reuse the winner's bindings for its result and body. Match occurrences by declaration, so an inner generic function declaring its own `T` keeps it.

For a stored composite whose shape can still affect dispatch, [determine the possible results](composite-overload-results.md) using each declaration’s own established bindings. A possible shape cannot supply a missing binding.

No inference step calls a getter, tries a conversion, creates a trial key or reads a borrowed location. Argument evaluation, reference admission, parameter initialization and later access retain their usual effects and liveness checks. A later argument can still invalidate a borrow before entry.

## Explicit application and storage

```js
function read<T: type>(key: Composite.<{ x: T }>, label: string) {
  return String(key.x);
}
function read(key: W, label: boolean) {
  return "wide";
}

read.<uint8>(Composite({ x: 300 }), "ok"); // "44"
const small = read.<uint8>;
small(Composite({ x: 300 }), "ok");        // "44"
```

For ordinary functions and methods, resolve the written arguments in the caller. Bind them separately in each generic declaration's environment. A non-generic overload cannot consume a type argument. Bounds, named type arguments and specialization predicates can eliminate candidates. A direct call can rank remaining candidates with its values. Storage needs one declaration at that point. For example, adding another eligible generic overload with a Boolean label can leave the direct call valid and make `const small = read.<uint8>` ambiguous. Naming a type parameter unique to one declaration can distinguish it.

The stored value retains the chosen declaration and bindings. Its reflected parameter and result types include applications inside data types. An inherited method retains its declaring environment. This rule concerns ordinary overloads. Attached cases and bodyless owners retain their case selection rules.

## A more specific result must keep the wider promise

```js
class A {}
class B extends A {}
function describe<T: type>(a: A, key: Composite.<{ x: T }>, tag: T): string {
  return "ordinary";
}
function describe(a: B, key: Composite.<{ x: uint8 }>, tag: uint8): boolean {
  return true;
}
// Invalid declaration pair
```

Hold the key and tag at their established `uint8` types. The wider call promises a string. Changing the first argument from `A` to `B` selects a Boolean result. A caller holding the argument as `A` would lose its guarantee. Check both orders, substitute both results and confirm the actual winners. An inherited declaration also protects its independently applicable calls. A disjoint key and tag combination, an impossible required field or an inapplicable signature supplies no example of a broken promise.

The fixed by-value comparison uses closed inhabited data. Use a closed counterpart where available. For two open positions try Boolean and String as shared representatives, then re-infer from each proposed argument list. These finite checks find concrete violations. Passing them supplies no general proof of disjointness.

## Design choices

[Rust generic functions](https://doc.rust-lang.org/reference/items/functions.html#generic-functions) illustrate inference from arguments and explicit type arguments. Rust has no corresponding same-name runtime overload group. [C# method type inference](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/expressions#1263-type-inference) supplies a closer model for per-candidate reasoning. Neither analogy decides the timing of a JavaScript getter, an invalidated reference or an observable Composite construction.

### Where should evidence come from?

Adding a disjoint overload should preserve a call. Reordering distinct, independent named inputs should give the same binding. An erased call through `any` should agree when the same evidence is available. Erasure can remove the context needed to construct a fresh key. The [single declaration examples](generics.md#direct-and-nested-evidence-in-a-call) show the distinction.

| Direction | Completion and mistakes | Prior art and limits | Production engine | Types and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Different rules for one function, a group and dynamic dispatch | Adding an unrelated arm invalidates a call. | Rust has no such runtime group switch. | Different cached assumptions for the same declaration. | The checked result can promise a binding the body rejects. | Reject the divergence. |
| Require equal types everywhere | Precise hints reject valid subtypes. | Rust's invariant positions provide a narrower analogy. | Simple guards, fewer reusable specializations. | Suppresses ordinary by-value admission and joins. | Reject. |
| Require explicit arguments for every dependent group | A new competitor forces edits to working calls. | Rust permits omitted type arguments when inferable. | Simple cache key. | Safe but rejects independently determined types. | Reject because it breaks composition. |
| Use the first matching position | Completion changes when independent arguments are reordered. | Rust inference can use later evidence. | Cheap scan, order-sensitive cache keys. | Loses repeated direct joins and can misstate a location contract. | Reject because order changes meaning. |
| Join direct and nested evidence indiscriminately | A conflicting key unexpectedly widens a tag and result. | Rust unification does not prescribe this union policy. | More union contracts and polymorphic call sites. | Makes an existing nested mismatch change a direct binding. A borrow still requires invariance. | Reject because an input can weaken another input's contract. |
| Try constructing each missing input for each candidate | A wrong guess can change 300 to 44. | C# candidate analysis supplies no license for speculative JavaScript effects. | Multiple shapes, conversions and cache entries per call. | Circular evidence and possible replay of effects or reference reads. | Reject even when all proposed shapes look alike. |
| **Apply invariant requirements, join direct values, then infer missing parameters structurally** | Independent facts give precise fields. A disagreement stays visible. | Combines Rust's argument inference with C#'s separate candidates. | Cache by declaration, capture identity and bound types. No trial allocation. | Keeps direct joins, location invariance, nested checks and ordinary read points. | **Choose.** Defaults remain last and unknown evidence stays unknown. |

### When is an explicit application a value?

| Direction | Completion and mistakes | Prior art and limits | Production engine | Types and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Support only methods or single functions | Moving a method to a free function breaks the same spelling. | Rust explicit arguments work on both. | Separate lookup paths. | Leaves an explicit binding unavailable to ordinary free dispatch. | Reject the asymmetry. |
| Pick the first declaration | Reordering changes the reflected type. | Rust has no declaration-order tie here. | Cheap but sensitive to additions. | Can silently choose the wrong result and reference contract. | Reject hidden order dependence. |
| Store all candidates for later dispatch | Offers completions that a later call may invalidate. | A C# method group can use a target delegate type. This value has no such required target. | Additional callable shape and dispatch at every invocation. | Leaves identity and the reflected contract unresolved at storage. | Reject for ordinary specialization values. |
| **Require one declaration for storage, rank calls with their values** | Ambiguity is local. A named type argument can resolve it. | A Rust function item has a particular identity. Here selection must first establish it. | Reuse the selected specialization and ordinary call caches. | Keeps captures and nested binder scope without retaining call-site locations. | **Choose.** Functions and methods agree. |

### How should a declaration conflict be established?

| Direction | Completion and mistakes | Prior art and limits | Production engine | Types and liveness | Other considerations and decision |
|---|---|---|---|---|---|
| Ignore nested dependencies | Completion promises the wrong result at a wider call. | Rust's static result guarantee argues against this. | No additional check. | A narrower runtime winner can break the promise. | Reject unsound acceptance. |
| Reject every pair that might overlap | Valid disjoint keys get errors. | Rust coherence concerns trait implementations, a different kind of overlap. | Cheap declaration check. | Safe for this case but discards compatible result refinements. | Reject excessive false positives. |
| Execute or enumerate every possible instantiation | Diagnostics may depend on program effects. | Rust checks generic obligations symbolically. It does not enumerate runtime shapes. | Unbounded type space and cache growth. | Can run user code or touch live references during checking. | Reject an unbounded test. |
| **Prove conflicts with closed argument lists and ordinary ranking** | Report a specific lost result. Preserve disjoint and covariant cases. | Rust's substitution principle is useful. The runtime winner comparison is specific to this proposal. | Bounded comparisons at declaration time, no dispatch shape change. | Compare instantiated promises without borrowing or converting. | **Choose.** Keep the limited coverage explicit and extend from counterexamples. |

### Which type does a constrained scalar supply?

[Rust const generics](https://doc.rust-lang.org/reference/items/generics.html#const-generics) distinguish an exact value from a type argument. Here a literal type can itself be reified. This distinction matters to callers using a computed key or inspecting the inferred type.

| Direction | Completion and wrong guesses | Prior art and limits | Engine cost | Types and reference liveness | Decision |
|---|---|---|---|---|---|
| Widen every constrained argument | Convenient width, lost key precision. | Rust can infer a numeric type from context and uses a separate const parameter for a value. | A small set of specialization keys. | Contradicts evaluated constraints and value-dependent selection. | Reject. |
| Preserve literals only for key-like constraints | The result can change when an equivalent bound is computed. | Rust distinguishes parameter kinds explicitly. | More guard branches on computed forms. | Makes constraint spelling observable. | Reject. |
| Require explicit arguments for every constrained call | Easy to suggest, repetitive even for exact inputs. | Rust permits explicit disambiguation alongside inference. | Straightforward guards. | Refuses already unambiguous calls. | Reject. |
| **Admit each value, join its singleton, defer missing facts** | Show a known literal or its bound while pending. Offer `.<uint8>` for the whole width. | Rust's type and const distinction helps explain the choice. Exact literal types here are distinct. | Guard known values and use shared code at highly variable sites. Keep payloads out of receiver shapes. | Preserves contextual bindings, domains, computed keys and the time of the ordinary read. | **Choose.** A missing value cannot select a default or a fallback. |

### What evidence can a direct borrow supply?

| Direction | Completion and wrong guesses | Prior art and limits | Engine cost | Types and reference liveness | Decision |
|---|---|---|---|---|---|
| Infer the current singleton | A suggested type of `2` blocks an ordinary write of `3`. | A mutable borrow in Rust retains the pointee type. | Guards and invalidation on contents. | A narrower view misrepresents a writable location. | Reject. |
| Read or convert arguments before parameter binding | Apparent precision hides an extra effect. | Rust's borrow checking has no matching JavaScript getter effects. | Extra loads and observable calls on entry. | Can read an invalidated location or reorder effects. | Reject. |
| Always require explicit application | Predictable but loses ordinary typed calls. | Rust can infer the type through a reference. | Few guards. | Safe but discards available declared evidence. | Reject the blanket requirement. |
| Join location and value types, then check invariance | A plain `3` can accidentally add Number to the type of a uint8 slot. | Rust lets a known destination constrain a literal. | Builds unions that the location must reject. | Safe if rechecked, but rejects a valid contextual literal and gives different results on erased calls. | Reject. |
| **Use the declared location contract when available** | Show all permitted writes. An incompatible borrow still fails. | Rust's mutable reference is a useful analogy. This proposal also checks liveness at run time. | Reuse stable location metadata without keying an inline cache by contents. | Preserves invariant admission, permissions, later checks and by-value decay. | **Choose.** No speculative reads. |

### What should happen while an input is unknown?

Consider `f<T: type extends uint8>(a: T, b: T)`. In `f(n, 2)` with `n: uint8`, the value of `n` can change the join. In `f(n, 256)`, the second position already rules out this declaration. An independently failing label has the same effect. A viable competing declaration may still win.

| Direction | Completion and wrong guesses | Prior art and limits | Engine cost | Types and reference liveness | Decision |
|---|---|---|---|---|---|
| Bind the domain, a default or the known sibling | Precise-looking suggestions may change between calls. | Rust requires each inferred argument to meet its bounds. It has no analogous value-dependent overload dispatch. | Small caches with unsound keys. | A singleton or a union can be lost, and a default can conceal a live obligation. | Reject. |
| Defer the entire group as soon as any value is unknown | Users discover a bad literal or label only during execution. | Rust can diagnose independent contradictions. | Sends even refuted rows to runtime dispatch. | Loses early errors for unreachable bodies. | Reject. |
| Read the missing value early | Appears precise until a getter runs twice or an earlier borrow expires. | Rust type inference supplies no precedent for running source expressions here. | Extra calls, invalidated guards and observable effects. | Violates evaluation order and liveness. | Reject. |
| **Check independent facts and defer surviving uncertainty** | Completion keeps the constraint until the value is known. A proven bad sibling is actionable immediately. | C# tests the applicability of each candidate. Rust and C# do not choose overloads from these runtime values. | Check known failures first. Guard actual payloads at dispatch and keep call evidence separate from receiver shapes. | A fixed Number keeps its domain even if a fallback accepts `any`. Dispatch without such evidence uses the evaluated value. | **Choose.** Keep the source contribution and its placement together. |
