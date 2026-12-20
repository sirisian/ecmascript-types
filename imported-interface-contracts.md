# Imported interface checking

An imported interface retains its declaration, generic parameter list, member contract and declaration context. A renamed import or re-export denotes the same interface. The importer supplies written arguments in its own scope; defaults and constraints belong to the interface's source scope. Importing does not turn a generic interface into an unknown type or move its helper functions into the consumer.

[Runtime interface application contexts](interface-application-contexts.md) applies the same source-context rule to evaluated Type Objects, including omitted defaults, namespace access and expression applications.

```js
// dep
export interface Has<T: type> { get(): T; }
export class E implements Has.<E> { get(): E { return this; } }

// main
import { Has, E } from "dep";
function choose<T: type>(): string { return "base"; }
function choose<const V extends Has.<V>>(): string { return "case"; }
choose.<E>(); // "case"
```

A class with `implements Has.<Bad>` and `get(): string` fails declaration verification even if nobody constructs or references the class. The constructor's body is not executed to establish that failure.

An unresolved import at parse time is not evidence that the name cannot denote a generic constructor. Resolve the import and repeat the dependent check. A known non-constructor remains invalid. A declaration failure available from the resolved graph is reported before module bodies run; a check requiring evaluation keeps the existing per-module pre-body boundary and unavailable-input rules.

## An imported class at a by-value boundary

Suppose one module exports `class E implements Has.<E>` with a public method `get(): E`. Another module exports an independent interface `Other<T: type> { get(): T; }`. The following checks make different demands.

| Use in the importing module | Result | Evidence |
| --- | --- | --- |
| `const v: Other.<E> = new E();` | Accepted | The public method supplies the result required for the value. |
| `Reflect.isAssignable(E, Other.<E>)` | `false` | The class declares a relationship to `Has.<E>` only. |
| `let e: E = new E(); let ref r: Other.<E> = e;` | Rejected | A structural member match confers no right to store a different implementor through a reference. |
| `class D extends E {}` followed by `const v: Other.<D> = new D();` | Rejected | The inherited method promises `E`. It cannot promise the more specific `D`. |

Complete the identities in the public method contract using the exporting class's environment at the same boundary as the class itself. Importing a namespace or first loading either module through another entry must give the same result. No constructor or method runs to prove this. The value still undergoes the ordinary receiving operation.

If a local subclass extends an imported class, the member list available before linking can be incomplete. When a receiving check needs the base declaration, keep that check pending through linking. This applies to an initializer, an argument and a returned value. A missing or incompatible member in the linked contract still fails before either body runs. An unrelated import leaves a fully local error at its original boundary.

### Choosing the comparison

| Direction | Ergonomics and wrong guesses | Prior art | Production cost | Correctness and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Require a declared implementation for every use | Completion hides compatible public members when an interface moves into a module. | Rust traits require implementations, but this proposal also admits structural values. | A nominal lookup suffices. | Rejects valid by-value reception. | Reject. The local and imported forms must agree. |
| Treat matching members as the same interface everywhere | A plausible completion could allow unsafe writes through a reference. | TypeScript's structural compatibility does not model the proposal's writable locations or reflection. Rust keeps trait identities distinct. | Pollutes nominal caches with shape-dependent evidence. | Loses bounds, specialization identity and storage invariance. | Reject. A value check cannot establish those facts. |
| Resolve producer members by name in the importer | Adding a local class can silently redirect a result type. | Rust imports preserve the target item. | Adds repeated consumer lookups and context-dependent cache entries. | Substitutes unrelated declarations and may use unavailable bindings. | Reject. Names do not establish family identity. |
| Complete producer member descriptions and test the receiving position | Completion follows the declared result. A wrong result fails before a call. | Rust illustrates resolved item identity. Structural receipt adds a second, narrower judgment. | Share the existing walk for the instance and its contracts. No extra receiver shapes or inline-cache cases. | Preserves family identity, runtime admission and reference checks. | **Recommend.** Keep this independent of [declared refinement](nominal-interface-refinement.md). |

## Symbol keys across modules

```js
// dep
export const k = Symbol("m");
export interface View { [k](): string; }
export interface Alt  { [k](): string; }
export class Box<T: type> implements View {}

// main
import { Box, Alt, k as get } from "dep";
partial class Box { [get](): string { return "ok"; } }
const b: Alt = new Box.<uint8>();
if (b[get]() !== "ok") throw new Error("dispatch");
```

The class promises `View`. Its public method supplies `Alt` at this by-value boundary. Removing the partial leaves the promise and removes the evidence for `Alt`. The same reasoning applies if the promise is optional. A static method, a protected method and a partial restricted to `Box.<string>` cannot supply the missing public instance method of `Box.<uint8>`.

A [computed interface key](symbol-binding-identity.md#imported-keys-in-interface-declarations) keeps its binding origin. Complete each contribution in its own environment, including a partial from a dependency. Check inherited contributions at the actual base arguments. Preserve independent errors while a key is pending. For example, if `Alt` also requires `size(): number` and `Box` lacks it, the missing String key can be diagnosed at link time. Complete the dependent comparison before entry with the actual Symbol, member kind, result, parameter modes and write permissions. This leaves registration order, nominal relationships and reference lifetimes unchanged.

| Direction | Editor behavior and wrong guesses | Prior art and limits | Engine, shapes and caches | Type and reference safety | Decision |
| --- | --- | --- | --- | --- | --- |
| Count the first interface's promise as a definition | Completion offers an unimplemented method through `Alt`. | Rust requires implementations for non-default trait items. JS also has optional members. | A promised method provides no callable slot for an inline cache. | Accepts missing implementations and can hide a wrong mode. | Reject because the promise alone cannot supply the method. |
| Compare incomplete shapes at link time and reject missing keys | Moving the same method to a sibling module breaks the assignment. | Rust resolves imported items before checking. JS values can become available later. | Cheap comparison loses valid stable-key optimizations. | Treats an unsettled contribution as absent. | Reject because extraction changes admission. |
| Delay the entire assignment or treat matching shapes as nominally equal | A known typo surfaces late, or an editor offers writes that are unsafe through an alias. | Rust trait identity is nominal. Structural receipt here is narrower than general substitutability. | Needs broad invalidation or dynamic checking. | Can delay an independent failure or widen a writable reference. | Reject both consequences. |
| **Keep the unsettled comparison and complete each owner's keys** | Suggest actual public members. Diagnose a known missing sibling immediately. | [Rust trait implementations](https://doc.rust-lang.org/reference/items/implementations.html) motivate checking real items. JS adds identity at module evaluation. | Retain the contribution and application. Cache the completed shape per environment with the real key. | Excludes promises and checks every relevant contract without extending a borrow. | **Choose this.** Resolve only applicable contributions and preserve by-value receipt. |

## Requirements and directions

A valid solution preserves declaration identity, generic parameter names and ordering, source-scoped defaults and constraints, independently checked member contracts, ordinary module order and the distinction between a Type Object's value type and the type it denotes. It grants no initialization, reference permission or liveness proof.

| Direction | Ergonomics and autocomplete | Prior art, including Rust | Real-engine performance | Correctness and liveness | Other / decision |
|---|---|---|---|---|---|
| Reject an unresolved imported constructor at parse | Valid imported code fails before its declaration can be inspected; completion cannot reliably expose the imported parameters | Rust imports denote existing items, so moving the path through an import does not erase its genericity | Cheap early rejection, but rejects valid programs | Confuses unavailable evidence with a negative judgment; does not solve unused invalid declarations | Reject |
| Leave imports unknown and check only an eventual value use | Advertised interface contracts become unreliable; an unused invalid implementation is silently accepted | Rust trait implementations must supply their required items, rather than relying on eventual use to discover an omitted item | Avoids declaration work but moves avoidable checks into execution and loses optimization facts | Violates declaration verification; cannot establish reference capabilities | Reject |
| Rebuild foreign declarations using consumer bindings or compare only spellings/shapes | Same-named local helpers can change an imported contract; wrong guesses can silently change accepted types | Unlike source item identity and lexical resolution in Rust; structural membership is a different relation here | Repeated member walks and consumer-dependent cache entries; shape-based fallback adds unnecessary representation dependencies | Conflates distinct declarations or contexts and can admit invalid implementations; no liveness proof follows | Reject |
| Execute a dependency early to obtain all missing contracts | Makes checking effects and failure order depend on imports and cycles | Rust's compile-time item model does not justify early execution of JavaScript module bodies | Adds observable execution and initialization dependencies; unsuitable as a pure checking cache | Violates module order and can manufacture unavailable inputs | Reject |
| Retain the resolved interface declaration and producer contract; evaluate required source computations in the producer context | Import, rename and re-export preserve parameters, members and diagnostics; unused invalid declarations fail at their required boundary | Closest to Rust imports preserving item identity and trait implementation obligations, subject to the analogy limits below | Per-declaration summaries and a resolved module association; no user-object shape transition or property inline-cache invalidation is required. Completed computation reuse must include the producer context | Preserves nominal identities, source scope, declaration checking and availability; no extra reference permission | Recommend independently of implementation effort |

Choose the final direction. The producer's summary is not a replacement for a required computation or an unavailable binding. The imported interface name has Static Type `type` in value position, while its declaration contract supplies type-position resolution.

Rust's [use declarations](https://doc.rust-lang.org/reference/items/use-declarations.html) preserve the target of renamed imports and re-exports. Its [trait implementations](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementations) require the implemented trait's non-default associated items. These are useful identity and obligation analogies. Rust does not model this proposal's structural interface membership, runtime Type Objects, lexical interface activations or JavaScript module-body evaluation order.

## Implementation boundary

The checker publishes interface contracts independently of value-type summaries. Import resolution retains the actual exporting module and original declaration through renamed exports and re-exports. Checking uses that producer contract and, when available at pre-evaluation, its evaluated interface record. Required generic-source computations retain their producer Module Record; the completed-result lookup distinguishes that context.

This increment addresses imported generic-interface constructor recognition and declaration verification. It does not close the broader interface, module-cycle, inheritance, inference, resource-accounting or regression audits. The accompanying checking report records tested coverage and remaining concrete failures separately.

The publication and failed-check behavior of imported partial contracts is described in [Imported partial contracts](imported-partial-contracts.md).

[Cyclic imported interface availability](cyclic-interface-availability.md) distinguishes a required binding read from a structural description and from completion of a recursive class application.
