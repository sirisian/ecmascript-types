# Index signatures and property definitions

```js
type Bytes = { [i: uint32]: uint8 };
const raw: any = {};
const bytes: Bytes = raw;
raw["0"] = 7;
Reflect.typeOf(bytes[0]) === uint8; // true
raw["01"] = "label";              // separate key
raw[1] = "bad";                   // TypeError before creating "1"
```

The signature describes possible properties. It neither creates a property nor reserves a reference to it. The first successful covered definition acquires typed storage on the object shared by `bytes` and `raw`.

## Determine the property key once

Apply the ordinary [ToPropertyKey](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-topropertykey) operation where the language already requires it. Both the checker and the runtime use the resulting key. A checker may use an established key without evaluating user code. Keep unknown expressions dynamic.

| Domain | Matching keys | Examples |
| --- | --- | --- |
| `string` | Every String property key | `"0"`, `"01"`, `"-0"` and `"name"` |
| `symbol` | Symbols by identity | Distinct calls to `Symbol("0")` select distinct locations. |
| `uint32` | Canonical unsigned decimal Strings in the full range of `uint32` | `0`, `-0` and `"0"` select `"0"`. `"4294967295"` matches. `"01"`, `"1e2"`, `"-0"` and `"4294967296"` are outside. |
| A union of those domains | Any key matched by at least one alternative | A numeric name and a Symbol can use one shared value type. |

A key is a String or Symbol by the time it is enumerated. The [Array index range](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-object-type) ends at 4,294,967,294. Arrays retain their own indexing, length and storage rules. `"0" is uint32` remains false. Reflection must reject an invalid closed domain just as a declaration does. Defer a generic domain only until it closes.

## Select one value contract

A named member wins within its shape. For a remaining key collect every matching signature and take the conjunction of the value types. Check one produced value. Keep one observation for membership and one conversion context for a fresh literal, typed JSON or Composite construction. A union *inside* a single signature still contributes its value contract only once. An undeclared fresh key fails freshness. An existing object's extra unmatched property is allowed at an ordinary structural boundary.

```js
type Entry = { "0": string, [s: string]: uint8 | string, [i: uint32]: uint8 };
const e: Entry = { 0: "title", 1: 7, note: "text" };
```

`e[0]` uses the named String contract. At `"1"` the value must satisfy both residual signatures, so it becomes a `uint8`. A source signature covers only its own residual keys during subtyping. Check the source's named exceptions separately against every applicable target signature unless the target names them too. In particular `Entry` cannot satisfy `{ [i: uint32]: uint8 }`. Keep the existing matching-domain rule for a source that declares signatures. Seeing a single key match both domains does not make the domains identical.

A declaration of `title` is local to its arm. In `{ title: string } & { [k: string]: uint8 }`, the first arm requires a String and the second checks every enumerable own String key. An own enumerable `title` cannot meet both conditions. An inherited or non-enumerable String `title` can. The single declaration `{ title: string, [k: string]: uint8 }` expressly exempts `title`, so the two spellings have different meanings.

## Read a possible property

A finite read through a signature includes `undefined` unless there is independent evidence that the key is present. Store the result once if a guard needs to establish what was returned. The next read may invoke a getter again.

```js
function first(bytes: Bytes): uint8 {
  const value = bytes[0];
  if (value === undefined) return 0;
  return value;
}

const one: Bytes = { 0: 7 };
const byte: uint8 = one[0];             // supplied by this literal
const empty: Bytes = {};
const absent: uint8 | undefined = empty[0];
empty[0] ??= 7;                         // storage still requires a byte
```

Check every key alternative separately. A named member keeps its own optionality. A finite read of a residual key combines all applicable value constraints before adding the missing outcome. The same rule applies to destructuring. A general unknown read keeps the existing dynamic treatment. A signature only constrains own enumerable properties. Ordinary prototype lookup and hidden properties retain their behavior, so a consumer still has to enforce its receiving contract.

The directly annotated `const` above identifies a fresh ordinary literal. A final, definitely supplied own data property or method acquires typed storage and cannot subsequently be deleted. A directly annotated `let` can use the same evidence within the same execution if lexical analysis proves no reassignment or reference exposure and there is no possible intervening replacement. An effect during the binding's own initialization precedes publication. A later call into external code can change a Script binding. A delayed closure cannot rely on that mutable outer binding.

An explicit `Composite.<Table>({ row: { x: 7 } })` can establish that the result contains `row`. Use the [existing evidence for a proved construction](composite-singletons.md) with a direct data literal, including through an unannotated `const` holding that result. A stored input, an arbitrary returned Table or an unrelated value of the same interned type supplies no such evidence. A callback's result type alone cannot guarantee that `Object.groupBy` created a particular group. Even a constant callback can run zero times.

Do not rely on a possibly shadowed key or an open spread source. A structural member may be inherited and absent from the spread. An ordinary assignment alone may reach an inherited setter. A reference still requires an actual live location of the appropriate backing type. The missing outcome of a read does not widen that location or make `undefined` a valid write.

## Acquire and use storage

1. Retain the resolved domains and named exceptions of each successfully selected structural admission, including nested objects. Keep them private and attached to the ordinary receiving identity. An independent `is`, inferred plain-object view, unsuccessful overload or failed union alternative contributes nothing. An acquired contract survives loss of the variable that introduced it.
2. Check the retained observations immediately before publication. A getter that adds an unchecked matching property or replaces its own indexed accessor can invalidate an admission. Fail without sampling it again. Publish the new obligations together with acquired property backing only after required writes succeed. Ordinary effects and independent completed admissions survive.
3. Follow the actual receiver. An inherited setter can consume an assignment. A Proxy can swallow it or forward it. A forwarding definition on an admitted ordinary target must satisfy that target's rules. In `Reflect.set(base, key, value, receiver)` it is the receiving definition that matters. This rule adds no enumeration or traps to exotic objects.
4. On creation of an enumerable own property or exposure of a hidden one, honor ordinary descriptor refusals first. Combine all applicable acquired obligations, applying the named exceptions of each shape separately. A newly introduced enumerable accessor cannot supply checked data storage. Reject it without calling it. An already present getter may still supply a value during structural admission under the [existing rule](literal-member-contracts.md).
5. Preserve existing backing. An explicit type must respect that backing and be a subtype of the combined creation contract. Otherwise use the combined contract for new storage. Check the supplied value once. An attribute-only exposure keeps existing data as its input. Omitted data on a new descriptor supplies `undefined`. Only an explicit type requests its default.
6. After conversion revalidate the destination descriptor, backing and obligations. This also covers an explicit typed definition whose conversion newly admits the receiver. Preserve independently completed writes. Publish backing only on success. An unsuccessful attempt leaves no new location to borrow.

Hiding established storage leaves it typed. Later writes, deletion and borrowing follow [structural storage contracts](structural-storage-contracts.md). A later view cannot narrow a union-backed location to the type of the current value. Reference admission independently checks target invariance and liveness. Optional named members and the backing of Array elements, views and other exotic receivers have their own rules.

## Typed JSON results

```js
const parsed = JSON.parse.<Bytes>("{}");
const alias: any = parsed;
alias[0] = 3;          // stores a byte
alias[1] = "bad";      // TypeError
```

A typed parse is an explicit construction. For each fresh structural object retain the resolved type of every converted or defaulted field and each index obligation. Publish them when construction of that object succeeds. The parser already holds the key and type of every output property. No further membership walk is needed. This applies recursively to ordinary object results. Array storage and class construction retain their separate rules.

## Design choices

### What does a numeric domain mean?

Rust's [Index](https://doc.rust-lang.org/std/ops/trait.Index.html) and [IndexMut](https://doc.rust-lang.org/std/ops/trait.IndexMut.html) receive an explicitly typed operand. JavaScript reflection can present the property key with no operand history. [TypeScript index signatures](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures) account for numeric keys becoming Strings, but their erased model cannot enforce a persistent runtime obligation. The choices below apply the same criteria to each direction.

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Match only an original typed numeric operand | `o[0]` and `o["0"]` can behave differently at the same location. Spreads hide the original spelling. | Rust gets the typed operand. ECMAScript enumeration returns keys. | Per-write provenance complicates shapes and disappears through ordinary objects. | Allows one alias to bypass another's contract. A reference cannot identify a different location by spelling. | Reject. Existing objects and proxies can supply only keys. |
| Remove `uint32` or treat it as matching nothing | The published sparse example breaks or silently stops checking values. | Rust permits specific index types. JavaScript alone supplies no structural contract. | Simple, but leaves dynamic reads and storage unguarded. | An empty domain cannot enforce the declared sparse constraint. | Reject because the domain is explicitly supported. |
| Convert any numerically parseable name | Completion can attach the same meaning to `"01"`, `"1.0"` and `"1"`. | Rust parsing is explicit. JavaScript preserves these as separate property names. | Parsing every name costs more and careless coercion can run user code. | Confuses distinct storage, named exceptions and reference destinations. | Reject. No second coercion is justified. |
| Reuse ECMAScript array indices | Most examples work, but the last uint32 silently falls outside. | The array rule accounts for length. A Rust map with `u32` keys has no such length sentinel. | Reuses fast element tests. | Omits an expressible key from a structural constraint. | Reject for objects. Keep array length and exotic semantics independent. |
| **Match canonical unsigned decimal names from 0 through 4,294,967,295** | The same property gets the same completions and errors regardless of syntax. Padded names remain distinct. | Rust's explicit domain motivates covering every value. JavaScript determines the actual key. | Use cached index information and one upper-end check or a bounded digit test. No public shape change. | Use the converted key once. Preserve named exceptions, intersect all matching residual constraints and retain the actual backing and lifetime. | **Choose.** The full domain matches the written type and leaves array length untouched. |

### Which contract applies when domains overlap?

| Direction | Editing and wrong guesses | Prior art and limits | Production cost | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| First match, last match or most specific | Reordering can change the suggested type. Equal domains tie. | Rust resolves one index implementation. JavaScript permits several structural views. | Cheap dispatch, but order enters cache identity. | One admitted path could observe a value violating another. | Reject because no order satisfies both promises. |
| Require every named property to satisfy all signatures and ban conflicting overlaps | Clear uniform suggestions, but the useful `Entry` declaration and empty dictionaries fail. | TypeScript constrains named fields. Rust maps have one uniform value type. | A uniform store cache is simple. | Drops the proposal's named exceptions and valid objects with no overlapping keys. | Reject as more restrictive than structural membership. |
| Read the union or convert separately | Completion offers values some consumers cannot receive. Conversion can repeat effects. | A Rust enum carries a tag. One JS property holds a single value. | Extra dispatch and potentially repeated reads. | Aliases and references cannot observe two representations at one location. | Reject because a successful check would prove too little. |
| **Named precedence in each shape, then all applicable constraints** | Completion explains the one storable type. An impossible overlap fails on use. | Rust's single location is a useful comparison. The conjunction comes from the proposal's intersection types. | Cache by shape, domain set and key class. Reuse one observation and one conversion. | Preserve every admitted path and check source exceptions against the target. A new location gets one backing type. | **Choose.** The same decision works for declaration checking, reflection and runtime operations. |

### When can object intersections merge?

In an all-object intersection with signatures, first discard only structurally identical operands. Known fields alone say nothing about additional keys. For example, `{ a: uint8 } & { [k: string]: uint8 }` still constrains future property definitions. Merge when every named property covered by another arm's residual signature has the same structural type as that signature's value. Otherwise retain the ordered intersection. That decision also applies to optional fields and Symbols. It leaves the [existing deferral for typed JSON with an intersection target](serialization.md) in place.

| Direction | Editing and wrong guesses | Prior art and limits | Production cost | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Merge all names and signatures, or drop a signature already satisfied by known fields | Simple completion, but a suggested String can violate another arm and a new key can escape checking. | Rust structs have a fixed field set. Their declared fields suffice where JS keys can grow. | One shape and one lookup lose required guards. | An alias could create storage that fails an admitted arm. | Reject because it widens the intersection. |
| Intersect the field unconditionally or reject the declaration | The editor rules out even a valid inherited String. | Rust field constraints apply to a concrete place. JS enumerability can change independently. | One fixed field guard. | Converts an own-key condition into a restriction on every lookup and can misreport `never`. | Reject because it removes valid values. |
| Keep every indexed intersection separate | Displays redundant arms even for identical field contracts. | Multiple Rust bounds can remain explicit, but they lack JS reflection of a merged object type. | Repeated shape checks for otherwise equivalent arms. | Preserves residual constraints but changes existing identity and object construction even for simple matches. | Reject because identical contracts can safely share the shape. |
| Add per-signature exceptions to the reflected object record | A single shape would need new syntax or metadata to explain its conditional fields. | Rust field visibility has no per-instance descriptor analogue. | A cache can guard the extra sets but type interning and reflection need them too. | Could preserve the contracts and one location if every reconstruction retained the sets. | Reject because the current object node would lose required facts on a round trip. |
| **Retain separate arms for different contracts on the same key** | Show the conditional check on the named field. Ordinary equal contracts still have one object type. | Rust bounds illustrate conjunction. JS adds a test of property ownership and enumerability. | Compare keys and types at canonicalization. Reuse the normal object path where it suffices and the existing intersection checks elsewhere. | Preserves the named lookup and the other arm's storage constraint independently. Neither grants a reference to an absent key. | **Choose.** The existing reflected intersection expresses both contracts and preserves operand order independence of type identity. |

### What can an editor assume about a read?

| Direction | Editing and wrong guesses | Prior art and limits | Production cost | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Always show the value type | A useful missing check looks impossible and an unguarded assignment can fail late. | Rust map indexing can panic on absence. Ordinary JS lookup can return `undefined`. | Cheap but makes incorrect branch elimination tempting. | A signature cannot prove presence or identify a live location. | Reject because sparse lookup needs a missing case. |
| Make all reads dynamic | Preserves guards but loses completions and useful errors even on incompatible finite reads. | JS permits dynamic lookup. Rust retains the element type through `get`. | Requires more checks at consumers. | Throws away established value constraints. | Reject for known keys. |
| Throw or insert a default on lookup | Reading an empty map either throws or mutates it. | Rust indexing and entry APIs make those behaviors distinct. JS inherited lookup matters. | Changes read ICs, potentially allocates and mutates shapes. | Changes key presence and may create unexpected borrow targets. | Reject because a read has no insertion authority. |
| Always include `undefined` | Every safe literal method call needs an unnecessary guard. | [TypeScript's unchecked index option](https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html) models absence. Its erased types cannot enforce non-deletion. | Simple checker, redundant guards for proven properties. | Safe for missing keys but loses independent presence evidence. | Reject as unconditional. |
| Trust only a direct ordinary `const` literal | Changing an unassigned `let` to `const` fixes an avoidable error. A frozen child needs a guard even when written in full. | Rust can carry facts about an initialized place. A JS binding and the object it holds have separate stability conditions. | Removes some analysis but loses reusable lexical and construction evidence. | Sound for that subset. Discards independently established presence for immutable results. | Reject. It loses precision even for an explicit frozen construction. |
| Use any initializer, structural spread or expected callback result | Gives confident completions for a replaced object, an inherited key omitted from a spread or a group that never formed. | Rust's collections still distinguish key presence from the type of inserted values. JavaScript adds mutation through aliases. | Speculation needs invalidation on writes and changes in source shape. | An initializer need not supply this object or this location at the read. | Reject because the claimed key can be absent. |
| **Add the missing outcome unless presence is established independently** | Editors recommend `??`, a guarded local, or a direct call on a supplied method. A byte write still requires a byte. | [Rust HashMap.get](https://doc.rust-lang.org/std/collections/struct.HashMap.html#method.get) exposes an optional result. JS can store `undefined` itself, so the value alone need not identify absence. | Static evidence on the literal avoids object shape changes. Keep normal lookup and receiving checks. | Keeps reads, location backing and reference validity separate. | **Choose.** Preserve precise present reads without using an index signature as proof. |

### When does a future key acquire backing?

| Direction | Completion and wrong guesses | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Check current members only and wait for another receiving boundary | A correct-looking insertion succeeds, then an unrelated consumer fails. | An ordinary JS object allows it. Rust maps constrain insertion. | Cheap insertion, more guards on consumers. | No reliable backing for a later borrow. Conflicts with the `StringMap` store example. | Reject as a general policy for explicit admission. |
| Check only writes through the typed expression | Editor feedback works locally. The same operation through an alias behaves differently. | Rust mutable access restricts competing writes. JS aliases and reflection remain live. | Simple typed call sites, but no usable guarantee for a shared storage cache. | Another alias can create the very slot later relied on. | Reject. A preexisting backing contract must still hold. |
| Seal, copy or wrap the receiver | Populating an empty dictionary breaks or changes object identity and visible operations. | Rust ownership can control representation. JavaScript structural crossing preserves identity. | Shape transitions, allocations or extra traps disturb inline caches. | Changes observable identity and can separate reference targets. | Reject. The sparse dictionary must permit insertion. |
| **Retain acquired domains privately and guard actual creation** | Typed writes and later aliases agree. Editors can explain the matching value type and the actual key. | [Rust HashMap insertion](https://doc.rust-lang.org/std/collections/struct.HashMap.html#method.insert) constrains inserted values. JavaScript also needs descriptor and receiver semantics. | Share immutable domain data. Guard a creation or enumerability transition with receiver shape and contract identity. Keep established store caches. | Use only successful explicit acquisition. Respect named exceptions and existing backing. Validate the actual destination once, preserve effects and recheck liveness before a borrow. | **Choose.** Restrict the obligation to covered own enumerable properties. Keep unacquired inferred views and `is` probes free of storage changes. |

### Which definitions can enter the domain?

| Direction | Editing and wrong guesses | Prior art and limits | Production cost | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Check every attempt at the start of Set | A valid inherited setter can fail and the error names the wrong receiver. | Rust assignments usually have a known place. ECMAScript Set can redirect writes. | Repeats lookup and makes setters observable during a guard. | Can stamp a missing location or ignore the actual destination. | Reject because the receiver remains unresolved. |
| Trust every successful descriptor or sample a new getter once | A later read can contradict the editor's promise. A definition unexpectedly runs a getter. | A Rust map stores a value. A JavaScript accessor can compute a different value on each call. | Fast installation at the cost of extra read guards and user effects. | One sample supplies no durable backing or borrow evidence. | Reject because it permits unchecked definitions. |
| Reject all reflection, hidden properties or narrower explicit types | Ordinary reflection and safe hidden bookkeeping break. | Rust typed places permit compatible stores. ECMAScript exposes descriptor attributes. | Cheap conservative refusal, no use of existing descriptor caches. | Safe definitions fail, including those outside the domain. | Reject because storage is already checkable. |
| **Check actual data definitions and exposure after ordinary refusal checks** | A failed insertion leaves no property. An independent nested write remains visible. | Rust's typed insertion supplies the storage analogy. ECMAScript supplies receiver and descriptor ordering. | Guard receiver shape and contract identity, validate after effectful conversion and reuse the typed store path. | Reject newly exposed unchecked accessors. Respect narrower backing and the independent reference checks. | **Choose.** No speculative setter, getter or Proxy replay. |

### When does typed parsing establish object storage?

| Direction | Editing and wrong guesses | Prior art and limits | Production cost | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Only check the parsed text | A typed result tolerates bad writes until an unrelated later check. | Rust typed containers retain their element type after construction. Ordinary JavaScript parsing carries no schema. | No metadata, but a consumer must recheck every time. | Leaves both existing properties and later references without backing. | Reject because the explicit schema already determined the contract. |
| Recheck the whole result at return | A validation callback can run twice and change the result. | Rust construction has no corresponding JS getter or conversion hook. | Another graph traversal and extra dispatch. | Can publish a different observation from the one converted. | Reject because repeated effects are observable. |
| **Retain the contracts as each fresh object is built** | Completion and writes agree, even for an empty result or an untyped alias. | Like construction of a Rust typed map, but with JS property attributes and aliases. | Build typed shapes from the schema and observed keys in one pass. | One conversion per value. Establish backing only for present fields and preserve domain obligations for later definitions. | **Choose.** This keeps ordinary untyped parsing unchanged. |
