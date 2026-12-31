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
2. Keep explicit arguments and independent result bindings fixed. For each ordinary type parameter, first enforce any invariant location requirement, then join direct by-value occurrences for a parameter still unbound, following [inferred overload ranking](inferred-overload-ranking.md) and [numeric inference](numeric-generic-overloads.md). For [constrained scalar inference](generics.md#direct-and-nested-evidence-in-a-call), each by-value input contributes its admitted literal. An unknown value keeps the binding pending. What a rest parameter collects is received at the type of an element, so `...items: [].<T>` has direct occurrences. A written number is of the type of the [values beside it](inference-from-arguments.md#what-does-a-literal-supply) where that can hold it. A numeric adaptation retains its adaptation rank. A direct `ref tag: T` with a known location contract contributes that invariant contract. An observed `uint8` in a `uint8 | uint16` slot cannot turn the slot into a `uint8` location.
3. For parameters still unbound, use established types at ordinary structural positions such as data properties, array elements, tuple elements and Composite shapes, and also the arguments of a generic class or interface, the extent of an array, and the parameters and the result of a function. A candidate binds them as a call of a single generic function does, so `f<N: uint32>(a: [N].<uint8>)` and `f<K: type, V: type>(m: Map.<K, V>)` stay callable when `f(a: string)` is added. A binding that breaks its constraint eliminates the candidate. Then use applicable defaults. Check a nested occurrence of a bound parameter against its substitution. Where it doesn't fit, and the type that the nested occurrences supply fits every argument, that type [takes the place of the direct one](inference-from-arguments.md#what-if-a-value-and-a-container-supply-one-parameter): `add(list: [].<T>, item: T)` can be called with a `[].<string | null>` and a String. Any other mismatch can eliminate a candidate. The two are never joined, and the fields of a Composite key never take the place of a direct value. For an existing [composite with a singleton requirement](composite-singletons.md#a-direct-tag-and-a-stored-key), test the stored domain and the required payload after substitution. An unresolved payload can leave the winner pending. Existing rules for constraints, opaque computed positions and contextual results still apply.
4. Withhold **all** proposed [fresh Composite creations](contextual-composite-creation.md#which-overload-can-supply-the-shape) together when establishing their destinations. A known tag, a separately formed key or an independent default can determine a shape. Two fresh keys cannot bootstrap one another. A possible catch-all still blocks the contextual construction. Confirm a statically decidable call against the whole group.
5. Test applicability and rank with the instantiated signatures. Keep the original positions for specificity, including the distinction between a written concrete parameter and a type parameter. Reuse the winner's bindings for its result and body. Match occurrences by declaration, so an inner generic function declaring its own `T` keeps it.

For a stored composite whose shape can still affect dispatch, [determine the possible results](composite-overload-results.md) using each declaration’s own established bindings. A possible shape cannot supply a missing binding.

No inference step calls a getter, tries a conversion, creates a trial key or reads a borrowed location. Argument evaluation, reference admission, parameter initialization and later access retain their usual effects and liveness checks. A later argument can still invalidate a borrow before entry.

## Using the result to type a key

```js
function read<T: type extends uint8>(key: Composite.<{ x: T }>, label: string): T {
  return key.x;
}
function read(key: Composite.<{ x: uint16 }>, label: boolean): uint8 { return 9; }

const y: uint8 = read(Composite({ x: 300 }), "ok");
String(y); // "44"
```

Both declarations can return `uint8`. The string label rules out the second. In the first, the declared result is the declaration's own `T`. The receiving annotation independently fixes `T` to the entire `uint8` domain, which satisfies its bound. Now completion can show `x: uint8` before the programmer fills in the key. The [typed creation](contextual-composite-creation.md#which-overload-can-supply-the-shape) converts the field once. The selected body sees `T` as `uint8` and `key.x` as 44. Reversing the declarations preserves both facts.

For this inference rule, match a direct declared result parameter against an independently established closed expectation. Retain an explicit type argument first. The parameter must be an ordinary non-variadic type parameter with no type parameters of its own. A resolved scalar bound confirms the binding when it is the **same type** as the expectation. This covers `string`, `boolean`, `bigint`, `number`, fixed-width signed and unsigned integers, and `float16`, `float32` and `float64`. Compare types after resolving aliases. Do not run a type computation or predicate to discover a shape.

The binding belongs to one candidate. It can close a nested input even when no argument directly receives `T`. Withhold all proposed fresh keys together. Require a unique possible declaration and a determined source position before supplying a shape. Check the complete call against the original group when possible. At runtime use the actual arguments and preserve every constraint, predicate, argument and result check.

| Change to the example | Consequence |
| --- | --- |
| Write `read.<uint8>` | The explicit application supplies the same binding. |
| Write `Composite.<{ x: uint8 }>({ x: 300 })` or save that key first | The existing key already fits. No recreation is needed. |
| Use an existing `Composite.<{ x: uint16 }>` | The string arm cannot receive that representation. The Boolean arm cannot receive the label. |
| Remove the expected type or infer the return from the body | Neither the upper bound nor the body supplies this result binding. Write an application when independent evidence is missing. |
| Change the second label to `string` | Both declarations survive. The result does not choose a field width. Supply a typed key or select the generic explicitly. |
| Add a fallback accepting the ordinary key | Retain the fallback during the independent check. Its presence can change the result. |

### What can a bound establish?

[Rust's `Iterator::collect`](https://doc.rust-lang.org/stable/core/iter/trait.Iterator.html#method.collect) can use a destination or an explicit type argument. [Rust bounds](https://doc.rust-lang.org/reference/trait-bounds.html) still have to hold at use. [C# generic method inference](https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/generics/generic-methods) relies on method arguments and does not infer from the return value or constraints alone. Neither model combines this proposal's runtime overload groups with interned Composite keys.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Always require explicit type arguments for a constrained arm | Adding an unrelated overload breaks working calls and loses field suggestions. | Closer to C# than Rust. The single-function form here already uses context. | Cheap and stable at an explicit site. | Safe for an explicit call, but loses independent evidence. | Reject the blanket restriction. Retain explicit application as an escape hatch. |
| Use the bound as a default | Suggests a width even with no result context. This can silently change 300 to 44. | Rust bounds permit multiple solutions. A bound need not be a default. | Fewer shapes at the cost of a different observable key. | Can bury singleton evidence or choose a wider contract than a writable slot permits. | Reject. Defaults have their own declaration and ordering rules. |
| Accept any assignable expectation, or infer backwards through arbitrary results | Precise-looking literal suggestions can promise a value the body cannot return. | Rust checks obligations separately. Its inference does not invert arbitrary JavaScript builders. | More candidate substitutions and polymorphic construction sites. | One-way assignability cannot establish equality or settle a predicate. | Reject as a general shortcut. Other independent inference rules still apply. |
| Construct for the most promising declaration and retry | A new overload or changed rank can silently alter field conversion. | Neither Rust nor C# runs a getter per hypothetical target. | Duplicates registry and shape work and can invalidate inline caches. | Circular evidence, duplicated effects and changed borrow timing. | Reject. No trial key may participate in selection. |
| **Bind the direct result on an independent exact match** | Complete the field at the confirmed width. Show unresolved choices when several destinations survive. | Rust's expected result and explicit application are useful analogies. Runtime selection is specific to this proposal. | Retain a candidate-local substitution. Cache a confirmed shape at the creation site under the existing callee guard. | Check all other inputs and invariant locations independently. No early reads. | **Adopt.** A bound can confirm the caller's expectation without supplying one. |

### What happens at a direct input?

A direct by-value argument still needs admission. With `tag: T` and the same `uint8` expectation, a literal 2 fits and 300 fails. Field conversion inside a typed Composite is a separate operation. A direct `ref tag: T` checks the declared storage type for equality. A location restricted to the literal `"ok"` cannot act as writable `string` storage, even though its current value is a string.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Let the current argument or location replace the established result binding | Completion can suggest a different writable domain for the same result. | Rust can infer from a borrow, but must respect an already fixed type. | Recompute bindings and potentially specialize on current contents. | Loses order independence and the single-function invariant contract. | Reject. A new narrower binding can change dispatch. |
| Let result context authorize conversion everywhere | Appears convenient until a write or out-of-range value silently changes a caller's data. | Rust does not coerce an arbitrary mutable slot into a new storage contract. | May require adapters and temporary storage. | Breaks invariance, numeric admission and alias identity. | Reject. |
| **Fix the result first and check each direct occurrence** | Show the exact required value or location. A wrong guess fails at its own obligation. | Rust's mutable references suggest invariance. Runtime liveness here also depends on later JavaScript effects. | Reuse location metadata and the existing call checks. No changes to object shapes. | No speculative dereference. A subsequent argument can still invalidate a borrow before entry. | **Adopt.** Keep ordinary inference for parameters that remain unbound. |

### When can an incomplete call fail early?

Suppose the result fixes `T` to `string`. A writable `ref v: T` cannot accept a slot declared as `"ok" | "no"`. The callee could write a third string. This conflict survives even when the value returned by a guarded `Composite` call is unknown. A second declaration accepting that slot changes the analysis. Keep it available. If the overload group itself is only known at runtime, check it there.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Defer all incomplete calls | A known location error appears only when the call runs. | JavaScript commonly checks at runtime. Rust can diagnose incompatible borrows before execution. | Adds dispatch work on a provably failing path. | Runtime checks protect writes, but lose a static rejection. | Reject blanket deferral. |
| Assume a guarded creation always returns a Composite | Can hide a viable overload that receives a replacement's Boolean result. | Rust's resolved constructor paths have no equivalent mutable global lookup. | Permits invalid shape and inline-cache assumptions. | A previous getter can replace the callee. Evaluating it early also changes reference timing. | Reject the assumed category. |
| **Reject only on a conflict independent of the unknown value** | Report a proven mismatch early. Preserve suggestions for a surviving fallback. | Rust's invariant writable targets are analogous. This proposal must also account for runtime alternatives. | Reuse exclusion and placement checks. No extra shapes or property reads. | Require every placement of the last candidate to fail without the proposed key. Keep checks on live arguments. | **Adopt.** An unresolved value on its own is no reason to reject. |

## A numeric result with a direct input

A result can also fix an unconstrained parameter when a direct argument receives it. In `read<T: type>(key: Composite.<{ x: T }>, tag: T): T`, an independent `uint8` result makes the tag a byte destination before numeric defaulting. The key still needs a unique independent destination. See [numeric result inference](numeric-generic-overloads.md#when-the-result-fixes-the-numeric-type) for the call, the ranking decision and the distinction between an integer literal and an evaluated Number.

## Matching a nested declared result

```js
function f<T: type>(k: Composite.<{ x: T }>, tag: string): Composite.<{ x: T }> {
  return k;
}
function f(k: Composite.<{ x: uint16 }>, tag: boolean): boolean { return false; }

const y: Composite.<{ x: uint8 }> = f(Composite({ x: 300 }), "ok");
String(y.x); // "44"
```

The receiving annotation and the first declared result put `uint8` and `T` in the same field of the same construction. Substituting `uint8` for `T` reproduces the annotation. The label independently rules out the Boolean declaration. Completion can now offer `x: uint8` inside the fresh key. The body receives a key with `x` equal to 44. Removing the second declaration, moving it first or adding `extends uint8` to the binding preserves the call.

A key constructed earlier keeps its representation. An explicit `f.<uint16>` keeps its binding even if the receiving annotation asks for `uint8`. Either choice can make a call fail. When the context is insufficient, completion can show the possible signatures and offer an explicit application. A guessed width can change which interned key a program stores.

### Which positions can establish a binding?

1. Take the declared result of each candidate separately, including a single declaration. Apply enclosing and explicit bindings. Use a closed expectation already supplied by the caller. The function body, the fields of a proposed key and the other candidates cannot supply this evidence.
2. Compare object properties by key, tuple elements by position, arrays by extent and element, and Composite types by shape. Resolve aliases and stop at cycles. Use only finite data with established String keys and determined defaults. Skip signatures, separate write types, index signatures, tuple rests, references and computed positions requiring evaluation.
3. At each occurrence of an ordinary type parameter owned by this declaration, take the corresponding closed leaf as a proposal. A leaf can be an established primitive domain, a resolved class or a nonempty union of such types taken whole. A literal, `any` or another open parameter supplies no proposal. A resolved scalar constraint requires the [same whole domain](#using-the-result-to-type-a-key). Keep other bounds and computed positions subject to their own rules.
4. Substitute every proposal together. Require the same construction as the **entire** expectation, including companion members, optionality, readonly status and defaults. Matching only the requested fields or proving mutual assignability is insufficient. If this check fails, discard these proposals together. Other ordinary inference and assignment rules still apply.
5. Keep the confirmed bindings fixed. Infer any remaining parameters from independent evidence. Check the direct and nested inputs, invariant locations, specialization and result as usual. Use the [ordinary test for a unique destination](contextual-composite-creation.md#which-overload-can-supply-the-shape) before typing a fresh key. Retain every competitor for the final call check and preserve the original declarations for specificity.

| Declared result | Expectation | Evidence from this match |
| --- | --- | --- |
| `{ a: U, v: T }` | `{ v: uint8, a: uint16 }` | `T` is `uint8` and `U` is `uint16` together. |
| `{ a: T, b: T }` | `{ b: uint8, a: uint8 }` | Both occurrences agree. |
| `{ a: T, b: T }` | `{ a: uint8, b: uint16 }` | None. Neither width reproduces both fields. |
| `{ v: T }` | `{ v: uint8 \| uint16 }` | The entire union for an unconstrained `T`. The context chooses no arm. |
| `{ v: T }` | `{ readonly v: uint8 }` | None. The access modes differ. |
| `[1].<T>` | `[].<uint8>` | None. The extents differ. |
| `{ v: T, s: string }` | `{ v: uint8 }` | None. The expected view omits a member. |
| `{ v: wrap(T) }` | `{ v: uint8 }` | None. A computation has no general inverse. |

With the following declaration, a direct argument also has to fit the confirmed type. Run the calls independently.

```js
function read<T: type>(k: Composite.<{ x: T }>, tag: T): { v: T } {
  return { v: k.x };
}
function read(k: Composite.<{ x: uint16 }>, tag: boolean): boolean { return false; }

const ok: { v: uint8 } = read(Composite({ x: 300 }), 2);          // ok.v is 44
const big: { v: uint8 } = read(Composite({ x: 300 }), 300);       // argument out of range
const wide: { v: uint8 } = read(Composite({ x: 300 }), uint16(2)); // different domain
```

The field has a construction conversion. The direct argument needs admission. A direct `ref tag: T` would require a location with the confirmed contract. A matching contract says nothing about whether the location remains live after evaluating later arguments.

### How much of the result should participate?

[Rust inference](https://rustc-dev-guide.rust-lang.org/type-inference.html) offers a useful distinction between equality constraints and subtyping. An expected type can guide [`collect`](https://doc.rust-lang.org/stable/core/iter/trait.Iterator.html#method.collect). [Rust's variance rules](https://doc.rust-lang.org/reference/subtyping.html) also illustrate why the ability to read a value through a view says little about the writes permitted through it. Rust lacks this proposal's runtime dispatch and observable key construction. [C# method inference](https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/generics/generic-methods) provides the argument-driven alternative.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Require explicit arguments for all nested results | Adding an unrelated sibling can remove field suggestions and break an existing call. | C# relies on arguments. Rust can use an expected collection. | Stable explicit specializations and no matching cost. | Safe, but loses independent evidence even with an exact match. | Reject as the default. Keep explicit application as an escape. |
| Accept an assignable view or a subset of fields | Suggestions may select a width the caller never required. | Rust permits specific coercions. They do not recover a unique source type. | More candidate substitutions and potentially polymorphic construction sites. | Missing fields, variance and writable locations need independent proofs. | Reject for this rule. Ordinary assignment still handles views. |
| Invert computations or try constructions until one works | A wrong suggestion may run a getter, convert a field or choose an unintended key. | Rust's constraint solving supplies no inverse for JavaScript functions. | Speculative allocation and interning, with observable effects on a failed attempt. | May repeat user code or access an invalidated location. | Reject. No general inverse or safe replay exists. |
| **Require the complete construction after substitution** | Offer a field type on confirmed evidence and show alternatives otherwise. | Rust equality constraints are the close analogy. Runtime overloads still need admission. | Reuse comparisons of closed type records and substitutions. A guarded site can reuse its ordinary shape and inline cache. | Covers companion fields and access modes. Reads no storage and preserves later reference checks. | **Choose this.** Both declaration orders and an equivalent explicit application agree. |

### How should repeated occurrences and direct inputs interact?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Take the first occurrence | Reordering fields can silently change the suggested width. | Rust unification checks all obligations. | Cheap lookup, but declaration order can change the specialized shape. | A later occurrence or invariant location can contradict the first. | Reject because keys have no such priority. |
| Join conflicting projections or allow a direct value to widen them | A union looks plausible until a specific field fails or the wrong key is created. | Argument joins here serve a different purpose from equality in Rust. | Additional union variants and dispatch guards can reach the same site. | A join need not reproduce any field or a writable contract. | Reject. A union explicitly supplied in one position remains valid whole. |
| Discard a confirmed result as soon as a direct input occurs | A fitting `2` can change the suggestion to `number` and prevent a byte key. | C# starts with arguments. Rust can constrain an unsuffixed literal from context. | Stable argument specialization, with lost reuse of known destinations. | Preserves input checks but loses a proven binding even when every input fits. | Reject for a confirmed data result. |
| **Require agreement and check each input under the substitution** | A mismatch can point to the offending input. No width guess depends on order. | Rust's simultaneous constraints are similar. JavaScript still evaluates left to right. | One confirmed substitution per candidate. No new runtime tags or trial shapes. | Preserves literal fit, invariant storage, actual reference reads and lifetime checks. | **Choose this.** The binding supplies no tie-break and never authorizes a conversion by itself. |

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
| **Apply invariant requirements, join direct values, let a type that is nested take their place where they don't fit it and it fits them, then infer missing parameters structurally** | Independent facts give precise fields. A disagreement stays visible. | Combines Rust's argument inference with C#'s separate candidates. | Cache by declaration, capture identity and bound types. No trial allocation. | Keeps direct joins, location invariance, nested checks and ordinary read points. | **Choose.** Defaults remain last and unknown evidence stays unknown. |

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
