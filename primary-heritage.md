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

### Where should dependent comparisons happen?

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Stop after static checks | An erased alias can publish a case that rejects a suggested argument. | Rust checks statically known obligations. JavaScript can discover a family at runtime. | No admission cost, unreliable dispatch assumptions. | Leaves open constructor, setter and reference obligations unchecked. | Reject because later Scripts can cross the same boundary. |
| Wait for each member use | A valid-looking constructor can fail well after selection. Unused missing members escape. | ECMAScript property lookup is dynamic. Rust rejects missing required items earlier. | Checks in hot property and call paths complicate inline caches. | Cannot establish the whole contract before a value escapes. | Reject because a failed specialization may already be cached. |
| Check closed facts early and finish at publication | Precise autocomplete and early errors where possible. A bad dynamic application fails at selection. | Combines Rust's required items with ECMAScript's evaluated class identity. | Compare remaining evidence on a cache miss. No new instance slots or per-call guard. | Uses actual declarations in their own environments. Existing liveness checks still apply. | **Recommend.** Failed publication can be retried and a success is reusable. |
