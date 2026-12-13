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

- [Rust `Iterator::collect`](https://doc.rust-lang.org/std/iter/trait.Iterator.html#method.collect) demonstrates inference from an expected collection type and explicit type arguments when needed. It creates a new collection. It provides no model for changing an existing frozen key.
- [TypeScript contextual typing](https://www.typescriptlang.org/docs/handbook/type-inference.html#contextual-typing) illustrates how the position supplies information to an expression. Here the effect is observable in arithmetic, reflection and equality.
