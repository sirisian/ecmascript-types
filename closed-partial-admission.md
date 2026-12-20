# Generic member completion with partial declarations

A generic family can receive partial declarations after it is published, including from another module. Its fixed `implements` target must still be resolved and checked when required, but publication of the family does not establish a final member set for every future application.

```js
// producer
export interface Has { get(): string; }
export class E<T: type> implements Has {}

// consumer
import { E, Has } from "producer";
partial class E { get(): string { return "ok"; } }
const value: Has = new E.<uint8>();
```

The application installs the registered partial before verifying `Has`. Applying `E` before registration fails. An unused family can retain a missing-member obligation even when no suitable partial is present in its own source. The same rule applies to a target such as `Has.<T>` whose arguments depend on the family.

This does not relax nongeneric class completion: a later partial cannot repair a nongeneric primary that already failed admission. See [partial registration and interface admission](local-partial-admission.md).

## Decision and requirements

A valid solution must preserve target kind and availability, lexical and generic identity, ordinary registration order, conditional contribution matching, actual declaration evidence, decisive early errors, failure effects, cache identity and reference liveness. A source contract must not execute an extension or establish a completed runtime constructor.

| Direction | Ergonomics, autocomplete and wrong guesses | Prior art, including Rust | Real-engine performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Require the primary family body to supply every member | Rejects ordinary source splitting, and a fixed target behaves differently from `implements T`. Completion loses valid extensions. | Rust requires complete trait impls, but that does not require methods in the type's primary declaration. | Simple checking, with unnecessary source restrictions. | Excludes registered partial evidence that application admission already permits. | Reject. |
| Defer absence only when a candidate partial is visible nearby | Local examples work, but moving an extension to a consumer module changes validity. Users cannot repair an exported family. | Neither Rust's item model nor C# partial compilation groups justify dependence on a nearby statement. | Adds source-group searches without settling runtime registration. | A source candidate is neither necessary nor sufficient for actual registration before application. | Reject. |
| Defer every check, including target kind and availability | Errors in unused families disappear; completion may describe an invalid target. | Rust separates declaration validity from generic obligations. | Repeats checks that can be shared. | Violates the existing closed-target availability and failure-order rules. | Reject. |
| Accept a complete-looking source shape as the runtime proof | Autocomplete can promise missing methods before their partial executes. A wrong ordering assumption can escape through a cached application. | Rust validates actual implementation items; C# combines declarations under different execution semantics. | Cheap admission but invalid specialization and inline-cache assumptions. | Confuses lookup information with installed declaration evidence and permits incomplete publication. | Reject. |
| Keep target checks and decisive declaration errors; complete the member obligation at application | Supports local and imported extensions equally. Invalid applications fail before becoming reusable constructors. Completion retains the declared contract. | Rust's generic obligations support the separation; its impls are not dynamic registration statements. C# source combination supplies no runtime timing rule. | Reuse declaration summaries, match registered partials, verify once per successful application and cache it. No extra instance layout or property inline-cache state. | Preserves all required boundaries. No new reference-liveness permission or early effects. | Recommend independently of implementation effort. |

The [Rust Reference on implementations](https://doc.rust-lang.org/reference/items/implementations.html) distinguishes type definitions from implementation items and requires non-default trait items. The analogy supports complete declaration evidence, not this proposal's dynamic target or registration timing. [C# partial declarations](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/classes#1527-partial-declarations) describe parts of one compilation-time type; they do not authorize executing a future JavaScript partial early.

Choose the final direction. Missing members of an extensible generic family are not a permanent fact at publication. The implementation previously diagnosed this absence as a declaration failure; an unused family now retains it. Its first attempted application still has to prove every member, operator and capability from the selected primary body, superclass chain and matching registered partials.

Already established incompatibilities remain early errors. A non-interface target is invalid. A known non-callable construction cannot satisfy a call signature through a partial method. An incompatible primary method, readonly primary property, or inherited own field cannot be repaired by adding a colliding method. Index-signature and storage obligations remain intact. This distinction does not defer every error merely because the class has parameters.

## Checking information and collision evidence

An interface can contribute entries to a class's checking lookup shape without declaring those members. These entries are promises under the retained admission obligation. They are insufficient to satisfy another required interface member and are not existing declarations with which a partial collides.

```js
interface Optional { get?(): string; }
interface Has { get(): string; }
class E<T: type> implements Optional, Has {}
partial class E { get(): string { return "ok"; } }
```

Without the partial, application fails for the missing required method. With it registered, the real declaration supplies that method. Its signature replaces the interface-only lookup entry; a wrong signature still fails admission. The same distinction survives inheritance and repeated checking or merging.

| Collision direction | Ergonomics | Prior art | Performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Treat every lookup key as an existing declaration | The promised member prevents users from providing its implementation. Identical signatures can still report a duplicate. | Rust's trait requirement is distinct from its implementation item. | Cheap, but rejects valid source. | Mistakes a claim for a declaration. | Reject. |
| Remove every interface contribution from class lookup | Avoids false collisions but loses useful declared member contracts in completion and checking. | Rust retains trait obligations for lookup; the exact nominal model differs here. | Forces later rediscovery of information already available. | Discards existing checking information unnecessarily. | Reject. |
| Ignore all collisions for classes with an interface claim | Silent replacement makes completion depend on extension order. | Neither comparison supports unchecked overlapping implementations. | Invalidates code and cache assumptions. | Allows real duplicate declarations and changes ordinary extension rules. | Reject. |
| Track which lookup entries are interface-only and replace them with actual contributions | Users can implement promised members; real duplicate declarations still fail. | Preserves the distinction between requirements and declarations. | Small internal key metadata alongside existing type summaries; no public object shape changes. | Retains member presence, capability, actual collision rules and independent liveness. | Recommend. |

Keep this information with the class member through inheritance and completion of forward references. Start each merge with the original class description, then apply the current contributions for that application. A partial adds no instance storage.

### Imported Symbol keys

```js
// producer
export const key = Symbol("get");
export interface Has { [key](): string; }
export class E<T: type> implements Has {}

// consumer
import { E, Has, key as label } from "producer";
partial class E { [label](): string { return "ok"; } }
const e: Has = new E.<uint8>();
e[label](); // "ok"
```

Completion can offer `[label]()` on `e` because `Has` promises that method. The class still needs an implementation. When the producer's key becomes known, its lookup entry still describes a promise. The first matching partial supplies the method. The same distinction matters when checking a value against a second interface with the same members. Only a real public member can supply structural evidence there.

A re-export or an immutable alias of the same Symbol reaches the same key. A second applicable partial using that key on the same side collides. A fresh `Symbol("get")` is a different key even if both descriptions look identical in a diagnostic. A static method occupies a different slot. Neither one fulfills the instance requirement. Evaluate a computed name at its ordinary evaluation point and use its result for verification.

A [method inherited from a base class](partial-member-ownership.md) can already meet the contract. A compatible first own method can still be installed on the subclass prototype. A saved function keeps its original body, and a fresh lookup sees the new implementation.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production cost | Correctness and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Match by local spelling or Symbol description | Renaming an import breaks completion or suggests an unrelated method. | Rust imports can rename items. ECMAScript Symbols have independent identities. | String comparisons cannot reliably identify a cached property slot. | Equal descriptions can hide a missing method or select a different reference contract. | Reject because names lose identity. |
| Make an exception for an unresolved key only at the duplicate check | A first implementation works, but a second interface can appear satisfied without a method. | A required Rust trait item still needs an implementation. Rust has no late partial registration. | One local test leaves separate checks to reconcile later. | A promised lookup can still escape as structural evidence. | Reject because the two judgments diverge. |
| Keep a separate set of promised keys and translate it on every change of view | Can give the same completions if every translation succeeds. A missed translation reports a false duplicate. | Rust keeps obligations distinct from their implementations. It has no analogous runtime key translation. | Maintaining a second index adds per-application work but need not change instance shapes. | Sound if translation, substitution and replacement stay synchronized for every view. | Viable, but reject the redundant source of truth. |
| **Keep the status on the member as its key resolves** | One completion survives aliases. Real duplicates fail at their declaration or application boundary. | Rust separates a requirement from an implementation. JavaScript also distinguishes a prototype's own descriptors from inherited ones. | One internal flag travels with the entry. Shapes and inline caches still use the actual key and placement. | Both checks see the same member. No extra key evaluation, reference read or proof of liveness occurs. | **Choose this approach.** Replacement updates the key and contract together. |

The flag belongs to the checking description. It adds no reflected property and has no effect on type identity. Engines can represent the distinction differently if they preserve both judgments.

## Phases and failure state

| Situation | Required boundary |
| --- | --- |
| Unused family with a fixed valid target and a missing member | Retain the application obligation. |
| Established non-interface target or incompatible primary declaration | Existing early-error boundary. |
| Closed imported target whose binding is unavailable | Required pre-evaluation availability check, even if a partial would supply all members. |
| Application before registration or outside a partial's pattern | Fail application admission. |
| Application after successful matching registration | Verify declarations, then publish/cache success. |
| Failure followed by registration and another attempt | Retry admission; a failed attempt supplies no successful cache entry. |
| Computed-key effects before a failed application | Preserve ordinary effects; do not roll them back or cache the failure as success. |

Required dependency evaluation still precedes the consumer. A dependency failure prevents the consumer's partial registration. Repeated evaluation of the same rejected module does not repeat its body; independent later modules can register a partial and successfully apply the same exported family.

## Self names in partial bodies

The bare self-name observation is resolved by [self types in partial class bodies](partial-self-context.md). A partial's bare type name denotes its actual receiving application, preserving aliases, imported names, conditional matches and declaration context. The member-completion rules above remain unchanged.
