# Symbol binding identity in checking

The key a user creates remains the key used by metadata shapes, captures and reflected objects. A Symbol description is display text. An initialized immutable binding supplies its actual Symbol identity as computed-key evidence, including an immutable alias or an import followed to an immutable exporting binding. This evidence is independent of a `symbol` or `any` readable contract and creates no inferred contract or annotation-derived participation. Mutable targets, references, uninitialized bindings and opaque object-environment lookups supply no such evidence. A nearer declaration blocks outer fallback.

Use the environment of the consuming source. A Module recheck uses its module environment after the required dependency evaluation, not its realm's global environment. Console checking refreshes actual completed bindings after normal or abrupt evaluation; an unreached declaration remains uninitialized. Direct eval retains its lexical environment, and separate realms retain separate bindings. Reading this evidence executes no initializer, getter, helper or reference read.

A local immutable declaration known to receive a fresh Symbol can have a private checking key before initialization. Repeated passes within one checking unit and immutable aliases must agree on that key. Distinct declarations remain distinct even with equal descriptions. This private key is not the program's runtime Symbol: it cannot initialize storage, escape through reflection, replace the actual value, or identify a later activation. Unknown initializers and a shadowed `Symbol` name supply no intrinsic proof. Reconsider consumers once actual binding identity is available.

A meta declaration pending solely on an uninitialized direct local binding can retain its established shape keys as private ownership evidence. Detect two established pending claimants before body entry. Defer only the matching unclaimed-key judgment; no default, hook, registered claim or base-form waiver exists until preparation succeeds. Other unclaimed keys still fail. Failed declarations and unavailable imports are not pending local claimants. Actual runtime construction still requires a published owner. This keeps the publication transaction from [metadata publication](meta-publication.md).

A standalone specialization such as `function f<float32.<const D: M>>()` remains a specialization group when its flattened callable signature has no ordinary type parameters. Pending inputs are not proof that it is nongeneric and do not select a default or successful case. Resolve the actual key and pattern when available. A closed no-match and an ordinary nongeneric application keep their existing errors.

## Imported keys in interface declarations

A library can own the key while its caller owns the contract.

```js
// keys
export const read = Symbol("read");

// consumer
import { read as get } from "keys";
const key = (get);
interface Reader { [key](): string; }
class File implements Reader { [get](): string { return "ok"; } }
const f: Reader = new File();
if (f[key]() !== "ok") throw new Error("dispatch");
```

The editor can show `[key](): string` as soon as it sees the declaration. It should keep the link to `get` and the source of `read`. It can diagnose an unrelated bad assignment immediately. Matching the key to a class member may have to wait for the exporting binding to initialize.

Resolve the spelling in its lexical scope. Follow a named or default import, including a rename or re-export. A parenthesized use and simple `const` copies that preserve the value keep that dependency. A plain `symbol` or `any` view can preserve a known Symbol. A local parameter with the same name, a reference, an arbitrary call and a conversion supply no copy proof. This rule gives no permission to run a namespace property lookup. It leaves ordinary reads and the temporal dead zone of each local copy intact.

At the consumer's pre-body check, follow the export to its actual slot. Check the dependency when forming the member, including formation through an earlier reference. Also check unused declarations in source order. An unavailable import in a cycle produces the required type-evaluation failure. An initialized target must provide an immutable Symbol for this rule. Reject a mutable target, a reference or a different kind of value before any key conversion. An ordinary field access, a getter, a reference read and `toString` can all run user code or observe state that checking has no right to use.

A default import can name a constant through `export { read as default }`. The ECMA-262 [constant declaration rules](https://tc39.es/ecma262/multipage/syntax-directed-operations.html#sec-static-semantics-isconstantdeclaration) classify `export default expression` separately. An immutable local import alone cannot establish the required producer evidence.

### When to complete a key

| Direction | Editor behavior and cost of an error | Prior art and limits | Engine, shapes and caches | Type and reference safety | Decision |
| --- | --- | --- | --- | --- | --- |
| Require a local key or reject at parse time | Extracting a constant into a library removes valid completions. | Rust allows aliases of imported items. Its resolution needs no JS initializer. | Simple local lookup loses useful external keys. | Discards established immutable evidence. | Reject because moving the declaration would break the example. |
| Use a spelling, a description or one token per import | Two labels for one method appear distinct, or unrelated methods collapse. | Rust aliases refer to one item. JS allows two fresh Symbols with identical descriptions. | An invented key makes a shape guard unreliable. | Cannot distinguish two evaluations or recognize shared identity. | Reject because the comparison can reverse the answer. |
| Evaluate a key early, or validate after converting it | A typo can run an effect even when the module fails. | Rust item resolution has no equivalent of a JS conversion hook. | An arbitrary call can invalidate assumptions and inline caches. | Can read a dead reference, coerce an object or bypass the cyclic input rule. | Reject because a throwing conversion can mask the actual error. |
| Defer every check or rely on the eventual use | An unrelated mistake can appear after dependencies run. An unused bad contract may escape checking. | Rust checks obligations even for unused items. JS module entry is observable. | Repeats work for unrelated modules or adds guards at each call. | Loses established errors and can publish an incomplete contract. | Reject because the source boundary is part of the result. |
| **Retain the key dependency and check it before conversion** | Keep the signature visible. Point to a bad key at its first required use. | [Rust imports](https://doc.rust-lang.org/reference/items/use-declarations.html) motivate preserving origin. JS adds binding initialization and Symbol identity. | Complete an affected contract once per environment. Use real keys in shape and inline-cache guards. | Preserves required-input failure, excludes reference reads and leaves independent checks in place. | **Choose this.** It also covers forward references and unused declarations. |

### Repeated names

```js
const a = Symbol("read"), b = a, c = Symbol("read");
interface Good { [a](): string; [c](): string; }
interface Bad  { [a](): string; [b](): string; }
```

`Bad` declares the same property twice. Apply the same rule to methods, fields and mixed pairs within one interface and across applicable partial declarations. Changing a named method's parameter list cannot turn a duplicate into an anonymous call signature. The existing rules for inherited members, call and construct signatures, operators, index signatures and specialization selection continue to apply.

| Direction | Editor behavior and cost of an error | Prior art and limits | Engine, shapes and caches | Type and reference safety | Decision |
| --- | --- | --- | --- | --- | --- |
| Allow repeated Symbols or combine them as overloads | Conflicting field completions leave the author guessing which type is writable. | Rust traits have distinct associated items. This proposal separately groups anonymous signatures. | Would need conflict resolution or dispatch for one key. | Can hide incompatible storage or parameter modes. | Reject the exception for Symbol names. |
| Compare names or descriptions | Renaming can hide a duplicate and identical descriptions can cause false errors. | Rust resolves aliases. ECMAScript Symbol descriptions are only descriptive. | A text cache cannot identify the actual slot. | Rejects `Good` or admits `Bad`. | Reject based on both examples. |
| **Compare resolved property keys** | Show one member per key and report a duplicate at the declaration. | Rust illustrates coherent items. ECMAScript supplies the actual [Symbol identity](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-symbol-type). | One key set per effective contract, with no new object slots. | Preserves overload boundaries, writable types and reference modes. | **Choose this.** Apply the existing collision timing to each contribution. |

See [structural receipt of an imported class](imported-interface-contracts.md#symbol-keys-across-modules) for the corresponding class comparison.

## Identity directions

| Direction | Ergonomics, autocomplete, wrong guesses | Prior art, including Rust | Real-engine performance, shapes and ICs | Correctness and reference liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Identify keys by name or description | Completion may show the expected spelling while a different key silently matches | ECMAScript Symbols contradict this; Rust paths resolve declarations, not equal display text | Small tables but invalid canonical/cache reuse; no valid IC advantage | Violates unique identity, shadowing and realm boundaries; establishes no liveness | Reject |
| Eagerly run/cache initializers or replace their values with checker tokens | Source-order effects and reflected identity surprise users; wrong guesses can change execution | Rust constant items are evaluated under a const regime and inlined; that is not a license to pre-run JS initializers | Speculative effects, cache invalidation and value substitution burden engines; no need to mutate user shapes | Violates TDZ, activation identity and evaluation order | Reject |
| Forget all Symbol evidence or ban local Symbol captures | Correct member suggestions become unusable and ordinary explicit specialization fails | Rust does not have JS Symbol keys; its field syntax does not justify this ban | Simple rejection offers no inherent shape/IC benefit | Avoids the question by removing supported programs | Reject |
| Preserve initialized binding identity and private declaration-bound checking evidence separately | Key completion, capture reads and reflection agree; a wrong Symbol does not alias | ECMAScript binding/value identity is direct prior art. Rust's path resolution is a limited declaration-scope analogy, not runtime Symbol semantics | Compiler-owned side tables or descriptors; identity lookups can be cached on actual environments, no fields added to user objects or IC churn | Keeps actual availability, identity and existing reference permissions/liveness independent | Recommend regardless of implementation effort |

## Pending ownership directions

| Direction | Ergonomics, autocomplete, wrong guesses | Prior art, including Rust | Real-engine performance, shapes and ICs | Correctness and reference liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Reject every pending declaration | Valid same-source declarations fail despite a known shape | Rust const evaluation requires available inputs, but does not model this proposal's runtime declaration preparation | Easy rejection, no shape benefit | Conflates pending with invalid | Reject |
| Publish partial hooks/claims or waive every unclaimed check | Completion promises protocols that may never exist; typos can succeed | Rust type resolution and value validity are separate, not partial runtime publication | Rollback, stale caches and deoptimization become observable risks | Violates transactional publication and precedence; no liveness justification | Reject |
| Retain only established keys privately and check actual ownership at construction | Correct local spelling works; conflicting owners and unrelated typos fail early | Rust's distinction between resolving a declaration and evaluating its value is a limited analogy | One private keyed owner map; no user shape changes, no partial runtime registry | Preserves conflicts, failed-state cleanup, imported TDZ and runtime admission | Recommend regardless of effort |

## Specialization directions

| Direction | Ergonomics, autocomplete, wrong guesses | Prior art, including Rust | Real-engine performance, shapes and ICs | Correctness and reference liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Label a pending specialization nongeneric or ban Symbol cases | Declaration and application disagree; users receive an irrelevant diagnostic | Rust explicit generic arguments refer to declared generic structure; its stable trait system is not this overload design | Cheap refusal, no user-layout benefit | A flattened signature's representation cannot erase its case group | Reject |
| Guess a case, match by description or substitute a default | Wrong explicit arguments silently select a different value; completion is unreliable | Neither ECMAScript Symbol equality nor Rust explicit arguments permit such guessing | Invalid specialization/cache keys; later guards cannot repair wrong compile-time choice | Violates capture and supplied-argument semantics | Reject |
| Retain the actual case group and pending dependency, then resolve with actual keys | Explicit application remains valid syntax; real no-match reports its real cause | Rust's declaration-based resolution is useful prior art, with no claim of equivalent specialization semantics | Cache selection by group/environment/arguments; avoid repeated work without changing object shapes or ICs | Preserves closed failures, runtime selection and reference obligations | Recommend regardless of effort |

## Verification boundary

Cover earlier-source and same-source fresh, registered and well-known Symbols, aliases, equal descriptions, shadowing, numeric capture domains, declaration conflicts, failed initialization/recovery, Module imports/re-exports and cycles, direct eval, console refresh and realms. A bounded source subset does not close generic activation identity, recursive inference, all effect-dependent availability or cache/resource accounting. The subsequent [metadata producer admission](metadata-producer-admission.md) repair addresses root Array admission and invalid written-leaf omission; it does not close those broader gates.

Primary prior art: [ECMAScript declarative binding reads](https://tc39.es/ecma262/2025/multipage/executable-code-and-execution-contexts.html#sec-declarative-environment-records-getbindingvalue-n-s), [Rust paths](https://doc.rust-lang.org/reference/paths.html), [Rust constant items](https://doc.rust-lang.org/reference/items/constant-items.html). Rust constants need not have one stable memory address; they are not direct analogues of a unique runtime Symbol.
