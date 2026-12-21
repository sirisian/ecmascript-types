# Member types of selected class cases

A decoder can promise a broad result for every format and a precise result for one format. A caller that knows its format can rely on the narrower result, including through an import. A case can also introduce a member with no primary counterpart.

```js
class Decoder<Format: type, Output: type = Format> {
  tag(): string { return "other"; }
}
class Decoder<const E> {
  tag(): "same" { return "same"; }
  echo(value: E): E { return value; }
}

const K = Decoder.<boolean, boolean>;
const decoder = new K();
const label: "same" = decoder.tag();
const value: boolean = decoder.echo(true);
```

The same calls work through an annotated receiver and a saved constructor. Writing `const n: number = decoder.tag()` rejects the source before its body starts. An application with unequal arguments uses the primary in this example. A bare call to an extracted method still needs to satisfy that method's receiver requirement.

## Which facts establish a member

1. Establish the receiver and its completed arguments at the point of use. Apply ordinary specialization matching and filters. A member added by one case needs evidence that this case wins. An open instance retains the primary's preserved public contract. The primary's static members belong to its own constructor.
2. Use the selected body's declared or inherited member. Apply its captures in the producing declaration, include matching partials, and close the family's self type over all arguments, including wildcards. In a method introducing its own `A`, a parameter written `A` can belong to the method while a bare class name still denotes the receiver's complete application. A captured integer that supplies an array extent denotes the same length as the corresponding written integer. Read and write types of an accessor can differ.
3. Check an established incompatibility at the ordinary source boundary. A computed default needed to determine a member contract uses the existing metered type-evaluation rules. In a module graph that can put the diagnostic after producer and bridge evaluation and before consumer entry. Simply obtaining an application requests no such check. A throwing default encountered only during ordinary application evaluation remains catchable there.

Construction is a separate source of evidence. A selected constructor can return `{ read: () => 12 }` even if its class declares `read(): string`. The resulting object supplies the numeric result. A base constructor can do the same. Returning `this`, falling through an ordinary base constructor, or returning a scalar literal from a base constructor preserves the instance on success. An admitted parameter of the nominal type already carries its contract. A reader using `any` can encounter an ordinary property, a getter, or a Proxy, each of which is evaluated at runtime.

## When an imported key names an inherited field

A caller can import the only key it uses. The checker needs the Symbol from the exporting binding even if the caller declares no computed members of its own.

```js
// library.js
export const read = Symbol("read");

class Base<N: uint8> {}
class Base<const Count> where Count > 4 {
  [read]: uint8 = 7;
}
class Middle<N: uint8> extends Base.<N> {}
export class Packet<N: uint8> extends Middle.<N> {
  [read](value: uint8): uint8 { return value; }
}
```

```js
// client.js
import { Packet, read as key } from "./library.js";

function small(packet: Packet.<2>): uint8 { return packet[key](3); }
function large(packet: Packet.<7>): uint8 { return packet[key]; }
function mistake(packet: Packet.<7>) { packet[key](3); } // StaticTypeError
```

The library initializes `read`. Before the client body runs, the checker can identify the same key at the field, method and access. In `small`, completion can show the method signature. In `large`, the selected base installs a writable `uint8` field ahead of the prototype method. Calling that field is an error even in an uncalled function. A method contributed by a matching `partial` has the same prototype placement. An exact `Base<7>` case in place of the filtered case would select the same field for `Packet.<7>`.

The client may pass the field to a parameter declared `ref value: uint8` under the ordinary [reference rules](references.md#reference-parameters). The key supplies no evidence that a reference remains live. A different Symbol with description `"read"`, a mutable export or a shadowing parameter cannot establish this lookup. With an erased receiver, calling the number still throws at execution. Neither looking up a type nor checking a call evaluates a computed name again.

The class name need not cross the module boundary. Suppose the library also exports the following values.

```js
export const largePacket: Packet.<7> = new Packet.<7>();
export function open(): Packet.<2> { return new Packet.<2>(); }
```

```js
// Another client
import { largePacket, open, read as key } from "./library.js";

function check(): void {
  open()[key]("bad");   // StaticTypeError, the method expects uint8
  largePacket[key](3);  // StaticTypeError, the field holds a number
}
```

Each bad call is independently diagnosable before this client's body starts. A checked inferred result that establishes the same application gives the same answer. A return annotation of `any` leaves the call to ordinary execution.

See [field precedence](primary-heritage.md#when-a-field-can-hide-a-prototype-member) and [Symbol binding identity](symbol-binding-identity.md).

## When the class is local to a generic function

```js
function make<T: type>(initial: T) {
  class Base<N: uint8> {}
  class Base<const M> where M > 4 { read: T = initial; }
  class Middle<U: uint8> extends Base.<U> {}
  class Packet<N: uint8> {}
  class Packet<const K> extends Middle.<K> {
    read(value: T): T { return value; }
    identity<T: type>(value: T): T { return value; }
  }
  return new Packet.<7>();
}

const a = make.<string>("first");
const b = make.<uint8>(7);
const text: string = a.read;
const count: uint8 = b.read;
const label: string = b.identity.<string>("second");
```

Follow the superclass selected for each application. `K` supplies `U`, so the base receives `7` in both calls. The field's `T` comes from the corresponding call to `make`. Completion can show `a.read` as a string and `b.read` as a `uint8`. Neither is callable. With `Packet.<2>` the method is visible instead and takes the enclosing `T`. The `T` in `identity` belongs to that method in both cases. A later evaluation of the same declarations cannot change the type of an earlier receiver or make two local classes the same family.

## Returning a constructor for a local class

A factory can describe what a successful `new` returns without exposing a local class name. Write the [construct signature](construct-signatures.md) inside the scope that declares the class.

```js
// keys.js
export const read = Symbol("read");
```

```js
// library.js
import { read } from "./keys.js";

export function make<T: type, N: uint8>(initial: T) {
  class Base<X: uint8> {}
  class Base<const M> where M > 4 { [read]: T = initial; }
  class Packet<U: uint8> extends Base.<U> {
    [read](value: T): T { return value; }
    identity<T: type>(value: T): T { return value; }
  }
  const Build: new () => Packet.<N> = Packet.<N>;
  return Build;
}
```

```js
// client.js
import { read as key } from "./keys.js";
import { make } from "./library.js";

const Small = make.<string, 2>("start");
const First = make.<string, 7>("first");
const Second = make.<string, 7>("second");
const message: string = new Small()[key]("ok");
const item = new First();
const text: string = item[key];     // "first"
const count: uint8 = item.identity.<uint8>(7);
const same: boolean = item instanceof Second; // false
```

Try each mistake separately in the client.

```js
function wrongArgument() { new Small()[key](1); } // expects string
function wrongCall() { new First()[key](1); }     // field holds a string
```

Both mistakes are visible before the client body starts. No call to `make` has run yet. The checker knows which member each application provides from the producer's declarations, its initialized key and the captured arguments. It can offer the corresponding method signature or writable field in completion. The declaration alone cannot identify a particular evaluation of `Packet`. Each call creates its own family, even when the arguments match.

At execution, check the object returned by the constructor, including any replacement. After success, an inferred binding such as `item` or a forwarding return can use the local class identity from that checked result. A replacement belonging only to `Second` fails the check through `First`. A later check still applies its own requirements. A borrow into the result still follows the [reference liveness rules](references.md).

The signature promises a result for a successful construction. It supplies no static members of the constructor itself. An arbitrary factory call with no established constructor origin or construct signature supplies no such promise. An explicit `any` result leaves the construction dynamic. In particular, avoid moving `Packet` into the return annotation of `make` in this example. Its body-local declaration is out of scope there.

## Design criteria and alternatives

| Criterion | Use an established selected member | Expose only the primary | Materialize the class or inspect a value to learn its members |
| --- | --- | --- | --- |
| Usefulness and expressiveness | An exact decoder exposes both its literal tag and its format-dependent input and output. | A case-only API needs a duplicate primary member, a cast, or a runtime check. | A live value can answer some calls but gives no contract for an unused typed function or a separately checked consumer. |
| Ergonomics and tooling | Signature help can show the selected method and its true receiver. Invalid literals and arguments point to the call or assignment. | Tooling misses valid methods or displays a broad result that rejects valid consumers. | Completion would depend on executing user code and could change on a later read. |
| Correctness and safety | Preserve the read and write sides, method-local binders, nominal identity and receiver requirements. A raw construction that can return another object supplies insufficient evidence of a class method. | Preserves a shared instance promise. The primary alone cannot establish a static member of a different constructor. | A getter or Proxy read gives one observation. It grants no enduring type, storage or reference-liveness guarantee. |
| ECMAScript compatibility and adoption | Arguments, getters and traps run in their ordinary order. Earlier rejection is observable for an already-established bad result. Dynamic crossings keep their runtime checks. | Some mistakes stay latent until evaluation. Valid literal-tag code can also fail checking. | Premature construction can run a class block, throw, change identity or invoke a getter before its normal position. |
| Coherence and composition | Direct, named, saved and imported applications use producer bindings. Annotations, fields, methods and aliases report established errors at the same boundary. | The same guarantee changes when a declaration moves to a selected case or a caller switches from an alias to a method. | Separate compilation, effects and cycles make the resulting contract depend on when an instance happens to exist. |
| Prior art and its limits | C++ selects members from a class template specialization. Rust inherent implementations attach methods to an implementing type. JavaScript still has mutable property lookup, receivers and object-returning constructors. | TypeScript-style use of an ordinary generic alone cannot describe an implementation-specific member of this runtime proposal. | ECMAScript defines observation and construction precisely. Those operations can execute user code and therefore cannot serve as speculative type queries. |
| Production performance and resources | A checker can reuse selector analysis and closed member descriptions by declaration, complete arguments and checking environment. A cold lookup considers the cases and the reached member types. Holding a constructor needs no extra object, allocation, or cloned method body at runtime. | Reduces checking work for a cold use, but shifts work to casts, wrappers and dynamic checks in consumers. | Repeated construction or observation scales with uses and effects. Caching a trap result across mutation would require stronger invalidation guarantees. |
| Specification, evolution and other consequences | Existing selection, partial composition and diagnostic rules determine the result across modules. Changing a public selected return type or default can affect consumers and is an API change. | A primary edit is required to expose each new capability and can impose obligations on siblings that lack it. | A different engine, import order or user-code effect could change mandatory diagnostics. |

The C++ draft describes the members of a partial specialization independently of the primary's member definitions. This proposal additionally preserves the primary's effective public instance contract. Rust's inherent implementations show how a method can be available on a particular implementing type without a separate runtime member probe. TypeScript's declaration-scoped generic parameters and its distinction between class instance and static sides offer a tooling comparison. ECMAScript's ordinary property reads and constructor return rules govern the actual value and receiver here. [C++ member specializations](https://eel.is/c++draft/temp.spec.partial.member) | [Rust inherent implementations](https://doc.rust-lang.org/reference/items/implementations.html#inherent-implementations) | [TypeScript generics](https://www.typescriptlang.org/docs/handbook/2/generics.html) | [ECMAScript OrdinaryGet](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget) | [ECMAScript function construction](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ecmascript-function-objects-construct-argumentslist-newtarget)

## Effects and evidence limits

The engine examples perform a getter read followed by a method call with an argument that records its own evaluation. For 1, 4 and 16 repetitions, each execution records `g`, `a`, `m` once per repetition in that order. The incompatible checked-result cases reject before script entry. A separate erased Proxy returns 7 and records one trap. These are operation counts in the reference engine. They establish observable order and multiplicity. Production checking latency, memory use and inline-cache behavior remain unmeasured.

Two superficially similar constructor checks distinguish an expression's current value from a type declaration. Reading a method can intervene before a later Script-global constructor read in an argument. A never-called generic likewise supplies no invocation point at which to establish a mutable global constructor. The regression examples keep these dynamic paths and use an immutable alias to test the corresponding mandatory rejection. One control reassigns the global to an unconstrained class before the function is invoked and succeeds.

Reopen the rule if a closed case picks a different signature across a re-export, a method binder captures a position of class self, or a declaration query changes observable property access or constructor evaluation. Structural overload selection on arbitrary object values has a separate evidence question.
