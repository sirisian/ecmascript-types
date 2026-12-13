# Self types in class cases

A class case can declare a conversion to the very application being formed. Here `Packet` inside the conversion denotes `Packet.<string>`, even though the primary defaults to `boolean`. Both calls select the packet overload and run the conversion once per call.

```js
class Token {}
class Packet<T: type = boolean> {}
class Packet<string> {
  operator Packet(token: Token) { return new Packet(); }
}

function send(p: Packet.<string>): string { return "packet"; }
function send(p: boolean): string { return "flag"; }

send(new Token());                // "packet"
const dynamic: any = send;
dynamic(new Token());             // "packet"
```

## What the name denotes

A selected body knows the evaluated family and the complete ordered arguments that selected it. A bare class name in a member type denotes that application. As a value, the class's inner binding supplies its constructor, including in a saved method called after the outer variable was reassigned. An explicit `Packet.<T: string>` binds the primary's named parameters. In this case it reaches the same application. An explicit `Packet.<boolean>` requests another application and follows ordinary class formation.

The same rule applies to `const Saved = Packet` inside the selected body. In the string case, `new Saved()` constructs that application and `new Saved.<boolean>()` requests the boolean application. A nearer binding named `Packet` takes precedence. See [constructor and declaration identity](fresh-identity.md#which-class-or-declaration-does-an-expression-denote).

A case `Packet<Box.<const E>>` can spell its target either `Packet` or `Packet.<Box.<E>>`. A wildcard case `Packet<_>` can spell it `Packet` without inventing a name for the argument. A fixed value parameter such as `Count<3>` retains its declared numeric domain. An inner class declaration or a method type parameter of the same name takes precedence. Class headers and heritage use their existing scope rules.

The checker uses the selected case's members with the primary family's identity and those arguments. A case-only field can therefore have type `Packet | null`. A method in the string case promising `Packet` cannot return `new Packet.<boolean>()`. Reversing the promised and returned types also fails. An importer sees the primary declaration whether the case occurs before or after it. Renaming and re-exporting the family preserve its parameters and identity.

## Formation, selection and effects

| Program action | Observable result |
| --- | --- |
| Declare a case with a conversion and a static block | No static block or conversion body runs solely because the case is declared. |
| First resolve a member signature that needs the application | Formation can run the static block. Referring to the application inside its own conversion signature reuses the in-progress identity. |
| Name the completed application again | The same constructor is returned and its static block does not run again. |
| Throw from a static block on the first formation attempt | That attempt throws. A second request can initialize a fresh constructor, and a third request reuses the successful one. |
| An exact overload competes with a receiving conversion | The exact arm wins. The conversion body is never entered. |
| Two equally ranked destinations accept the same source | An erased call reports ambiguity before either conversion. In the example with distinct written returns, a checked result context selects one destination and only that conversion runs. |

The in-progress type belongs to the inner lexical environment of one class evaluation. Two activations of the same containing factory can evaluate the same case syntax for the same written arguments and still yield different, non-interchangeable classes. A saved method retains the application that created it. The completed class cache remains responsible for public reuse. An unsuccessful initialization leaves no completed application for the next request.

## Alternatives against the design criteria

| Criterion | Denote the active application | Reconstruct self from the case pattern or primary defaults | Require explicit arguments or a dedicated self type |
| --- | --- | --- | --- |
| Usefulness and expressiveness | Names fixed, captured and anonymous arguments uniformly in fields, methods and conversions. | An anonymous wildcard supplies no expression for its actual value. A primary default can name a sibling. | Explicit applications express named arguments. A dedicated self type could also express a wildcard application. |
| Ergonomics and tooling | The class name already appears at the declaration. Tools can show the specialized type and navigate to its primary and selected case. | The meaning of a bare name would change when a capture is replaced with an equivalent wildcard. | Spelling nested arguments at every member duplicates the selector. A dedicated form needs a rule for the existing bare name. |
| Correctness and safety | Family identity, argument order and case-specific members stay together. An incompatible sibling is diagnosed before module entry. | Syntax shared by two factory activations cannot identify either evaluated constructor. | A fully written application still needs the active family and a way through recursive formation. A dedicated form also needs lexical shadowing rules. |
| ECMAScript compatibility and adoption | Uses the existing inner class value binding and allows static initialization to throw and be retried through a later request. | Following a reassigned outer variable from a saved method loses the class's inner binding. | A type-only self form can coexist with existing values. Requiring explicit arguments would change current generic class-body idioms. |
| Coherence and composition | Bare construction, member annotations and conversion registration describe the same application. Imports expose the same family in either declaration order. | Ranking, member binding and construction could describe different applications of one class. | A separate form must also compose with constructor expressions, aliases, imports and named generic arguments. |
| Prior art and limits | C++ has an injected class name in a class template specialization. ECMAScript already has an inner class binding. | Neither source identifies a JavaScript class evaluation by selector text. | Rust's `Self` gives a concrete alternative spelling. Its trait and implementation rules supply no JavaScript static-block or overload-dispatch semantics. |
| Production performance and resources | One active type per evaluated case suffices. The observed number of initializations tracks distinct live applications. A weak association permits collection with the lexical environment. | Re-evaluating arguments or reconstructing nested types adds work and cannot recover an anonymous match. | A different spelling cannot eliminate the need to identify an active application during signature formation. Deferring all signatures would change effect timing and error visibility. |
| Specification, evolution and other consequences | Define what a reference denotes during formation, ordinary treatment of siblings, and publication of the primary. This extends the existing class-body self rule. | Requires extra rules for defaults, wildcards, re-entry and separate evaluations. | A new spelling needs a grammar and migration decision. Deferral would need separate rules for pre-execution errors and for dispatch before registration. |

The C++ wording associates an injected class name used as a type with its current template arguments. Rust specifies `Self` within type definitions and implementations. ECMAScript's class evaluation algorithm supplies the surrounding precedent for an inner environment and a distinct class binding. None of those sources settles how this proposal ranks user-defined conversions. [C++ class template names](https://eel.is/c++draft/temp.local) | [Rust self type](https://doc.rust-lang.org/reference/paths.html#self-1) | [ECMAScript class definition evaluation](https://tc39.es/ecma262/#sec-runtime-semantics-classdefinitionevaluation)

## Measurements and remaining questions

With 1, 4 and 16 independent family activations, two requests for the same application per activation and four converting bindings, the reviewed engine ran 1, 4 and 16 initializers and 4, 16 and 64 conversions. All resulting objects passed the corresponding application identity check. The pulled engine failed formation in each activation. A separate control registered 1, 4 and 16 outgoing operators without invoking them. The pulled engine retained one debug string per registration in a host array. The reviewed engine added zero. These are interpreter operation counts. Production latency, allocation volume and collection timing remain unmeasured.

Three examples bound the decision.

- A `partial class Packet<string>` can now contribute a conversion before or after the application is formed. A saved overload sees it after successful registration. The follow-up compares publication timing, duplicate targets and failures across applications. [Conversion operators in partial classes](partial-conversion-publication.md)
- With primary parameters `<T: type, U: type = string>`, the shortened class case `<boolean>` and the full case `<boolean, string>` select the same applications. A default that reads an earlier parameter preserves that relationship during matching and ordering. [Defaulted positions in class specializations](class-selector-defaults.md)
- Shape-only interface evidence can still depend on a getter or a Proxy. A class's ability to name its own application supplies no evidence about that object's observable properties. The earlier analysis records the outstanding dispatch and invalidation questions. [Applied classes and declared interface conversion parameters](applied-conversion-overloads.md)
