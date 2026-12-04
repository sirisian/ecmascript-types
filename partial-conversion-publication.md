# Conversion operators in partial classes

Loading an adapter can change which overload accepts an existing value. The time that matters is when the partial declaration successfully registers. A caller can keep the same function object throughout.

```js
class Token {}
class Packet {}
function send(x: Packet) { return "packet"; }
function send(x) { return "fallback"; }
const saved: any = send;

saved(new Token());                              // "fallback"
partial class Packet {
  operator Packet(t: Token) { return new Packet(); }
}
saved(new Token());                              // "packet"
const p: Packet = new Token();                   // runs the same operator once
```

A source-side declaration, `partial class Token { operator Packet() { return new Packet(); } }`, establishes the same route. Its operator receives the token as `this`. The inbound form receives its argument and has `undefined` as its receiver. A partial can add either operator to a class with existing instances. Its layout, constructor and the identity of the saved overload stay the same.

## Which application and which declaration

A partial over `Packet<Box.<const E>>` can accept an input of type `E`. For `Packet.<Box.<TextToken>>`, a `TextToken` qualifies and an unrelated `ImageToken` reaches the fallback. A second matching application substitutes its own argument. Resolving a target by its printed name would lose this distinction. Even two lexical classes both spelled `Token` can be distinct outgoing destinations on the same source class. A type alias denoting the first class still identifies its existing group.

A partial adds a new conversion group on its receiving class. An outgoing instance group is identified by its resolved destination. A primary member and another partial cannot both introduce the same group. Several overloads written in one partial obey ordinary overload rules. A partial inbound group on `Packet` can contain an arm for each of two unrelated token classes. An exact match still outranks a conversion, and two equally ranked destinations report ambiguity before either operator runs. A written result context can distinguish two overloads with different return contracts.

The checker can use a top-level module contribution as a source contract, including across an imported rename. Checking and linking the sources do not execute the declaration. A module that saves `send` and calls it before its adapter module evaluates can therefore observe the fallback. A later call through the very same reference sees the adapter. Merely checking a nested installer function also supplies no conversion proof to a caller outside the function. Runtime calls after the installer succeeds consult the updated class.

## What a failed installation publishes

| Experiment | Observed outcome |
| --- | --- |
| A computed member name calls the saved overload while its own partial is installing. | That call reaches the fallback. A call after successful registration converts. |
| Two cached applications match a partial and the second computed key throws. | Both key evaluations occur. Neither application acquires this partial's conversions. |
| A computed key successfully installs an independent partial and then throws. | The independent conversion remains usable. The failed outer declaration contributes no conversion. |
| A key materializes a second application during registration. | Both matching applications acquire the operator. Each runs its member key once. |
| The first attempt to form an application of an already-registered partial throws. | The next request can succeed and its operator runs once at the receiving boundary. |
| A later source attempts to add a second outgoing operator to an already established class destination. | In the plain-class control the collision is detected before its computed key runs. A later call uses the original conversion. |

Resolve targets and parameter types in the partial's declaring scope, including its class's applicable private environment. Publish the prepared conversions only after the contribution succeeds across the matching existing applications. Validate again if evaluating a computed key or decorator registered another part. A selected operator that throws sends its exception to the caller in the usual way. User-code effects that already happened remain observable.

This decision concerns the conversion tables. The separate question of what a failing computed member or decorator publishes to the class's ordinary method properties still has a distinguishing example. A name computed late can collide after an earlier method has been installed. Rerun that example with a key that reads the earlier method, and with a decorator that throws, when deciding the general member rule.

## Alternatives against the design criteria

| Criterion | Publish on successful registration and consult at each call | Freeze conversion membership when an overload is obtained | Make each operator visible as soon as its member is reached |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin can opt existing instances into an adapter. Ordinary typed bindings and saved groups share it. | Existing consumers need a new reference or explicit adapter. Two references to the same public function could disagree. | Supports late adapters. A failing installer can accidentally leave one active. |
| Ergonomics and tooling | A tool can show the declaring partial, its application pattern, and the point at which initialization makes it available. | A signature alone omits a fact needed to predict a call, the time its reference was obtained. | Explaining an available conversion can require reconstructing which member or cached application failed. |
| Correctness and safety | A failed contribution cannot make a losing or partially installed conversion callable. Argument evaluation and selected effects keep their order. | Gives each old reference stable eligibility, at the cost of disagreement with a fresh assignment to the same type. | A callback can invoke an operator from a declaration that is later rejected. |
| ECMAScript compatibility and adoption | Class and function identity are preserved. Independent module and callback effects remain observable. | A wrapper or extra historical state must distinguish otherwise equivalent calls. | Reflects ordinary sequential effects, but exposes an implicit conversion after its installer threw. |
| Coherence and composition | Checking uses available source contracts. Runtime selection uses matching evaluated families, ordinary priorities and resolved destination identity. | Requires different eligibility rules for saved overloads, fresh overloads and direct assignments. | Two applications of one family can acquire different conversion sets after the same failed registration. |
| Prior art and limits | ECMAScript supplies module execution order. C# illustrates a single contract across partial declarations, and Rust supplies a comparison for conflicting implementations. | C#'s compile-time merger avoids any decision about already saved JavaScript function references. | Neither C# partial types nor Rust trait coherence specifies incremental publication during JavaScript callbacks. |
| Production performance and resources | Entries can be keyed by application and destination. A dispatch cache spanning multiple calls needs a registration guard. Temporary entries scale with the matching applications. | May simplify a call once its snapshot is known. Historical conversion sets must remain reachable while references survive. | Avoids staging, but failed multi-application installs can leave observable partial results or require rollback. |
| Specification, evolution and other consequences | Uses the existing successful-registration point. Explicit construction remains available when a caller needs a conversion regardless of registration order. | Adds a new observable lifetime to the function reference and requires a migration rule for existing adapters. | Needs new semantics for failure order, re-entry and later retries across the family. |

The C# specification merges partial types at compilation. Rust compares implementations for overlap. Both illuminate declaration coherence. ECMAScript's module evaluation algorithm supplies the execution-order model for the examples. [C# partial declarations](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/classes#1527-partial-declarations) | [Rust implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) | [ECMAScript module evaluation](https://tc39.es/ecma262/#sec-innermoduleevaluation)

## Effects and cost

Each application below was named twice and had a saved overload. Each overload received one argument before registration and two afterward. The computed member key and each argument producer incremented separate counters. The pulled engine ran the fallback on every call.

| Matching cached applications | Class initializers | Computed keys | Argument reads | Selected conversions after the patch | Fallback calls after the patch |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 1 | 3 | 2 | 1 |
| 4 | 4 | 4 | 12 | 8 | 4 |
| 16 | 16 | 16 | 48 | 32 | 16 |

These counts establish when user code runs. Production latency, memory consumption and cache invalidation costs remain unmeasured. A counterexample in which a failed declaration changes later overload selection, two independently evaluated families share operators, or a losing candidate runs user code would reopen the decision.
