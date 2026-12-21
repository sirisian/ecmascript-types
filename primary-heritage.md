# Which inherited members must a class replacement keep?

A generic class publishes a contract before any application chooses a body. A replacement must keep what a caller can already rely on through the primary. It can use a different superclass or have none at all.

```js
class Codec<U: type> {
  decode(x: U): U { return x; }
}
class Packet<T: type> extends Codec.<T> {}
class Packet<uint8> {
  decode(x: string): string { return x; }
}
```

The last declaration is a type error even if nobody constructs a packet. Follow `U` through `Codec.<T>` to the `T` declared by `Packet`. The pattern fixes that parameter to `uint8`. The replacement must accept that input and deliver that result. An editor can offer `decode` on a `Packet.<T>` and show the substituted signature on a concrete receiver.

## What the family promises

Start with the primary's own public declarations and the inherited requirements that can be established in its declaring environment. Use [constructor evidence in evaluation order](class-origin-order.md). A constructor already saved in a local binding and a superclass expression still waiting to run are different sources of evidence.

```js
class Numeric { read(x: uint8): uint8 { return x; } }
class Textual { read(x: string): string { return x; } }
let Base = Numeric;
class Reader<T: type> extends Base {}
class Reader<uint8> {}

const First = Reader.<boolean>;
Base = Textual;
const Second = Reader.<string>;
const Special = Reader.<uint8>;
const value: any = new Special();
String(new First().read(8)) + new Second().read("s") + "/" + typeof value.read;
```

This evaluates to `"8s/undefined"`. The first constructor retains its parent. The second reads the changed binding. The replacement never reads `Base`. Its instances have no `read` method. Offering `read` unconditionally on an unknown `Reader.<T>` would make a missing method look safe.

If the example saves `const Parent = Base` before declaring `Reader` and uses `extends Parent` instead, the empty replacement is a type error. Changing `Base` leaves `Parent` alone. The same applies to a class that already evaluated its heritage before the write. A prior assignment can establish a new constructor. A write to another binding, a skipped assignment or a copy of the same established constructor leaves the evidence intact. A possible change through a closure, reference or dynamic source matters when it can reach the binding.

```js
let reads = 0;
class Source { read(): uint8 { return 1; } }
function choose() { ++reads; return Source; }
class View<T: type> extends choose() {}
class View<uint8> {}
const Special = View.<uint8>;
const before = reads;
const Ordinary = View.<string>;
const Again = View.<string>;
String(before) + "/" + String(reads);
```

The result is `"0/1"`. The case skips `choose()`. The primary calls it once and the last application reuses the constructor. A checker must never call `choose()` to discover a possible promise.

## Which ancestor contributes

| Evidence in the primary | Requirement on the replacement |
| --- | --- |
| `extends A.<uint8>` or a saved alias of that application | Include the [selected ancestor body](selected-class-members.md), including any extra members. An inherited instance field masks a derived prototype method. The same body supplies a forwarded constructor. |
| `extends A.<T>` with an open selector | Preserve the ancestor's common contract, with its parameters expressed in terms of the primary's parameters. A member added only by `A<uint8>` never enters that contract solely because the replacement fixes `T` to `uint8`. |
| A matching partial established before the family is published | Include its inherited methods. A preceding registration in the same activation or a completed dependency can supply the evidence. A skipped, uncertain or later registration cannot retroactively add obligations. Ordinary [partial member ownership](partial-member-ownership.md) still determines what a receiver can use. |
| A family imported directly or through a re-export | Use the producer's published members, parameter declarations and constructor signatures. A consumer's partial cannot rewrite them. |
| An unresolved primary superclass | Check the independent promises. An unseen parent supplies no extra required key or signature. The selected case can have its own unresolved superclass, which is checked against the actual constructor when it runs. |

Read and write types are checked independently. For example, an inherited getter returning `U` and a setter accepting `U` or `string` require both capabilities. With `U` fixed to `uint8`, a getter returning `uint8` and a setter accepting only `uint8` would reject a previously valid string store. Forwarded constructors retain optionality, defaults, accepted counts and reference modes. Closing the class's `T` leaves a method's own `T` alone. Each ancestor, enclosing activation and case capture supplies its own bindings.

## When a field can hide a prototype member

```js
let reads = 0;
class Source { read: uint8 = 7; }
function choose() { ++reads; return Source; }

class View<T: type> extends choose() {
  read(x: uint8): uint8 { return x; }
}
class View<uint8> { read: uint8 = 8; }

const Special = View.<uint8>;
const before = reads;
const Ordinary = View.<string>;
String(before) + "/" + String(new Special().read) + "/" + String(new Ordinary().read);
```

The result is `"0/8/7"`. Defining `Special` skips `choose()`. Constructing an `Ordinary` puts `read` on the instance, ahead of `View`'s prototype method. Calling `new Ordinary().read(1)` tries to call the number `7` and throws `TypeError`.

An editor can complete `read` on a `View.<T>`. It should offer the call signature only where the lookup supports it. The family requires a public `read`, so an empty replacement, a protected member or a private `#read` fails. The primary's method alone cannot promise a particular value, setter, argument list or reference mode through that instance lookup. A known receiver of `View.<uint8>` has the replacement's numeric field. An independently required interface method would still require a compatible implementation.

| What is known at the declaration | What to check |
| --- | --- |
| `extends Source` or a fixed ancestor application supplies `read` as an instance field | Use that field's read and write contracts. Supplying only the hidden method would fail. |
| The primary declares its own `read` data field | Keep that field's contract even over an unknown superclass. Existing field redeclaration rules apply when the superclass is known. |
| An unevaluated field key can be `"read"` or `"tag"` | Either key can hide a prototype member. A method named `save` keeps its signature. A private field, static field or accessor backing slot supplies no public instance key. |
| An open ancestor application has a case that adds a `read` field | The field can hide a derived prototype member. Its possible presence adds no new required key. A fixed ancestor application uses the selected body. |
| The **replacement** computes a field key or selects a parent | Compare the actual field, if present, before publication. An independently wrong field or constructor still fails early. |

A computed name can already have run when the unapplied family was published. That earlier result belongs to the family definition. Comparing a replacement never repeats that work or treats the earlier key as a prediction of the key a fresh primary application would compute.

The distinction concerns [ordinary instance lookup](open-method-overloads.md). It leaves the method body, override checks and the starting point of `super` lookup intact. A constructor returning another object affects [what construction proves](selected-class-members.md). That return alone adds no declared storage to the family.

## When the last check runs

Reject a known mismatch when the declarations are checked. If a capture is still open, check it at a known application. A later Script, an erased operand or an enclosing generic activation can supply the first concrete bindings at runtime. Complete any remaining comparisons against the selected body's effective declarations and applicable partials before caching its constructor.

```js
class Source<U: type> { read(x: U): U { return x; } }
class View<T: type> extends Source.<T> {}
class View<const E> { read(x: string): string { return x; } }
const Family: any = View;
let result;
try { Family.<uint8>; } catch (e) { result = e.name; }
const Good = Family.<string>;
result + "/" + new Good().read("ok");
```

The result is `"TypeError/ok"`. Failure keeps any effects of the selected definition and leaves no completed cache entry. The comparison examines declarations without constructing an instance, reading a property, invoking a getter or running a parameter default. A valid replacement still follows the [ordinary call and reference rules](fresh-identity.md#when-does-a-replacement-satisfy-its-primary). No borrow is extended and no reference target is widened. Relinking a constructor can change a later `super()` call without changing which base was evaluated at class definition.

## Design choices

The [ECMAScript class definition algorithm](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation) evaluates an ordinary heritage expression as part of defining that class. The proposal decides which body to define first. Rust's [trait bounds](https://doc.rust-lang.org/reference/trait-bounds.html) describe what generic code can assume. Its [trait implementations](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementations) must provide required items. Rust has no matching operation that runs a JavaScript superclass expression or reopens a prototype. The analogy concerns obligations and parameter scope.

### Which primary obligations survive selection?

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Evaluate both bodies' heritage | Rich completions can cause an unexpected throw or counter increment. | Neither ECMAScript class definition nor Rust bound checking evaluates a discarded parent. | Extra effects, shapes and invalidation on each cache miss. | Executes unused code that can invalidate a reference. | Reject because the extra evaluation is observable. |
| Freeze every declaration-time superclass value | Completion keeps the old method and rejects calls to the new one. | Rust type arguments are stable. A JavaScript binding can be read again. | Reuses one shape assumption that can be false on the next application. | Loses the actual field or callable contract after a write. | Reject because different applications can have different parents. |
| Ignore inherited obligations | Completion loses methods even through a saved parent. A bad case fails at first use. | Rust retains bounds across implementations. | Cheap declaration check, fewer common facts for inline caches. | Drops required signatures and reference modes. | Reject because stable callers lose valid guarantees. |
| Require an explicit stable parent for all replacements | Simple rule but an effectful, unused parent blocks an otherwise valid case. | Rust needs expressible bounds. ECMAScript permits computed heritage. | Predictable shapes, fewer legal programs. | Sound for admitted families but rules out valid independent obligations. | Reject as an unconditional restriction. |
| Recompute a hypothetical primary after selection | An extra ancestor case or later partial can invalidate a previously valid replacement. | Rust bounds are stated before choosing an implementation. JavaScript supports late extensions. | Repeated selector walks and dependencies on unrelated prototype changes. | Adds obligations absent from the published family. Replaying effects is unsafe. | Reject because the importer's extension order would affect validity. |
| Preserve the independently established family contract | Completion exposes common members and refines them on known receivers. A wrong fixed signature fails early. | Rust separates required items from implementation details. ECMAScript supplies the actual evaluation order. | Cache declaration evidence and the selected constructor. Use ordinary shape guards for later property reads. | Preserves known reads, writes, forwarding and reference invariants. Skips unused effects. | **Recommend.** The producer and its consumers agree on the family contract. |

### What does a potentially hidden prototype member promise?

ECMAScript [defines public fields on the receiver](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-definefield) and [looks there before consulting the prototype](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget). Rust [distinguishes a method call from calling a function stored in a field](https://doc.rust-lang.org/reference/expressions/field-expr.html). In Rust, `x.read()` and `(x.read)()` make different requests. JavaScript takes both through the property lookup. Rust's required trait items are a better analogy for independently declared obligations.

| Direction | Ergonomics and mistakes | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Always require the prototype signature | Completion suggests a call that can hit a number. Rejects the working field above. | Rust method syntax can select the method directly. JavaScript cannot. | Simple metadata, but a prototype-only inline cache still needs a guard against nearer storage. | Treats a hidden descriptor as proof of a callable and its receiver. | Reject because the primary itself need not deliver that capability. |
| Forbid any possible masking | Predictable calls at the cost of rejecting unrelated dynamic parents and computed names. | Rust separates these lookups. ECMAScript permits the collision. | Uniform layouts for admitted classes, costly restrictions on existing dynamic code. | Avoids ambiguity by rejecting legal field definitions. | Reject because uncertainty alone would make a declaration invalid. |
| Run or sample the unused primary | Apparently precise completion can change after the next parent read. | Neither Rust trait checking nor ECMAScript property lookup constructs a speculative receiver. | Extra allocations and effects before a shape can be cached. | Can run arbitrary code and invalidate a reference while checking. | Reject because skipping the primary is observable. |
| Drop the whole member | A typo can become a missing key discovered at use. | Rust retains required items. A JavaScript field masks a key without removing it. | Fewer checks at publication, more missing-property paths at use. | Loses presence and independent obligations, including reference modes. | Reject because the declared public key remains established. |
| Require the key and each independently established capability | Complete the name. Give signature help on established lookups and reject a missing key at the earliest supported point. | Combines ECMAScript lookup order with Rust's distinction between obligations and representation. | Carry possible field keys in class metadata. Compare on a cache miss. Ordinary shape guards suffice for reads. | Preserves known storage, interfaces, constructors and reference checks. An uncertain lookup grants no borrow or lifetime extension. | **Recommend.** Producers and consumers use the same evidence without executing an unused body. |

### Where should dependent comparisons happen?

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Stop after static checks | An erased alias can publish a case that rejects a suggested argument. | Rust checks statically known obligations. JavaScript can discover a family at runtime. | No admission cost, unreliable dispatch assumptions. | Leaves open constructor, setter and reference obligations unchecked. | Reject because later Scripts can cross the same boundary. |
| Wait for each member use | A valid-looking constructor can fail well after selection. Unused missing members escape. | ECMAScript property lookup is dynamic. Rust rejects missing required items earlier. | Checks in hot property and call paths complicate inline caches. | Cannot establish the whole contract before a value escapes. | Reject because a failed specialization may already be cached. |
| Check closed facts early and finish at publication | Precise autocomplete and early errors where possible. A bad dynamic application fails at selection. | Combines Rust's required items with ECMAScript's evaluated class identity. | Compare remaining evidence on a cache miss. No new instance slots or per-call guard. | Uses actual declarations in their own environments. Existing liveness checks still apply. | **Recommend.** Failed publication can be retried and a success is reusable. |
