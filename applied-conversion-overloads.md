# Applied classes and declared interface conversion parameters

An overload that accepts an `Envelope.<string>` can receive a `Token.<string>` through its declared converting constructor. An overload for `boolean` leaves that call usable. A `Token.<boolean>` cannot use that constructor. The difference is visible both at a checked call and through a function value typed `any`.

```js
class Token<T: type> {}
class Envelope<T: type> {
  constructor(value: Token.<T>) {}
}

function send(value: Envelope.<string>): string { return "envelope"; }
function send(value: boolean): string { return "boolean"; }

send(new Token.<string>());       // "envelope"
const dynamic: any = send;
dynamic(new Token.<string>());    // "envelope"
dynamic(new Token.<boolean>());   // TypeError at dispatch
```

## Which declarations count

Interpret a constructor or conversion operator in the class that owns it. Substitute its actual type and value arguments, and any captures bound by the selected class case. A case for `Box.<const E>` can use `E` in a converting constructor. With an inherited operator, substitute the child's written arguments into its base before examining that base's declarations. Classes created by separate evaluations of a local declaration retain distinct family identities.

An ordinary object can satisfy a class parameter through the current ordinary prototype path or an established subtype of an applied class, accounting for declared variance. A class that declares `implements I.<string>` can satisfy that interface at the conversion parameter. This also works through a base class or an extended interface. Where two unrelated declared interface parameters both apply, they can create an ambiguity inside the selected destination. A merely structural possibility supplies no evidence to rank an outer overload. A competing constructor that would require a structural check cannot displace a declaration whose applicability is already established.

The runtime can identify a registered class on the current ordinary prototype path even if someone replaces the public `prototype.constructor`. Comparing candidates uses completed class applications. Resolving a signature can initialize a named application and run its static block. Taking a reference to an overload naming two applications in the replay initialized both before the first call. Two subsequent ambiguous calls ran neither static block again and called no constructor. Two equally ranked destinations can still be separated by a written result context.

The selected signature binds parameters in order. A named argument supplied first is evaluated first, even if it binds second. If the first conversion invalidates the second argument's ordinary path, the second binding throws before the callee body. A constructor's exception also propagates directly. A surviving by-reference parameter retains the original reference. These rules require no speculation about a getter, a Proxy trap or the body of a losing candidate.

## A return-type obligation across a generic base

Suppose one overload accepts `(Parent.<string>, Envelope.<string>)` and promises `Good`. Another accepts `(Leaf.<string>, Token.<string>)` with `class Leaf<U: type> extends Parent.<U>`. Widening the first argument exposes the converting overload. Narrowing it again can select the direct overload with the same token, so its result must fit `Good`. Widening to the unspecialized `Parent` loses the evidence. Check the substituted ancestor at every step and compare the two actual winners.

On four three-module examples, unrelated written results are rejected before the first module body in either declaration order. Replacing the narrower result with a subtype lets all three bodies run. The script fixtures also compare written results inferred from an independent type parameter. Separate call fixtures cover inherited source operators and extended interfaces.

## Alternatives against the design criteria

| Criterion | Use established declarations and actual arguments | Identify applications by family alone | Try structural checks or conversions while ranking | Require explicit construction |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | Preserves the token adapter when an API adds an overload. Supports type arguments, value arguments, cases and variance. | Admits mismatched tokens and dimensions. | Can admit shape-only providers whose membership depends on the current value. | Expresses every chosen destination, with an adapter at each call. |
| Ergonomics and tooling | Signature help can name the receiving application, substituted parameter, and competing declarations. | Source code and runtime errors disagree about which argument failed. | Explaining a winner can require evaluating a user getter. | The destination is visible at the call. Callers need to know the adapter's API. |
| Correctness and safety | Retains class-family identity and result promises. Binding rechecks obligations after earlier effects. | Can supply a value outside the constructor's written contract. | A losing getter can mutate another argument or throw. A completed constructor can have irreversible effects. | Each explicit operation obeys its contract. Placement at the call site can move an effect earlier. |
| ECMAScript compatibility and adoption | Preserves argument evaluation order. A previously chosen catch-all can yield to the newly applicable typed arm. | Generic programs that distinguish applications can silently change behavior. | Merely adding an overload can make previously unobserved JavaScript getters or traps execute. | Existing single-parameter adapters would require edits under a uniform explicit policy. |
| Coherence and composition | Reuses declared variance, interface inheritance, class case selection, contextual results and existing conversion precedence per destination. | Substitution would mean one thing during ranking and another at binding. | The choice can depend on trial order across overloads and on the number of candidates. | Works at explicit boundaries. Widening and overriding still need ordinary result checks. |
| Prior art and limits | C# substitutes constructed type arguments and bounds user-defined conversions. Rust supplies an example of identity and coherence for declared implementations. | Neither comparison justifies collapsing distinct constructed types in this proposal. | ECMAScript makes accessor effects observable. Neither comparison supplies semantics for speculative JavaScript getters. | Rust's explicit `From` and `Into` traits illustrate this direction. `From` expects an infallible conversion. A JavaScript constructor can throw. |
| Production performance and resources | Dispatch can share ordinary source evidence per argument position and eligibility per position and destination. Only selected conversions allocate their user results. | A family lookup is cheap and can yield the wrong winner. | Work and allocation can grow with losing destinations. A trap or conversion can execute arbitrary code. | Moves adapter cost to the call site, even if the value might have reached a catch-all unchanged. |
| Specification, evolution and other consequences | Specify class formation, dispatch, binding and early declaration errors separately. A future structural rule has to say exactly when its evidence is valid. | Would require exceptions for invariant arguments, layout-bearing value arguments and distinct local families. | Requires a language rule for trial order, failure, mutation and recovery. | Coherent as a broader redesign of implicit receiving positions, with a source migration cost. |

C# distinguishes constructed types and limits a user-defined conversion to one operator. Rust's rules for trait implementations and its `From` contract illustrate declared evidence and the explicit-conversion alternative. ECMAScript supplies the observable order of argument evaluation. These are comparisons across different dispatch models. [C# constructed types, section 8.4](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/types#84-constructed-types) | [C# user-defined conversions, section 10.5](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/conversions#105-user-defined-conversions) | [Rust trait implementations](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementations) | [Rust From](https://doc.rust-lang.org/std/convert/trait.From.html) | [ECMAScript argument evaluation](https://tc39.es/ecma262/#sec-runtime-semantics-argumentlistevaluation)

## Measurements and remaining boundaries

Eight erased calls with one, four and sixteen class arguments evaluated exactly 8, 32 and 128 argument expressions on each engine. The pulled revision took the catch-all eight times at every width. The reviewed revision entered the typed body eight times at each width and performed exactly 8, 32 and 128 selected constructions. These are operation counts. Production latency, allocation volume and memory use for prototype and declaration tables remain unmeasured.

Two examples distinguish the remaining questions. A class with only a getter for an interface property still reaches the existing general check at a sole erased converting boundary. The getter runs once there. In a group that structural possibility cannot establish a rank. Declaring the interface lets the selected constructor run without dispatch reading the property. Any wider structural rule needs a counterexample-driven account of getters, mutable properties, proxies and invalidation between binding positions.

Separately, a class case such as `class D<string> { operator D.<string>(s: S) { return new D.<string>(); } }` can fail when `D.<string>` is first formed. Merely evaluating the application reproduces the error on both revisions. Its own inbound operator never runs. Investigate the case's self type and registration while forming an application. A losing candidate that runs a static block or getter, a mismatched invariant argument that converts, or an incompatible result that first fails after module entry would reopen this decision.
