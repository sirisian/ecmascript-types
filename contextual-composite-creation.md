# Contextual composite creation

A caller can supply the shape of a new key. Two calls with the same apparent source can intern different keys because their fields have different types. Code that needs one identity across callers can save the specialized constructor.

```js
interface Entry { id: uint64; page?: uint8 = 0; }
type Key = Composite.<Entry>;
const make = Composite;
const fixed = Composite.<Entry>;

const a: Key = make({ id: 9007199254740993 });
const b: Key | null = Composite({ id: 9007199254740993 });
const c = fixed({ id: 9007199254740993, page: 0 });
const raw = Composite({ id: 9007199254740993 });

a === b && b === c;              // true
String(a.id);                    // "9007199254740993"
String(raw.id);                  // "9007199254740992"
```

The type of `a` offers readonly `id` and `page` in completion. A tool can show the inferred application at the call and offer `Composite.<Entry>` when making it explicit. Moving the expression to a new unannotated binding removes the context. A later use of that binding cannot restore the low bit, add a default or change an interned key.

## Selecting a shape

1. A written type argument or a previously specialized Type Object fixes the application. Check the result at the receiving boundary as usual.
2. For a bare call, resolve the family function in its lexical scope. Parentheses and chains of unannotated, immutable, by-value `const` aliases preserve this origin. Follow each initializer in its declaration scope. A shadow, a mutable or `ref` alias, a property read or a dynamically resolved name provides no proof.
3. Use the context already supplied to this call. An annotation, assignment, return position or selected parameter can supply one, including a typed collection's key parameter. The ordinary contextual rules determine which subexpressions produce the result. A caller cannot reach across an unannotated function body to specialize a hidden call.
4. From the expected type's alternatives, discard only those proved disjoint from top `Composite`. The remaining alternatives must supply at least one applied composite and must all have the same construction under `SameTypeStructural`. This includes widths, member types and defaults. Use the applied frozen shape, so two interface names can agree. A type parameter within a selected shape is instantiated in the current activation. A bare unknown type parameter supplies no shape.
5. Otherwise the intrinsic call has Static Type `Composite`. Its untyped result still has concrete contents. If the receiving position requires a more specific contract, the ordinary check can reject the call. A diagnostic should suggest writing the application at the call. Do not choose an overload by constructing trial keys.

| Expected result | Decision | Consequence |
|---|---|---|
| `Key`, `Key \| null` or `null \| Key` | `Entry` | `null` cannot receive a composite. |
| Two names for the same frozen shape | One construction | Reordering or expanding aliases preserves identity. |
| `Composite.<{x: uint8}> \| Composite.<{x: uint16}>` | No choice | Even `{x: 1}` would produce distinct keys. |
| `Composite.<{x?: uint8 = 3}> \| Composite.<{x?: uint8 = 4}>` | No choice | The same omission could produce two different keys. |
| Top `Composite`, `any` or no context | No choice | Numeric fields without their own context use Number. |
| Two unselected parameter contracts | No choice | An argument's field names cannot decide the surrounding call. |

## Which overload can supply the shape?

```js
type Small = Composite.<{ x: uint8 }>;
type Wide = Composite.<{ x: uint16 }>;

function read(k: Small, tag: string) { return String(k.x); }
function read(k: Wide, tag: boolean) { return String(k.x); }

read(Composite({ x: 300 }), "ok");       // "44"
read(tag: true, k: Composite({ x: 300 })); // "300"
```

The tag rules out one declaration before the key's width is known. An editor can show the surviving parameter and complete `x` at that width, even when the tag appears later in the source. Changing the second tag declaration to `string` leaves both widths possible. The first call then fails. Write `Composite.<{ x: uint8 }>` to choose the small key. Adding a broad fallback that accepts the ordinary key can instead make the unannotated call succeed with a Number field.

1. Set aside the shapes of **all** fresh bare creations in argument result positions. A known intrinsic produces a composite by value. Keep a possibly replaced callee's result open. Stored keys, explicit applications and independent branches keep their types.
2. Use ordinary argument placement and declared result compatibility to eliminate impossible signatures. Count, names, default availability, reference mode and invariant location types can matter. Keep every possible conversion, uncertain input, generic binding and applicable fallback. A literal that cannot enter a numeric domain can eliminate it. A better numeric rank cannot. A body-inferred return supplies no evidence.
3. Require one remaining declaration and a determined by-value destination for the creation. Project the effective tuple position or homogeneous rest element where known. Apply the shape rule above. An enclosing activation can supply a type argument. The call cannot infer a type argument from the shape it is about to supply.
4. When the complete call is known, check the proposed contexts against the original group and require the same winner. Discard all tentative results on failure and check the ordinary call. When dispatch still depends on runtime values, keep only established construction contexts. The call still has to succeed with its actual arguments.

A copied field reads a live reference when the expression runs. A reference passed to another parameter is still checked at its own boundary, even when an intervening argument invalidates it. Establishing a context never evaluates a getter, predicate, default, constructor or iterator.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and reference liveness | Other effects and decision |
|---|---|---|---|---|---|
| Always require an application in overloads | Moving a call into a group loses completion even with a unique tag. | Rust permits explicit type arguments to `collect` and also uses a known result. | One fixed shape and no extra checking pass. | Preserves identity and read order. | Reject as a general rule. Keep explicit application as the escape hatch. |
| Pick the first candidate or rank the other arguments | Completion can change on reordering or adding a worse match. A guess may silently wrap a field. | C# compares applicable members. Rust has no ordinary overload list of this kind. | Cheap metadata lookup, unstable key shapes after reordering. | Partial ranks can disagree with complete placement, including reference modes. | Reject both shortcuts. A weaker candidate may still accept the ordinary key. |
| Construct and compare a key for each candidate | Multiple plausible results leave the programmer guessing which one escaped. | Rust inference and C# applicability checks do not execute the argument per candidate. | Repeats conversion, registry work and shape transitions. | Repeated reads, effects or invalidations can change the result. | Reject. Even pure hypothetical shapes would let a declaration supply its own evidence. |
| Share a shape among unresolved declarations | More completion when types look identical, but a new arm may change defaults or placement. | Rust can constrain a shared inference variable. These declarations have independent parameter maps. | Requires comparing every surviving placement, mode and closed shape. | Equal field lists alone prove neither a common construction nor a common read point. | Reject for ordinary overloads. Keep separate rules for an already established abstract API. |
| Prove a unique declaration, then check the complete call | A tag, name or count can restore precise completion. Competing widths need an explicit choice. | C# parameter correspondence and Rust result inference each cover part of the judgment. Neither models interning here. | Reuse the placement check and guard a single construction shape at the call site. No per-candidate runtime allocation. | Preserves identity, evaluation order and deferred reference checks. | **Adopt.** Ordinary resolution retains the final choice. |

### What can a spread establish?

`read(Composite({ x: 300 }), ...["ok"])` has no established tag. The array's iterator can yield a Boolean. An immutable `Composite.<[string]>` sequence can establish the string position. In `read(...[Composite({ x: 300 })], tag: "ok")` the final written tag supplies the evidence. The fresh element can receive the small shape, and the iterator still controls which value reaches the call. A later named spread can replace an earlier tag. Every written initializer still runs once.

A [binding from the declared result](dependent-overload-inputs.md#using-the-result-to-type-a-key) survives an unknown spread. Substitute it only at independently determined construction sites. For example, the final label below excludes the Boolean declaration even though the iterator's contributions are unknown.

```js
function read<T: type extends uint8>(key: Composite.<{ x: T }>, label: string): T {
  return key.x;
}
function read(key: Composite.<{ x: uint16 }>, label: boolean): uint8 { return 9; }

const x: uint8 = read(...[Composite({ x: 300 })], label: "ok");
String(x); // "44"
```

The fresh array element receives the `uint8` field context. An iterator yielding a different key still supplies that other key to dispatch. Moving `"ok"` inside the array loses the independent discriminator because both declared results are `uint8`. A label before a later unknown spread can also be overwritten.

The same rule applies to a [nested declared result](dependent-overload-inputs.md#matching-a-nested-declared-result). Here the full result type fixes `T`, and only the final label distinguishes the declarations.

```js
function keep<T: type extends uint8>(key: Composite.<{ x: T }>, label: string): Composite.<{ x: T }> {
  return key;
}
function keep(key: Composite.<{ x: uint16 }>, label: boolean): Composite.<{ x: uint8 }> {
  return Composite.<{ x: uint8 }>({ x: 9 });
}

const y: Composite.<{ x: uint8 }> = keep(...[Composite({ x: 300 })], label: "ok");
String(y.x); // "44"
```

If a replacement iterator yields a byte key containing 19 instead, the body receives that key and `y.x` is 19. Typing the array element determines how the source key is constructed. It makes no prediction about the iterator.

For two fresh calls, resolve each callee at its own position. A getter in the first can replace the global `Composite` before the second lookup. In that case the second call's apparent spelling cannot rule out a Boolean receiver. Capturing the intrinsic in an immutable local before that getter preserves its identity.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and reference liveness | Other effects and decision |
|---|---|---|---|---|---|
| Trust mutable storage and literal properties | Attractive completion until a hook changes the kind, count or values of contributions. | A Rust array has a fixed extent. A JavaScript iterator can be replaced and an object can spread positionally. | Would need prototype and iterator guards before earlier arguments run. | A premature lookup can change effects and reference validity. | Reject. The source layout cannot select an overload. |
| Remove all contexts around spreads | Adding an unrelated spread needlessly loses a known width. | Rust can use a known item type independently of an iterator's length. | Simple, but discards a stable construction site. | Safe yet loses existing fresh-source correspondence. | Reject. A later fixed tag can still be decisive. |
| Separate established contributions from potential source positions | Completion follows immutable positions and independent written inputs. Uncertain tags require an application. | Rust separates iteration from construction. JavaScript additionally supports named overwrites and dynamic hooks. | Keep the construction shape independent of the iterator's inline cache. | No early reads. Actual routing, argument admission and liveness still apply. | **Adopt.** A written positional must fit somewhere even if names can move its destination. |

## What runs

Evaluate the callee once. Only the actual intrinsic uses the inferred construction context. A replacement receives its ordinary arguments. If an argument later replaces the global function, the call already holds the original. This is also the point at which an engine can guard a specialized call site.

For a typed creation, evaluate the arguments once in source order. Offer the first positional source its shape, following the ordinary fresh spread rules where the source position is determined. Do not skip the actual iterator, extra arguments, reference checks or positional argument validation. A fresh literal passes member contexts down through its data definitions. Named fields precede index signatures. A typed own property checks its own initializer first. A nested `Composite` call can receive the expected composite member type. Follow the selected branch of a conditional and the final operand of a comma expression. Tests and prefixes still run.

Read literal operands and eligible numeric constants at the member type. In `Composite({x: 300})` with an expected `Composite.<{x: uint8}>`, conversion yields `44`. In `{(x: uint8): 300}` the property itself declares a checked initializer, which rejects `300`. A stored Number, the value read from a location or the result of a getter already has a representation. Convert that value once. Never replay a getter to obtain digits.

```js
type K = Composite.<{ x: uint8 }>;
let a: [].<uint8> = [9];
let ref r = a[0];
const key: K = Composite({ x: r }, a.reserve(64));
key.x; // 9
```

The first argument copied a value while the reference was live. Replacing `x: r` with `get x() { return r; }` delays that read until construction, after the later argument invalidated the location. The getter then throws. The key retains no reference.

Apply [typed construction](composites.md#typed-composites) to the resulting source. For ordinary data, perform the member conversions, presence checks and default fill before interning. For an existing composite, check its frozen view. Preserve its identity, omissions, additional keys and widths. Never rebuild it to match an expectation.

## Which creation boundary should own the shape?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and reference liveness | Other effects and decision |
|---|---|---|---|---|---|
| Require an explicit application everywhere | The width is visible, but every typed key argument repeats its declaration. Missing it gives an error or a lookup miss. | Rust permits an explicit `collect::<Vec<_>>()`, but also uses an expected result. | A fixed target gives a straightforward allocation and interning path. | No late changes to identity. Ordinary reference reads suffice. | Reject as the only spelling. Keep it for callers that need context independence. |
| Derive a target from the source's fields or runtime values | Completion can offer observed names. The same small integer fits multiple widths and tells the user nothing about defaults. | TypeScript infers object types from initializers. Rust field syntax uses a declared struct. Neither recovers a chosen key domain from an integer's magnitude. | Value-dependent inference adds shape and numeric guards and can make a lookup site polymorphic. | A preliminary inspection risks extra getter reads or a different lifetime for a reference. A source cannot reveal absent defaults. | Reject. A change in input values could change the key domain. |
| Convert or re-intern after a consumer sees the result | Omitting the application looks harmless until the same key stops comparing equal. Completion could promise fields the value lacks. | Rust can explicitly collect into another container. It does not rewrite an existing shared key at a use. | A second traversal and registry lookup add work, and one source can acquire multiple identities. | Rounding is irreversible. Replaying a getter or reading a location later can change the answer or invalidate it. | Reject. This conflicts with frozen identity and the existing view check. |
| Use a unique expected construction at the call | Completion uses the declared members. Explicit application pins identity when moving code. | Rust `collect` uses a return expectation. TypeScript contextual typing propagates into fresh expressions. Neither defines interning. | A guarded callee and closed target can share the explicit path and its shape and width feedback. | One source evaluation, ordinary liveness checks and one interning decision. Existing values keep their identity. | **Adopt.** This supports typed collections without adding a new method or spelling. |

## How much evidence is enough?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and reference liveness | Other effects and decision |
|---|---|---|---|---|---|
| Require one syntactic application, reject all unions | Even a nullable result loses useful completion and needs a redundant annotation. | Rust `Option` generally needs an explicit constructor. A JavaScript union does not add a wrapper. | Cheap syntax check and fixed shape. | Safe, but rejects a shape with provably disjoint alternatives. No extra reads. | Reject. Adding `null` would change a successful creation. |
| Choose the first, narrowest or best-fitting arm | A plausible guess can silently wrap `300` or select the wrong optional default. | Rust uses type constraints. TypeScript's contextual object checking does not select an interned runtime width. | A fixed order is cheap. Value testing adds branches and potentially repeated inspection. | Source order cannot distinguish equal unions. Trying candidates can observe effects or a stale reference twice. | Reject. An explicit application resolves real ambiguity. |
| Compare accepted value sets only | Completion may agree on names while omitting which defaults will run. | Rust type aliases may name the same type. Structural admission here is weaker than construction identity. | A subtype cache does not establish equal construction metadata. | Compatible frozen views may build different keys for the same omitted member. No read can recover that distinction. | Reject. The caller needs one construction. |
| Discard proven disjoint arms and require identical remaining constructions | Completion stays stable through nullable unions and aliases. Competing defaults require an explicit choice. | Rust's expected type must constrain the result sufficiently. The disjointness test comes from this proposal. | Pure type comparisons can use canonical records. No per-value search or additional shape feedback. | Independent of arm order, without source observations or speculative reference reads. | **Adopt.** Use the existing overlap and structural identity judgments. |

## Which calls qualify?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and reference liveness | Other effects and decision |
|---|---|---|---|---|---|
| Recognize the spelling alone | A local function named `Composite` unexpectedly receives typed values. Renaming it changes behavior. | Rust resolves bindings before inference. JavaScript globals can be replaced. | A name test is cheap but cannot establish the call target for an inline cache. | Changes an unrelated function's arguments and can bypass an ordinary boundary. | Reject. Even a genuine global needs a check of the captured callee. |
| Only allow the direct, proven intrinsic | Simple to teach, but extracting a constant alias loses completion and can change key identity. | A Rust function item can be passed around, though its generic parameters have different binding rules. | One callee guard with a stable target. | Correct for direct uses and does not move reference reads. | Reject as too restrictive. A stable alias carries the same evidence. |
| Use the runtime identity of any indirect callee | A property or mutable variable could silently change arithmetic without supplying reliable completion. | Rust function pointers have a fixed signature. JavaScript property reads may execute user code. | Requires dynamic dispatch at polymorphic sites and a fallback representation for arguments. | Inferring from an extra property read would alter effects. A single read still cannot supply a static result contract. | Reject. Store a specialized Type Object when passing a constructor through a dynamic path. |
| Follow immutable lexical aliases and guard the actual callee | A rename preserves completion. A wrong guess about a shadow or mutable alias has ordinary call semantics. | Rust lexical name resolution is a useful model. The runtime identity guard is specific to a replaceable JavaScript intrinsic. | A guard on the captured function and the selected shape can share an inline cache with explicit creation. | No lookup replay, reference capture or change in argument order. | **Adopt.** Keep the specialization local to the creation expression. |

## Prior art

- [C# overload resolution](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/expressions#1264-overload-resolution) separates parameter correspondence and applicability from comparing the better member. The composite creation judgment uses only independent exclusions before checking the complete call.
- [Rust `Iterator::collect`](https://doc.rust-lang.org/std/iter/trait.Iterator.html#method.collect) demonstrates inference from an expected collection type and explicit type arguments when needed. It creates a new collection. It provides no model for changing an existing frozen key.
- [TypeScript contextual typing](https://www.typescriptlang.org/docs/handbook/type-inference.html#contextual-typing) illustrates how the position supplies information to an expression. Here the effect is observable in arithmetic, reflection and equality.
