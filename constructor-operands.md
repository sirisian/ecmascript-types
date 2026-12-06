# Constructor operands and mixins

A mixin that uses a base only in `extends` can forward a constructor whose parameters it never knows. A factory that promises to *invoke* its input with particular arguments needs a different contract. On the current engine, a property called `new` types an ordinary method call.

```js
type Maker = { new(s: string): string };

class C {
  n: uint8;
  constructor(n: uint8) { this.n = n; }
  static new(s: string): string { return s; }
}

function use(k: Maker) {
  return k.new("p") + new k(7).n;
}
use(C); // "p7"
```

The named method checks the string. The class constructor checks the integer. The structural annotation alone gives a checker no constructor parameter list or result type. An ordinary object with the same method can enter `use` and fail when construction is reached. An established ordinary-object creation, arrow function or conversion-only Type Object can be rejected earlier. In a context requiring a particular result, the usual receiving boundary still checks the object actually returned.

## What a forwarding mixin can promise

In the [overview example](README.md#class-expressions-and-mixins), `Serializable.<Point>()` forms a class without constructing a point. A base with a required argument keeps that requirement. A fixed-length array of value elements also works as a base. The bound `Base: type extends value` admits a scalar such as `uint8` too. The heritage check rejects it when the mixin evaluates the class expression. A value-position mixin can instead accept ordinary JavaScript constructors, including inputs supplied by another module. A separately declared `implements` clause on the returned class checks inherited declarations when that class is formed. [Mixin result overloads](mixin-result-overloads.md)

| Operand | What selects the outcome |
| --- | --- |
| Actual class, bound constructor or constructible Proxy | Preserve the supplied identity. Ordinary heritage still reads its prototype. A bound constructor can work with `new` and fail in `extends` when its prototype is absent. |
| Type Object for an evaluated class or array | Use the associated constructor for `new`, `extends` and the intrinsic `Reflect.construct`. A closed specialization retains its actual declaration, type arguments and static state. A fixed-length array keeps its extent and element type. |
| Explicit third argument to `Reflect.construct` | Resolve its constructor independently. A body can observe a different `new.target` and the new object can have a different prototype. If the argument is a Type Object for a class, the body observes that class constructor. |
| Conversion-only Type Object or plain object | The normal capability check can fail. A method or getter named `new` never supplies construction. A Proxy around a nonconstructible Type Object gains no access to its target's internal type record. |
| Abstract class | It can serve as a base or alternate newTarget. The restriction on direct instantiation still applies to its resolved constructor. |

## Alternatives and design criteria

| Criterion | Decision and evidence |
| --- | --- |
| Usefulness and expressiveness | A single mixin covers unrelated value classes and fixed arrays without duplicating constructor declarations. A library can still require a checked result at its own return boundary. A callable factory parameter works today for an API that can accept a callback. An API that must accept a class value and advertise exact construction arguments would benefit from a first-class construct signature. |
| Ergonomics and tooling | Keep `holder.new(x)` in property completion and constructor parameters in signature help only when the target is known. The overview example runs as printed. Reject an identified nonconstructor before execution. An open member-only view can require runtime checking. Failure of the value-class heritage check names the operation at which the stronger requirement arises. |
| Correctness and safety | A structural annotation can describe properties on an ordinary object, a class or a constructible instance of a Function subclass. It cannot establish arity, an instance type, an implicit conversion or permission to skip a result check. A different newTarget and an explicit replacement object can change the result. Each actual constructor keeps its ordinary argument, storage, reference-liveness and result rules. |
| ECMAScript compatibility and adoption | In the current grammar, quoted and unquoted `new` are the same property key. Existing JavaScript constructors, proxies and bound functions retain identity. Direct `new` evaluates its argument expressions before an ordinary runtime capability failure. The genuine reflective intrinsic checks both constructors before reading its array-like input. A replacement for the intrinsic receives the original Type Object as an ordinary value. |
| Coherence and composition | The denotation that already worked for `new Alias()` now also works in heritage and reflective construction. Interning a type for storage does not wrap its class, route through a property, or couple target and newTarget. A default derived constructor forwards the actual list, including the empty list, to the selected superclass. |
| Prior art and its limits | ECMAScript exposes separate call and construct internal methods. TypeScript has both signatures and a dedicated mixin rule for a rest of `any[]`. Importing its braced construct spelling here would change an existing method declaration. Rust expresses calling through the `Fn` traits and commonly puts construction in an ordinary associated function. Names by themselves confer no operation in either comparison. |
| Production performance and resources | The common path for a real constructor needs no wrapper, signature synthesis, user property lookup or temporary instance. Array and class denotations reuse existing canonical constructors and specialization caches. First use of a closed generic can pay normal specialization cost. An exact negative source judgment may traverse already tracked class declarations. Unresolved input uses the ordinary runtime test. These are implementation costs by inspection, without production timing measurements. |
| Specification and evolution | Existing property grammar and value-class mixin syntax suffice for the reported example. An interface inherits a member named `new` in the same way as any other named method. The proposed change to unquoted type members requires migrating legacy source. An explicit class-alias newTarget exposes the denoted constructor to user code, so the reflective rule specifies that identity and its order of evaluation. |

## A separately typed construction operation

The [first-class construct signature review](construct-signatures.md) recommends both the standalone type `new (n: uint8) => Result` and an unquoted construct member `new(n: uint8): Result` in a type body. The second spelling revises the earlier preference to preserve the braced syntax for methods. Existing proposal source can quote the property as `"new"(n: uint8): Result` before upgrading. The current engine supports that migration and still reads the unquoted form as a method. The new construct types await specification and implementation.

The contract would describe construction with the written arguments and check the actual result. An opaque callable or a method named `new` cannot supply a result proof. A normal call to `Date` and construction of `Date` produce different kinds of values. A constructor can also return a replacement object. A rest accepting arbitrary arguments would promise each permitted arity and argument type. A forwarding mixin never needs to make that promise. A constructor taking one required integer is a distinguishing example.

The recommended enforcement point is the construction made through the typed view. Admission must establish actual construction capability, or the defined class/array denotation, without running a constructor or consulting user properties. Reject incompatible known declarations. An opaque constructible value can enter a checked view. For such a value, a successful membership test establishes eligibility for checked use. It cannot justify omitting the next result check.

At a typed construction, bind and check the evaluated arguments once against the selected construct signature. Preserve argument evaluation order, reference permissions, overload selection and the selected constructor's own defaults. On normal completion, check the actual object against the promised result before exposing it. A failed result check throws after constructor effects, without constructing a second object to repair the result. Keep the original constructor identity. An erased alias or a different typed view carries its own boundary obligations. A use of the genuine `Reflect.construct` with the target as newTarget can use the same result rule. With an independently selected newTarget, the target's arguments still apply and its direct-construction result is unavailable. A superclass declaration claim still needs independent evidence.

A compatible source must accept every argument list promised by the target and produce a subtype of its result. Preserve parameter names for named calls, optionality, rest extents and reference permissions. A writable reference needs its invariant storage type and original lifetime. Compare overloads at each applicable target call, including a different winning source overload. Use a known abstract class as a base or alternate newTarget. A direct-instantiation view requires a concrete constructor. Constructor-body exceptions still propagate normally.

Declaration-only admission would reject an opaque factory returning perfectly suitable constructors even when every use can be checked. A wrapper would be observable through identity, static state, proxies and `new.target`. Either cost is avoidable. Compatible established declarations can support faster checking where the engine also proves enforcement and stable identity. A general implementation must cover generic and overloaded signatures, aliases across modules, and alternate newTargets before publishing this type. The property grammar and the forwarding example work independently today.

[ECMAScript IsConstructor](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-isconstructor) | [ECMAScript Reflect.construct](https://tc39.es/ecma262/multipage/reflection.html#sec-reflect.construct) | [TypeScript construct signatures](https://www.typescriptlang.org/docs/handbook/2/functions.html#construct-signatures) | [TypeScript mixins](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-2.html#support-for-mix-in-classes) | [Rust call traits](https://doc.rust-lang.org/reference/types/closure.html#call-traits-and-coercions) | [Rust associated functions](https://doc.rust-lang.org/reference/items/associated-items.html#associated-functions-and-methods)
