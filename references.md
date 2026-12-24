# References and Borrowing

A `ref` is a borrow: a temporary handle to a storage location — a variable, an object property, or an array element — that reads and writes through to the original rather than to a copy. It is what lets a function mutate its caller's value, a loop write into an array in place, and a value-type element be updated without copying it out and back. This document defines the `ref` model and, at the end, the deliberate choice that separates it from Rust's: a `ref` is checked by simple liveness rules, not by a borrow checker with lifetimes.

This builds on [rbuckton's refs proposal](https://github.com/rbuckton/proposal-refs); the difference is that references here have operator overloading, so there is no exposed `value` property to go through.

## No observable identity

A reference has no observable identity. Every operation applies to the value it refers to, so `typeof`, `Reflect.typeOf`, `===`, and `instanceof` all see the referenced value and never the reference itself, and a reference cannot be stored in a binding that outlives it, a field, an array, or a collection. There is therefore no way to distinguish a reference from the value it refers to, which is what makes it a storage location and an index rather than an object. Nothing is allocated when one is created or passed.

## Reference parameters

A `ref` parameter binds to the caller's location, so a write in the callee is a write in the caller:

```js
function f(ref a: int32) {
  a++;
}
let a: int32 = 0;
f(ref a);
a; // 1
```

A property is just as concise, and destructuring supports references too:

```js
const o = { a: 0 };
f(ref o.a);
o.a; // 1

function g({ (ref a: int32) }) {
  a++;
}
g(o); // Not `g(ref o)` - see below
o.a; // 2
```

The argument is `g(o)`, not `g(ref o)`. What the pattern borrows is the location of `a` *on the object*, and the object arrives on its own: an object is a reference to a heap object already, so the callee can reach `o.a` without the caller lending its variable. `ref o` would mean something else entirely — lending the caller's *binding*, so that `o = somethingElse` inside `g` rewrites the caller's variable — and that is unrelated to reaching a member. It would also have no effect here: a parameter that is a destructuring pattern consumes its argument as a value, so a reference reaching one decays before the pattern is applied.

What can be borrowed is decided at the location, not at the property behind it. A variable, an array element, and an object property all qualify, and a property qualifies whether it holds data, is an accessor, is missing, or is answered by a `Proxy`: a read through the borrow is an ordinary get and a write an ordinary set, so borrowing an accessor calls the getter and the setter, borrowing an absent property reads `undefined` and creates it on write, and borrowing through a `Proxy` fires the traps as those operations always do. This is the only line that holds, because a property's shape is not fixed for the life of a borrow — a data property can be redefined as an accessor, or deleted, between the borrow and the write. What is refused is where no location exists at all: a private member, a `super` property, a property of a primitive (the wrapper a write would land on is discarded), and a [bit-field](memorylayout.md), which is a run of bits inside a scalar and addressable only by rewriting the whole scalar.

Borrowability does not authorize a descriptor that the receiver's backing contract forbids. An owned typed Array element is a data location: acquisition refuses remaining own accessors, and replacing established element data with an accessor is a TypeError. A refused replacement leaves an existing element reference live unless independent effects removed or relocated its storage. Ordinary object properties and named Array properties keep the accessor-location rules above. See [typed Array accessors](typed-array-accessors.md).

These exclusions are early type errors when syntax or static types prove them, including inside unused functions. They apply equally to a `ref` binding, rebinding, argument, and return. A known call result must return a reference to supply a location. When a property base or call result is unknown, the existing runtime check decides. A missing property, accessor, or Proxy-trapped property remains borrowable; this rule adds no lifetime analysis or temporary storage.

A union receiver or finite set of property keys can also prove a bit-field borrow impossible: reject when every selected class field lacks a byte address. Inherited and specialized field declarations retain this storage provenance. Mixed eligible/bit-field alternatives and unknown layouts keep the runtime check; a structural property does not become packed storage merely because its declared integer type is smaller than a byte, and neither does a field of a class that is not declared `value`, which has no layout for the field to be packed into: `class Flags { low: uint.<4>; }` is borrowed from as any class is, and `value class Flags` is not, whether or not it has a layout: a narrow field of a value class is a bit-field by its declaration, so whether it can be borrowed does not change when another field of the class does.

A known `ref e` has a reference type whose target is the declared location type. A reference return is checked against the declared return contract before the caller's value-context decay, using invariant reference compatibility. At an ordinary value parameter the reference decays first, so argument checking, overload selection and generic inference use the referent type. These checks do not read storage or change permission and liveness rules; unknown location types retain runtime checking.

Named argument mapping and rest distribution preserve this distinction: retain the original location, use the receiving parameter's reference or value contract, and keep final binding's liveness checks. [Distributing reference arguments](reference-argument-distribution.md) gives the required ordering and design alternatives, including mixed named calls and reference-run forwarding.

Final admission of a single reference parameter also compares its available declared location contract invariantly, including through an erased callable. The current value cannot narrow or widen established backing. [Invariant reference parameters](reference-parameter-invariance.md) specifies the runtime lookup, both parameter spellings, reference returns, dynamic limits and failure ordering.

## Reference iteration

Reference iteration requires array or [SoA](soa.md) storage. A statically known String, Set, Map, or generator is an early type error as its source, even though ordinary `for...of` accepts it. A union is rejected only when every member is ineligible; an unknown source is checked at runtime. Array aliases remain eligible, and the rule adds no general reference-iterator protocol.

A `for...of` binding can be a reference when iterating an array. Each iteration binds a reference to the element rather than a copy, so the loop writes in place. A typed array of value types is where this pays and where the storage rules below bite, but a slot is a location whatever it holds:

```js
const particles: [1000].<Particle>;
for (const ref p of particles) {
  p.velocity += gravity * dt; // Writes into the array
}
for (const p of particles) {
  p.velocity = 0; // TypeError: p is a copy of the element, and nothing reads it after this store
}
```

Without ```ref``` each iteration binds a copy, and a store to a copy that nothing reads afterwards is an error where it is written, since it can have no effect ([A store to a copy](README.md#a-store-to-a-copy)).

The reference is to the array slot, so writes through other aliases are visible during the loop. Liveness is enforced by two rules that catch different things at different moments.

Inside a `ref` loop, any operation that changes the container's length — `push`, `pop`, `shift`, `unshift`, `splice`, or assigning `length` — is a TypeError *at that operation*. The loop holds a reference for its whole duration, so the length is pinned for its whole duration; nothing needs to be counted to know a reference is live.

Outside a loop, a reference into storage that can relocate is invalidated when the storage relocates, and the next read or write through it is a TypeError. This is the rule that catches `reserve` and `withCapacity`, which change an allocation's capacity without touching its length and so are invisible to any length comparison. A reference to an element that has been removed is invalidated the same way: a reference names an element, not an address. A fixed-length `[N].<T>` and a placement-`new` allocation never move, so references into them are never invalidated.

Reference iteration is direct, index-based element access: it does not go through `Symbol.iterator`, so patching the iterator protocol does not affect it, and it allocates nothing, since there is no `{ value, done }` result object — which a reference could not be stored in anyway. It is defined for the built-in typed arrays, including `SoA.<T>` from the [structure of arrays](soa.md) extension, where a reference denotes a column set and an index rather than a contiguous element. A user-defined iterator yielding references is not supported; the `...` operator's yield type is a value type.

## Reference callback parameters

Function compatibility preserves the reference calling convention at every receiving position, including fixed and rest parameters. A `ref` parameter requires an argument even when its annotation is `any`; a reference rest can collect no arguments. A reference referent is invariant, so an assignment, callback or method override cannot silently replace a value parameter with a reference parameter, or widen or narrow the borrowed storage contract. The same markers participate in function-type identity. Explicit `any` at a value boundary remains dynamic. Passing a reference directly to a by-value parameter still decays normally; no wrapper invents a temporary location to adapt incompatible callable signatures.

`for...of` walks one array. Iterating several in step, mutating an element of each, is what a `ref` callback parameter is for. A container passes references into a callback, one per array, rebound each iteration:

```js
function zip<T: type, U: type>(a: [].<T>, b: [].<U>, callback: (ref x: T, ref y: U) => void) {
  for (let i: uint64 = 0; i < a.length; ++i) {
    callback(ref a[i], ref b[i]);
  }
}

zip(transforms, velocities, (ref transform, ref velocity) => {
  transform.x += velocity.vx * dt; // Writes into transforms
  velocity.vx *= drag;             // Writes into velocities
});
```

Nothing new is at work: these are the `ref` parameters above applied to array elements. The idiom exists because it is what a user-defined iterator yielding references would have been for, and it composes what the language already has rather than adding to it. The container decides what a reference means — an `SoA.<T>` passes a column set and an index, an ordinary array passes a slot — and the callback is written once against either.

What the language guarantees is that nothing is allocated. A reference has no identity and cannot escape its call, so passing one is passing a storage location and an index, a static property of every conforming program rather than something an optimizer must prove. Whether the *call* survives is a separate question. Engines inline a small callee at a monomorphic site today, and generic specialization helps, since `each.<Component.Transform, Component.Velocity>` is a distinct instantiation rather than one erased body shared by every caller. When the callback inlines, the calls disappear and the loop is the one that would have been written by hand; when it doesn't, the cost is one direct call per element with its arguments in registers, and no garbage. A program that needs the guarantee rather than the likelihood iterates the underlying arrays itself, as the column loops in the [entity component system](examples/ecs.md) example do where the arithmetic is dense.

## References to elements, and reference returns

A `ref` binding refers to an element of a value-type array, whether the element is a primitive or a value type class:

```js
const a: [].<int32>;
let ref b = a[0];
b = 10;
a[0]; // 10

value class A { a: uint32; b: uint32; }
const c: [10].<A>;
const ref d = c[0];
d.a = 10; // Writes into c[0]
```

A function can return a reference into an array, and reassigning a `ref` binding rebinds it to a different location:

```js
function first(a: [].<int32>): ref int32 {
  return ref a[0];
}
const a: [10].<int32>;
first(a)++;  // Post-increment mutates a[0] in place
a[0];        // 1

let ref b = a[0];
ref b = a[1]; // Rebinds b to a[1]; does not write a[0]
```

Rebinding requires a mutable reference binding: `let ref` and reference parameters qualify; ordinary bindings and `const ref` do not. A known invalid destination is an early type error even inside an unused function. The checker follows the nearest lexical declaration, including destructuring, loop bindings and closures, independently of the referent's type. Unknown destinations, including names an object environment may intercept, retain the runtime check.

Rebinding keeps the alias's declared type. A `uint8 | string` alias may be redirected to a `uint8` location, but a later string store still fails at that location's runtime boundary. Checking the destination's binding kind does not waive storage checks or the reference-liveness rules.

Module-level reference bindings use the same read-through rule. Imports, re-exports and namespace reads observe the current referent and retain its effects and liveness failures; export visibility does not grant assignment or rebinding permission to an importer. See [module reference bindings](module-reference-bindings.md) for the live-export versus expression-copy distinction and the design alternatives.

A known readonly origin also survives a local reference alias. Borrowing and reading it remain legal, but a store through the alias is an early type error when the origin establishes that the write is forbidden. This covers updates, compound stores, destructuring and iteration targets as well as `=`. Readonly covers the member's own storage: replacing a readonly member differs from changing a writable child of an object it refers to. A child of a value the member holds inline is the member's storage, so a store to it is refused too; through an alias that refusal is made when the store runs.

An alias of a `const` keeps its restriction in the same way, and so does an alias of a `const ref`, whatever that refers to. Reading it is fine, and a store through it is the error that a [store to the `const`](immutable-binding-stores.md) is.

```js
function unused(o: { readonly x: uint8 }) {
  let ref p = o.x;
  const n: uint8 = p; // A read is permitted.
  // p = 2; // Early TypeError: p still denotes the readonly member.
  let local: uint8 = 1;
  ref p = local;
  p = 2; // The new location is writable; p's declared type is unchanged.
}
```

An alias of another reference binding follows that binding's current location, including later rebinding. The checker joins known origins across branches and loop back edges. It must not use a stale origin for a captured binding that can be redirected; unknown origins keep the runtime boundary. Constructor permission belongs to the function performing the write and does not travel into a callback with the borrow.

A reference argument or return is not rejected merely because its recipient might write. This preserves existing read-only helpers without adding readonly-reference syntax or interprocedural effect inference. Origin information never revives an invalid reference or removes its storage/liveness checks.

`first(a)++` works because a call that returns a `ref` is not decayed in a position that consumes a *location*. There are three categories: the operand of `++` or `--`, a borrow source, and an assignment target. Borrow sources include `ref` arguments, reference-binding initializers and rebinding sources: `g(ref first(a))`, `let ref p = first(a)` and `ref p = first(a)` pass the returned location straight on, with its liveness obligations intact. Parentheses preserve that context. Everywhere else the returned reference decays as usual — `let v = first(a)` copies the element's value, and `typeof first(a)` is the element's type. A call in one of these positions whose return type is not a `ref` type is refused before the program runs where the type is known, and is a TypeError at the operation where it is not.

The third is the widest of them: `first(a) = v` stores through the location, and so does every form that assigns to one — a compound or logical assignment like `first(a) += 1`, an element or property of a destructuring assignment at any depth, and the target of a `for...of` or `for...in` head. These all follow from a single rule about whether a call may be a target, so no position needs its own.

An explicitly typed union of callable alternatives that each return a `ref` supplies alternative locations, not one location whose declared type is the union. Reading joins the referent value types; writing must satisfy every reachable known destination after narrowing. Thus a getter of `ref uint8` or `ref string` cannot receive a String through its result merely because the latter location would admit it. A single `ref (uint8 | string)` remains one union-typed destination and can receive either admitted value. Each destination applies the ordinary conversion and fresh-literal rules independently.

Array, tuple and finite-key member selections supply alternative locations under the same write rule, including when borrowed into local aliases. Generic substitution reaches the target of `ref T`, so specializing at `uint8` gives a `ref uint8` location for reads, stores and further borrows. Substitution preserves the reference and its existing identity and liveness obligations.

These write obligations follow local reference aliases, chains and known rebinding/flow joins. Rebinding retains the alias's declared read type but updates the storage contracts a write must satisfy. Captured rebinding and unresolved origins withdraw stale facts under the existing provenance rules; they never refresh a stale reference. The distinction applies to assignment, compound/logical assignment, updates, destructuring and iteration targets without granting a new reference capability. An unknown callee or explicit `any` boundary keeps runtime enforcement. Known non-reference alternatives still cannot supply locations, and the rule that mixed inferred reference returns decay to values is unchanged.

The location a `ref` return names can be anything the callee could reach, including one of its own locals. The collector owns the lifetime: an environment stays alive while anything refers to it, so a reference to a local outlives the call that made it for exactly the reason a closure over that local does.

## The escape rule

Everything above rests on one rule: **a reference may not outlive the access that produced it.** The rule needs no checker, because the grammar and decay enforce it between them. The `ref e` form exists in exactly three places — an argument, a return, and the binding forms — so writing a reference into anything that stores, a variable on the right of `=`, a field, an array element, a collection, is not a type violation to detect but a sentence the language cannot say: a syntax error, rejected before the program runs.

```js
let escaped;
// for (const ref p of particles) { escaped = ref p; } // SyntaxError: `ref` has no expression form here
let saved;
// zip(transforms, velocities, (ref t, ref v) => { saved = ref t; }); // SyntaxError: `ref` has no expression form here
```

The indirect routes are closed by decay. Writing `saved = t` inside the callback is legal and copies the element's value, because a reference reaching any value-consuming position decays to the value at its location first; what `saved` holds afterwards is a value with no tie to the array. There is no third route: a reference is either in one of the three forms, or it has already decayed.

This is what keeps a reference a *location* rather than a heap object. A reference parameter is valid for the duration of its call and no longer; a `ref` binding is valid for its scope, and the array it points into may not be resized or moved while it is live.

## Why liveness rules instead of a borrow checker

Rust reaches the same in-place mutation with `&mut T`, and pays for it with a borrow checker and lifetimes: every reference carries a lifetime the compiler tracks, aliasing a mutable borrow is forbidden, and functions annotate how their references' lifetimes relate. That machinery buys compile-time memory safety without a garbage collector — the reference can never dangle because the borrow checker proves the referent outlives it.

This proposal does not need most of that, because the collector already owns object lifetime. A `ref` cannot dangle in the Rust sense: the array it points into is a garbage-collected object that stays alive as long as any reference to it exists. What remains to prevent is a reference into *storage that moves* — a variable-length array reallocating — or a reference escaping the scope where its location is valid, and those are exactly the rules above: the loop rule and the relocation rule for movement, and the grammar plus decay for escape. Neither needs a lifetime system; each is computed from state the container already keeps, its length and whether its allocation has moved, so no reference has to be discoverable from the container it points into.

That last point is why borrow *counting* was not the design. A count incremented per live reference would have to be decremented when each dies, and a reference reachable only from a suspended generator that is never resumed dies without any code running — the count would never come back down, and the container would be permanently unresizable through no program's fault. Both rules here read container state instead, so an abandoned reference simply stops being used and nothing has to notice.

The trade is deliberate. There is no lifetime annotation to write and no aliasing rule to satisfy, so two `ref` parameters may alias the same element and a `ref` loop may read other elements freely — which is sound here precisely because the collector, not the borrow checker, guarantees the referent's existence. What is given up is Rust's compile-time data-race freedom, which the borrow checker also provides; concurrent mutation of shared value types is governed instead by the [threading](threading.md) extension's `shared` types and atomics. Within a single agent, a `ref` is a borrow with the ergonomics of a pointer and the safety of a bounds-checked, collector-backed location.
