# Scalar singletons in composites

A field can promise one value while its storage uses an ordinary scalar type. A [composite](composites.md) stores the canonical value in its domain. A more precise view is a claim about those frozen contents. The order in which callers ask for views cannot change the key.

```js
const a = Composite({ x: "a" });
const b = Composite.<{ x: "a" }>({ x: "a" });
const m = new Map();
m.set(a, 1);
[a === b, m.get(b), Reflect.typeOf(a) === (type Composite.<{ x: string }>),
 a is Composite.<{ x: "a" }>, a is Composite.<{ x: "b" }>].join("/");
// "true/1/true/true/false" in either creation order
```

The same rule applies to `Composite(["a"])` and `Composite.<["a"]>(["a"])`. Code completion at a declared `Composite.<{ x: "a" }>` can offer `"a"` for `x`. Reflection on the key continues to report a `string` field. This also holds for an annotated string supplied to an untyped creation.

## What determines the key

1. For ordinary input, perform the selected construction once, including conversions and defaults. For an existing composite, test its contents and return the same object on success. A missing field stays missing.
2. Remove temporary scalar literal evidence before interning. Keep the actual domain, including integer and float widths and independently carried brands and enum types. An enum member retains its identity when stored directly. A value parameter already bound at the underlying primitive type contributes that primitive. Apply the ordinary [canonicalization rules](composites.md). Both zero signs store positive zero within each applicable domain.
3. Compare the kind, keys, stored field types and canonical values. A field containing an ordinary object contributes its identity. A nested composite already has its own canonical identity. A hit and a miss must agree on the result of the final membership check.

```js
type Id = string.<{ brand: "Id" }>;
const x = Id("a");
const k = Composite.<["a"]>([x]);
[k === Composite([x]), k === Composite(["a"]), k is Composite.<[Id]>].join("/");
// "true/false/true"
```

A brand can survive an exact check against its underlying string. The reverse check still requires the brand. The extra field type comparison concerns interning. It leaves equality and collection behavior for standalone scalars alone.

## Checking a value

First try the stored type. Where that leaves a scalar literal to check, require the **complete base** of the literal to admit the stored field type. Compare its payload with the required value using SameValue. This applies to string, boolean, bigint, number, fixed-width integer and the float16, float32 and float64 domains, including refinements. NaN matches NaN in its domain. A stored zero satisfies positive zero and fails negative zero. An ordinary construction still checks conversions before canonicalization. For example, an exact positive-zero requirement can reject a raw negative-zero input at conversion. The same requirement succeeds when checking a key that already stores canonical positive zero.

Keep all structural requirements. Test the applicable union alternatives or all intersection components. Check every present entry covered by an index signature, each tuple position and the positions of each ordered run. Missing optional members need no check. Descend only into frozen composite children. Preserve [view permissions](composite-interface-shapes.md), extent, order and storage constraints. Never invoke an iterator, look through a retained object or try a user conversion to find a match.

```js
const a = Composite.<{ x: number }>({ x: 2 });
const two: Composite.<{ x: 2 }> = a;
[two === a, Reflect.isAssignable(type Composite.<{ x: number }>,
                                 type Composite.<{ x: 2 }>)].join("/");
// "true/false"
```

At a checked by-value use, start with an independently established shape. A direct literal field of an explicit creation can expose a conflict before evaluation, including through an unannotated `const` initialized by that creation. Use the converted integer when its width is known. If the domain fits but the payload remains unknown, keep a runtime check. The check can throw at that boundary. Generic bounds, type-wide assignability and invariant references keep their existing judgments.

An uncontextualized creation can leave a binding with just the static type `Composite`. For that stored key use `is` to narrow, or apply the requested constructor explicitly. Assigning directly to a narrower type still needs static shape evidence. A value crossing from `any` retains its normal runtime checks.

```js
const key = Composite({ x: 2 });
const checked = Composite.<{ x: 2 }>(key);
checked === key; // true
```

## A direct tag and a stored key

```js
function read<T: type extends uint8>(k: Composite.<{ x: T }>, tag: T) {
  return String(T) + "/" + String(k.x);
}
function read(k, tag) { return "fallback"; }
const match = Composite.<{ x: uint8 }>({ x: 258 });
const miss = Composite.<{ x: uint8 }>({ x: 300 });
const erased: any = read;
[read(match, uint8(2)), read(miss, uint8(2)), erased(miss, uint8(2)),
 erased(Composite({ x: uint16(2) }), uint8(2))].join(",");
// "2/2,fallback,fallback,fallback"
```

The [direct occurrence](dependent-overload-inputs.md) binds a singleton with base `uint8`. The stored 2 matches. The stored 44 and the other width fail for different reasons. Without the fallback a known conflict rejects the checked call and a failed runtime check throws. Explicit `.<uint8>` on the generic declaration requests the whole domain, which accepts 44.

Run this comparison after independent inference and placement. A match that needs the payload admits an applied composite at the exact rank and an ordinary structural view at the structural rank. If the usual comparisons tie, prefer the strictly narrower applied contract only when all differing supplied positions are corresponding by-value composite positions, each differing pair contains a singleton requirement, and the same declaration is at least as specific across them all. Keep other receiving types equal. A tie between `{ x: 2, y: number }` and `{ x: number, y: 2 }` remains ambiguous at `{ x: 2, y: 2 }`.

Retain a runtime choice when unknown contents could decide it. No candidate can use that check to choose a [fresh construction context](contextual-composite-creation.md), change an inferred tag or narrow a borrowed slot. A by-value copy from a reference still requires a live location at the ordinary read. Argument evaluation can invalidate it before dispatch.

When a payload can still decide the call, use the [possible overload results](composite-overload-results.md) for a saved value or an inferred return. A fallback predicate alone cannot narrow another argument.

## Why these choices

[Rust literal patterns](https://doc.rust-lang.org/reference/patterns.html#literal-patterns) test an existing value. [Rust const parameters](https://doc.rust-lang.org/reference/items/generics.html#const-generics) make a value part of an explicitly parameterized item. Neither provides the combination of runtime Type Objects, a heap-wide composite registry and overloaded JavaScript calls. [TypeScript literal inference](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-inference) is a useful guide to completion, with no comparable runtime registry obligation.

### Storage and reflection

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Keep the first creator's type | A correct call may fail after an import. | Rust patterns have no shared first writer. | Cheap lookup, unreliable cross-site assumptions. | The same field can reflect two types. | Reject. Module order becomes observable. |
| Refuse singleton contracts uniformly | Loses even exact tag completion. | Rust usually infers a scalar domain, with separate const inputs. | Stable shapes and no guards. | Safe but cannot express known immutable contents. | Reject. Breaks useful dependent calls. |
| Stamp the requested type on a hit | Previously valid completions can become stale. | Rust shared reads cannot change the declared type. | Invalidates load caches. | A later observer changes the original contract. | Reject. Violates stable reflection. |
| Intern by requested contract | Equal spellings through different views can miss in a Map. | Rust nominal wrappers are intentional new identities. | Duplicates objects and fragments caches. | Separates equivalent frozen data. | Reject. Keys must compose across producers. |
| Reflect every scalar as a singleton | Completion can grow with every payload. | Rust const inputs are explicit. TypeScript literal types erase. | Unbounded type variation at a fixed layout. | Changes bare reflection and supplies no proof about object interiors. | Reject. Ordinary keys would pay for rare views. |
| **Store canonical domains and test selected contents** | Precise views and local failures. | Like a Rust literal pattern with an additional runtime type check. | Cache layout and guard positions by shape pair. Load only required payloads. | Immutable evidence survives sharing and grants no location access. | **Choose.** Cache a payload-dependent answer only with the value or matching guards. |

### Which scalar distinctions survive

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Compare primitive payload alone | One producer can lose a width or brand. | Rust casts across numeric types are explicit. | Small key, unreliable load type. | Allows an unbranded field to stand for a branded one. | Reject. The first producer determines reflection. |
| Use the carrier or annotation identity | Equivalent declarations can produce unrelated keys. | Rust newtypes require a declaration, unrelated to a temporary proof. | Allocation-dependent hashes, weak cache reuse. | A transient literal carrier survives as type evidence. | Reject. Equivalent applications must meet. |
| **Compare canonical payload and stored type** | A missing brand fails at the field. | Rust nominal identity is analogous only for a retained distinction. | Intern type descriptors once and reuse them at lookup. | Retains real domains and opaque object identities without extra reads. | **Choose.** No changes to standalone scalar equality. |

### Checked admission

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Require a type-wide subtype | Correct contents fail after storage. | Rust bounds ask about a type, while patterns can inspect a value. | Single shape test. | Sound but rejects a provable value. | Reject. Erasure would change usability. |
| Admit only literal syntax proved at the use | Adding a helper loses the view. | Rust const contexts restrict evaluation, unlike this value check. | No late guard. | Misses valid runtime proofs without improving borrow safety. | Reject. Refactoring changes admission. |
| Widen the literal to its domain | Completion promises a tag even for 44. | Rust patterns distinguish different payloads. | One type comparison. | Violates direct inference. | Reject. Can select the wrong body. |
| Defer every overlap, including a bare top type | Completion hides missing fields until entry. | Unlike an explicit Rust match, no narrowing is written. | General dynamic inspection at otherwise closed sites. | Discards existing shape and permission errors. | Reject. Explicit checks already express this intent. |
| Try rebuilding or converting inputs | An apparently harmless check can run user code. | Rust conversions require an actual conversion site. | Allocation, effects and unstable call caches. | Can change identity, width or reference timing. | Reject. Reserve conversion for construction. |
| **Guard only unresolved, domain-compatible payloads** | Closed mistakes fail early. Show the checked view on success. | Rust patterns also combine a domain with a value test. | Compile a shape comparison with scalar guards. | Preserves permissions, invariant borrows and liveness. | **Choose.** Retain the existing boundary for erased values. |

### Selection among overloads

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Exclude payload matches or always prefer the broad overload | A matching tag unexpectedly takes the fallback. | Rust patterns test values, with no corresponding overload ranking. | Simple dispatch by type. | Loses the established value proof. | Reject. A redundant broad declaration changes the useful result. |
| Give literals a better rank or count matching leaves | Extra fields can divert a call without making its contract narrower. | Rust match order is explicit. JavaScript declarations here are unordered. | Extra scoring and payload guards. | Can order incomparable requirements or outrank an unrelated position. | Reject. Counts lack a subtype justification. |
| Always leave equal ranks ambiguous | Adding a general case breaks a clear specialization. | Rust exhaustive matching uses explicit arms. | Cheap tie rejection. | Safe but ignores strict containment. | Reject. Requires manual dispatch even for nested domains. |
| **Use ordinary ranks and compare corresponding contracts on a tie** | The narrower applicable view wins. Incomparable cases stay visible. | Rust patterns motivate testing only. The tie uses this proposal's subtype order. | Cache the order of closed contracts and guard payload-dependent choices. | No conversion, borrowed read or speculative inference. | **Choose.** Independent of declaration order. |
