# Standard Library Signatures

This document collects typed signatures for the standard library's generic methods. These are signature listings rather than new features: every method here already exists, and the signatures state how element and key types flow through, so fully typed call sites infer their callbacks and engines can specialize the loops. Declarations use ```<...>``` and applications use ```.<...>``` per the main proposal, and the dotted ```function Object.groupBy<...>``` form below is spec-style shorthand for adding a typed overload to an existing function, as used in the primitive metadata document for ```Math.sqrt```. The same dotted form names a nested class, as ```class Temporal.Instant``` does in the [temporal](temporal.md) extension. Every parameter name a signature here writes is addressable at an application site as a [named type argument](generics.md#named-generic-arguments) — ```Map.<V: uint8, K: string>``` binds by the names ```Map.<K, V>``` declares — and a name no signature declares is refused there, exactly as a misspelled call argument is.

Existing Array methods keep ordinary coercion for relative-index and count arguments. For example, `a.at(-1)` selects the last element, `a.at()` selects the first, and a typed numeric argument is read as its quantity. These positions are not the counts that `length` and `reserve` take: negative positions, omission, coercion effects and errors keep the base operation's meaning. Search elements and stored values still meet their element contracts. The result of `at` is the element type or `undefined`, because an index may select no element. In typed code a position that may be missing is refused where the operation needs one, as in `users.splice(i, 1)` for an `i: number | undefined`; an optional one, such as the start of `slice`, takes it ([Values that may be missing](missing-values.md)). Typed bracket access and window bounds retain their separate rules.

## Proved Library Operations

A proved string replacement checks a callable replacement against the arguments actually supplied. For a string search, these are the matched string, numeric offset and whole input string, with an `undefined` receiver. Ordinary conversions, defaults and rests apply. A search with no matches supplies no callback inputs. RegExp captures and a custom `Symbol.replace` protocol need their own argument proof; a replaced method does not inherit the intrinsic's behavior.

Implicit string conversions in proved library operations use ordinary `ToString`. A participating Symbol at a reached conversion is an early type error, such as `s.includes(symbolValue)` or `array.join(symbolValue)`. Numbers remain convertible, and explicit `String(symbolValue)` remains valid. Prove lookup and earlier stages before applying this judgment.

A proved typed array or window `set` reads an array-like source by index. Establish its length, converted offset, bounds and reached reads, then check each copied value at its destination storage boundary. Empty copies have no element obligation. An earlier range error takes precedence over an incompatible element; a custom iterator says nothing about these indexed reads. Unknown getters, replaced methods and storage effects remain dynamic, with ordinary overlap and reference-liveness rules.

A proved `Object.create` or `Object.setPrototypeOf` rejects a participating prototype argument known to be neither an Object nor `null`. Keep `Object.setPrototypeOf`'s earlier target-coercibility check and its valid non-nullish primitive targets. This does not adopt the target into a structural type.

`Reflect.defineProperty` and `Object.defineProperties` preserve the same typed own-data boundaries as `Object.defineProperty`. The Boolean result of the reflective form does not bypass conversion. The plural form validates all descriptors before applying the first definition: a malformed later descriptor or unknown descriptor getter cannot be ignored to diagnose an earlier value store.

A proved grouping result retains both its callback key contract and the source's established iteration contribution. Each group is a fresh ordinary array of those yielded values. `Map.groupBy` retains the callback keys; `Object.groupBy` applies `ToPropertyKey`, preserving Symbols and converting other primitive keys to strings. Check a receiving annotation through normal conversion/adoption, without pretending the fresh collection already carries an invariant type stamp. Unknown results and empty sources do not establish incompatible nonempty groups.

The same proof that supplies inputs to synchronous `Array.from` also supplies its result element contract: the mapper's established result, or the source's iteration contribution for identity mapping. Check that result at a receiving type's ordinary conversion boundary. A String result cannot silently become `[].<uint8>`. An empty source does not establish an incompatible produced element, and knowing a result's initial length does not make it fixed storage. Unknown results, replacement operations and unavailable effects retain runtime checking. `Array.fromAsync` keeps its distinct await stages.

A proved `Reflect.apply` checks target callability, the receiver and its forwarded arguments under the ordinary call binder, including overloads, defaults, rests and reference decay. Its list is array-like, not necessarily iterable; establish its positional reads and effects. A proved `Reflect.construct` separately checks target and newTarget construction capability and binds arguments to the target's constructor. A custom newTarget does not change which parameter contract runs or prove the ordinary target instance type. Do not import direct `new`'s abstract-instantiation restriction into the newTarget judgment. Replacements, proxies, unknown list reads and `any` stay dynamic; neither helper extends reference lifetimes.

Mutable built-ins contribute these checks only when the actual selected operation and relevant receiver, argument and storage facts are established. Account for earlier scripts, shadows, prototype replacement, evaluation order, implicit conversions and possible concurrent interference. A familiar name or a runtime inline-cache guard alone cannot justify rejecting a source text. The methods of a typed array are the exception: the type of the receiver gives them their signatures, by which arguments, callbacks and results are judged, while a wrong length, a dead test and a check that is left out still need the proof ([Methods of typed arrays](array-methods.md)). Unknown effects and explicit `any` retain runtime checks. Checking runs no ordinary getter, setter, callback, conversion or thread body.

For intrinsic `call` and `apply`, check the forwarded target's arguments and receiver. `apply` reads an array-like argument list, not an iterator. For intrinsic `bind`, check the fixed arguments and retain an established residual signature; do not require arguments left for a later call. These built-in boundaries decay reference arguments, so forwarding does not recreate a borrow. Ordinary overload selection and generic binding still apply.

Typed Atomics operations check their known target categories and established operand conversions. Bitwise and wait operations require integer targets, while supported arithmetic operations also admit floats. `shared` is not required. Atomics keeps its first-argument reference exception. A possibly skipped conversion, such as `compareExchange`'s replacement on a non-match, cannot alone justify rejection. These checks change neither memory ordering nor reference liveness.

A proved `Object.assign`, `Reflect.set` or `Object.defineProperty` must preserve an established typed own-data boundary. For example, `Object.assign({ (x: uint8): 0 }, { x: "s" })` is an early type error with the original helper and these fresh data literals. A valid value or unrelated untyped property remains legal. Establish the actual copied properties, descriptors and receiver; structural membership does not establish ownness or enumerability. Check writes in execution order: a later source cannot undo an earlier failed write. Unknown getters, proxies, source contents or a distinct reflective receiver remain dynamic, and no helper gains permission to replace protected storage.

A proved selected function also exposes whether it is generic. Explicit arguments on the original nongeneric `Object.keys`, including a proved alias, are an early type error. `Object.values`, `Object.entries`, `Array.from` and `Array.of` keep their declared generic parameters. A replacement function is checked under its own contract.

A proved `Promise.all`, `race`, `any` or `allSettled` requires synchronous iteration. A participating known non-iterable input is an early error; an iterable of ordinary values is valid and need not contain Promises. Unknown inputs, replacements and effects retain the original runtime rejection behaviour.

A proved `Array.from`, `Array.fromAsync`, `Object.groupBy` or `Map.groupBy` checks callback callability and the arguments of each established invocation, including its index and receiver. Use the ordinary value boundary, with defaults, rests and permitted conversions; numeric indices can convert to `string`. An omitted or `undefined` Array mapper means identity mapping, while grouping always requires a callback. An empty source does not invoke a callback merely to test its element contract. `Array.fromAsync` uses its own await stages for input values and mapper results. Immutable tuple Composites can supply position facts; mutable array storage alone cannot establish what its iterator yields. Inferred callback results do not replace validation of explicit parameter contracts.

## Numeric Library

The Math functions are overloaded over the numeric types with declared, checked returns. The normative listing lives in the specification's numeric library clause; the rules it follows:

- Every signature takes all of its numeric parameters at one type ```T```. Mixing two typed widths matches no signature and is a TypeError; the conversion is written. A literal beside a typed argument takes the parameter's type where it fits, so ```Math.max(a, 3)``` on a ```uint8``` is a ```uint8``` and ```Math.max(a, 300)``` does not compile.
- A declared return is a checked boundary, so an integer result that does not fit throws a RangeError. ```Math.pow(uint8(2), uint8(10))``` throws where ```uint8(2) ** uint8(10)``` wraps to 0 - the same split as ```Math.addChecked(a, 1)``` against ```a + 1```, and deliberate: the operator is the cheap wrapping form, the named function the checked one. A float result rounds at its own width and overflows to an infinity, as float arithmetic already does; a decimal result raises a RangeError outside its exponent range, as decimal arithmetic already does.
- ```Math.sqrt``` and ```Math.cbrt``` on an integer type are the integer roots, truncated toward zero exactly as integer ```/``` truncates, and as [BigInt Math](https://github.com/tc39/proposal-bigint-math) specifies for ```BigInt.sqrt``` and ```BigInt.cbrt```; ```Math.sqrt``` of a negative integer value is a RangeError, and integer ```Math.pow``` refuses a negative exponent. The bigint rows match that proposal value for value, so the two compose if it advances. The transcendentals have no integer counterpart and no integer rows; ```Math.sin(float64(n))``` writes the promotion it means.
- ```Math.clz``` counts leading zeros at the argument's own width for every sized integer type, so ```Math.clz(uint8(1))``` is 7; it agrees with ```Math.clz32``` at 32 bits and replaces it in most typed code, ```clz32``` remaining the 32-bit field count. It takes no ```bigint```, which has no width to count from the top of. ```Math.imul``` returns an ```int32``` whatever integer type its arguments carry; ```Math.clz32``` preserves its argument's type up to 32 bits; ```Math.fround``` and ```Math.f16round``` take only the float families; ```Math.random```'s typed form is ```Math.random.<T>()``` in the [random](random.md) extension; the constants stay ```number```.
- Annotating the destination of a literal call is a specialized call, not a conversion: ```const a: uint8 = Math.pow(2, 10);``` resolves at ```uint8``` and throws, while ```uint8(Math.pow(2, 10))``` is the untyped call followed by a wrapping cast and is 0. A typed argument under a different destination type needs a cast, whose placement picks the computation: ```float64(Math.sqrt(10n))``` is the integer root converted, exactly 3, and ```Math.sqrt(float64(10n))``` is the real root, 3.1622 and change.

The numeric predicates gain the same per-type answers, returning ```boolean```. When an established selected intrinsic contract fixes the answer, the ordinary call type is the literal `true` or `false`, shared by inference and deciding positions such as equality, match and switch. This requires a proved callee origin: shadowing or replacement cannot inherit the intrinsic's answer merely from its spelling, and an untyped binding does not gain an inferred contract. ```isNaN``` and ```isFinite``` are constants at the integer, bigint, and rational types and value tests at the float and decimal types. ```Number.isNaN```, ```Number.isFinite```, ```Number.isInteger```, and ```Number.isSafeInteger``` answer for the mathematical value, so ```Number.isNaN(x)``` on a ```float32``` NaN is true and ```Number.isInteger(i)``` on an ```int32``` is true, where today both are false because a typed value is not a Number. ```Number.isSafeInteger``` of an ```int64``` past 2^53 is false because the value is out of safe range, not because a payload lost precision.

## Identity

The wrapper that means *no wrapper*, used by the [higher-kinded](higherkindedtypes.md) iteration types and by anything else parameterized over one:

```js
type Identity<T: type> = T;
```

It is an ordinary generic alias rather than a built-in, because nothing about it is built in. ```Identity.<uint8>``` is ```uint8```.

## Iterables

An optional iterator-result property `value?: T` reads as `T | undefined` on a possible non-terminal result. Preserve that absence alternative in loops, spreads, destructuring and delegation, then apply the selected protocol's await stages. A real async iterator does not separately await its yielded value for `for await`; async-from-sync does. Required truthy `done` removes a yield contribution, while a delegated completion is checked where consumed. Optionality alone is not a reason to forget the known type.

Synchronous iteration can use the iteration operator. Async iterables expose the standard symbol method.

```js
interface Iterable<T: type> {
	*operator...(): T;
}

interface AsyncIterable<T: type> {
	[Symbol.asyncIterator](): AsyncIterator.<T>;
}
```

```Iterator<T, R, N>``` is the other half of the pair - it declares ```next```, returning an ```IteratorResult<T, R>``` - and ```IterableIterator<T, R, N>``` inherits both. A bare argument is the element type, so ```Iterator.<T>``` below is ```Iterator.<T, void, void>```.

## Iterator Helpers

The helpers are defined on the ```Iterator``` class, which declares that it implements ```IterableIterator<T, R, N>```. Every method returning an iterator returns the class, so a chain stays on the fast path: a declared implementation is checked at the declaration and by brand afterwards, where a hand-written iterator entering the chain pays one structural check on the way in.

```js
class Iterator<T: type, R: type = void, N: type = void> implements IterableIterator<T, R, N> {
	map<U: type>(callback: (value: T, index: number) => U): Iterator.<U> { /* … */ return undefined; }
	filter(callback: (value: T, index: number) => boolean): Iterator.<T> { /* … */ return undefined; }
	take(limit: uint32): Iterator.<T> { /* … */ return undefined; }
	drop(limit: uint32): Iterator.<T> { /* … */ return undefined; }
	flatMap<U: type>(callback: (value: T, index: number) => object & (Iterable.<U> | Iterator.<U>)): Iterator.<U> { /* … */ return undefined; }
	reduce<U: type>(callback: (accumulator: U, value: T, index: number) => U, initial: U): U { /* … */ return undefined; }
	reduce(callback: (accumulator: T, value: T, index: number) => T): T { /* … */ return undefined; }
	toArray(): [].<T> { /* … */ return []; }
	forEach(callback: (value: T, index: number) => void): void { /* … */ }
	some(callback: (value: T, index: number) => boolean): boolean { /* … */ return false; }
	every(callback: (value: T, index: number) => boolean): boolean { /* … */ return false; }
	find(callback: (value: T, index: number) => boolean): T | undefined { /* … */ return undefined; }
}
```

The `flatMap` result spelling denotes the flattenable-object domain of `GetIteratorFlattenable(result, reject-primitives)`: an object iterable or a direct iterator object. It excludes primitive strings as well as numbers, null and other primitives. When `Symbol.iterator` is nullish, the object's own `next` protocol is used. A known result that cannot satisfy any selected path is an early error; an unknown or viable union alternative remains dynamic. This is independent of flattened-element inference and differs from Array `flatMap`, whose callbacks may return scalars. User methods with the same name retain their own contracts.

The two `reduce` signatures share one accumulator contract throughout each call. With no initial value it is `T`; otherwise solve `U` from the established initial value and contextual callback facts. Check the initial value, recurrence input, callback result and reduction result consistently. Numeric literal adoption, ignored callback parameters, reference decay and unknown inputs remain supported. An `any` callback result defers its value check while retaining known parameter checks. An empty iterator without an initial value still throws at runtime. These rules describe the synchronous helpers; they add no asynchronous assimilation.

```AsyncIterator<T, R, N>``` mirrors these with callbacks allowed to return ```Promise```-wrapped results and the terminal methods returning promises, e.g. ```toArray(): Promise.<[].<T>, any>```.

Two of these carry the shape the rest follow. ```map``` is the one that changes the element type, so its ```U``` is what every downstream callback infers from; ```toArray``` is the one that leaves the family, exchanging ```Iterator.<T>``` for ```[].<T>```, which is why a chain's annotation goes on the binding rather than on any step.

A fully typed chain infers every callback parameter and can be fused into a single specialized loop with no intermediate allocation:

```js
function* f(): int32 { yield* [1, 2, 3]; }
const a: [].<int32> = f().map(x => x * 2).filter(x => x > 2).toArray();
// f() is a Generator.<int32, void, void>, which satisfies IterableIterator<int32>
// map gives an Iterator.<int32> with x: int32; filter keeps it; toArray leaves for [].<int32>
```

## Building From an Iterable

```Array.from``` and ```Iterator.from``` carry an element type through. The first parameter is the same ```Iterable.<T>``` the grouping functions take, so a typed array, a collection, a generator and a string all reach it by the interface they already declare:

```js
function Array.from<T: type>(items: Iterable.<T>): [].<T>;

function Array.from<T: type, U: type>(
	items: Iterable.<T>,
	mapFn: (value: T, index: number) => U
): [].<U>;

function Iterator.from<T: type>(items: Iterable.<T>): Iterator.<T>;
```

The mapped overload takes its result from the callback, exactly as ```map``` does.

**A callback's index is a count**, and so it is of the [index type](README.md), ```number```: the type of "every count a CONTAINER reports or accepts: an array's ```length```, its ```capacity```, an index used to read or write an element, the length of a view over a buffer, and the ```size``` of a keyed collection". A program can compare it with a ```length``` without a conversion. The search methods of arrays and strings give a position of the same type, and ```undefined``` when they find nothing and typed code asks ([Searches](searches.md)).

An **untyped** source yields an untyped result. Where ```T``` cannot be determined the call has no static type at all, rather than one naming ```any``` in the element position — ```[].<any>``` would claim a typed array where the program built an ordinary one.

```Array.of``` is the same element type gathered from arguments instead of from an iterable:

```js
function Array.of<T: type>(...items: [].<T>): [].<T>;
```

## Reading an Object's Own Properties

```js
function Object.keys(o: object); // fresh ordinary Array of string keys
function Object.values<V: type>(o: { [key: string]: V }): [].<V>;
function Object.entries<V: type>(o: { [key: string]: V }): [].<[string, V]>;
function Object.fromEntries<V: type>(entries: Iterable.<[string, V]>): { [key: string]: V };
```

The fresh arrays created by `Object.keys`, `Object.getOwnPropertyNames` and the ordinary string-separator path of `split` start with string elements. Their length is a Number and ordinary writes can introduce other values. A receiving annotation such as `const names: [].<string> = Object.keys(o)` adopts the actual array, including an empty one, using the existing typed-storage rules. A custom `Symbol.split` returns its own value.

The choice turns on two independent observable operations. A Number counter can compare with the fresh array's length. A numeric value pushed before adoption remains a Number. The default `split` and borrowed key-producing functions obey the same rule. A custom `Symbol.split` returns its own value.

| Direction | Consequence for source code, type safety and execution |
| --- | --- |
| Stamp all results or rewrite the loop | Signature help can promise a string array, but raw writes convert and Number loops fail. Rewriting the harness fixes neither ordinary JavaScript nor the element change. |
| Choose the stamp from the lexical checking mode | Moving a function between modules can change its returned array. An alias to the same intrinsic could select another behavior. It requires tracking origins through every entry point. |
| Retain ordinary arrays and adopt at an explicit boundary | Existing code sees the ECMAScript array. The boundary checks the current contents and establishes the lifetime contract on that same array. A typed client can name its promised element type. One validation at adoption suffices. |
| Return a separate typed copy or wrapper | Typed and raw access can coexist, but identity and writes diverge across aliases. An explicit conversion can already request independent storage where that is the author's intent. |
| Widen comparisons or model the initial elements as permanently typed | Widening cross-family comparisons changes unrelated arithmetic. A claim about initial contents alone cannot constrain a later push. An inference refinement would need to end at every relevant mutation or escape. |

ECMAScript gives standard key producers ordinary arrays and specifies delegation to `Symbol.split`. TypeScript's library annotations assist static consumers without changing JavaScript arrays. Rust's typed containers constrain mutation at the container boundary. These distinctions favor an explicit receiving contract. The regression cases cover raw reads, mutations, identity through an alias, adoption failure and reflective invocation. [ECMAScript Object.keys](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.keys) | [ECMAScript String.prototype.split](https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.split) | [Rust Vec](https://doc.rust-lang.org/std/vec/struct.Vec.html)

```Object.keys``` answers strings whatever it is given, so it needs no type parameter. The other three carry the value type, and they are stated over an index signature rather than over a specific object type: a signature that named one would not describe the call a program actually writes, which is over an object whose properties are known individually. Where the argument's properties have differing types the value type is their union, which is what an index signature over that object already means.

**```Object.entries``` pairs a ```string``` with the value**, not a property-key union. The keys ```Object.keys``` reports are Strings — a Symbol-keyed property is not among them — so the pair's first position is ```string``` and not ```string | symbol```. ```Object.groupBy```'s key constraint is the other direction and is unaffected: it PRODUCES property keys, and those may be Symbols.

## Cloning

```js
function structuredClone<T: type>(value: T): T;
```

The clone has the type of what was cloned, where the clone is one. A typed class instance clones to an instance of its class: its fields are cloned, its private fields are copied, no constructor runs, and it is sealed as a constructed instance is, so the type survives the crossing, which is what the signature is for. A typed class over a built-in clones its built-in part as HTML clones that built-in, and fails where HTML does, for a ```Promise``` or a ```WeakMap```.

Everything else follows HTML. A ```Date```, a ```RegExp```, an ```Error```, an ```ArrayBuffer``` and its views, and the Boolean, Number, String and BigInt objects clone as themselves, and an instance of a class that is not typed comes back a plain object. Where the argument's type holds such a class, so the clone is not a ```T```, the call's type is ```any```: ```const w = structuredClone(new U())``` for ```class U { x = 1; }``` keeps JavaScript's answer rather than failing the ```U``` the signature would claim. TypeScript declares the same signature and makes the same claim, which nothing checks there.

## Grouping

```Object.groupBy``` produces property keys, so its key type is constrained to the property key types; ```Map.groupBy``` accepts any key type, using SameValueZero like ```Map``` itself:

```js
function Object.groupBy<K: type extends string | symbol, T: type>(
	items: Iterable.<T>,
	callback: (value: T, index: number) => K
): { [key: K]: [].<T> };

function Map.groupBy<K: type, T: type>(
	items: Iterable.<T>,
	callback: (value: T, index: number) => K
): Map.<K, [].<T>>;
```

```js
const groups = Object.groupBy([1, 2, 3, 4], (n: uint32) => n % 2 == 0 ? 'even' : 'odd');
// groups: { [key: string]: [].<uint32> }
```

## Strict comparisons with Number constants

A known read of `Number.MAX_VALUE` gives a `number`. A comparison with a typed `float64` can never succeed under strict equality. Write `d === float64(Number.MAX_VALUE)` to compare values of the same type. A numeric literal such as `1` can already take its type from the other operand.

<!-- run: static -->
```js
function isLargest(d: float64): boolean {
    return d === Number.MAX_VALUE;
}
```

## Converting a typed number to bigint

The original `BigInt` function rejects a typed numeric argument. When the operation and the incompatible domain are known in checked code, the diagnostic can point directly to the argument. Use the explicit `bigint` conversion for this input. Ordinary `BigInt(5)` keeps its ECMAScript behavior.

<!-- run: static -->
```js
const count: uint32 = 5;
BigInt(count);
```

<!-- run -->
```js
const count: uint32 = 5;
if (bigint(count) !== 5n) throw new Error("unexpected count");
```

## Keyed Collections

A receiving type can supply missing type arguments to the matching constructor. A proved intrinsic `Set` cannot produce a `Map`. A local or replaced constructor with the same name may have a different result.

<!-- run: static -->
```js
const counts: Map.<string, uint8> = new Set();
```

An intrinsic collection can give a fresh call or construction in an array initializer a result type. Each element of a Set receives its element position. In a Map entry the key and the value receive independent positions. Earlier references keep their types. An explicit application wins, and ordinary iteration, replacement of duplicate entries and checks of the surviving contents still apply.

<!-- run -->
```js
class Box<T: type> {
  value: T;
  constructor(value: T) { this.value = value; }
}
const m = new Map.<Box.<uint8>, Box.<uint16>>([[new Box(1), new Box(2)]]);
const pair = [...m][0];
if (!(pair[0] is Box.<uint8>) || !(pair[1] is Box.<uint16>)) throw Error();
```

The keyed collections take type arguments and every member follows from them. Earlier drafts of this document typed only the set-algebra methods below, which left ```Map.<K, V>``` used in a dozen places across these documents and defined in none of them, and left ```size``` as the one count in the language with no type.

```js
class Map<K: type, V: type> implements Iterable<[K, V]> {
	constructor(entries?: Iterable.<[K, V]>);
	get size(): number;
	get(key: K): V | undefined { /* … */ return undefined; }
	set(key: K, value: V): Map.<K, V> { /* … */ return undefined; }
	has(key: K): boolean { /* … */ return false; }
	delete(key: K): boolean { /* … */ return false; }
	clear(): void { /* … */ }
	getOrInsert(key: K, value: V): V { /* … */ return undefined; }
	getOrInsertComputed(key: K, callback: (key: K) => V): V { /* … */ return undefined; }
	keys(): Iterator.<K> { /* … */ return undefined; }
	values(): Iterator.<V> { /* … */ return undefined; }
	entries(): Iterator.<[K, V]> { /* … */ return undefined; }
	forEach(callback: (value: V, key: K, map: Map.<K, V>) => void, thisArg?: any): void { /* … */ }
	*operator...(): [K, V];
}

class Set<T: type> implements Iterable<T> {
	constructor(values?: Iterable.<T>);
	get size(): number;
	add(value: T): Set.<T> { /* … */ return undefined; }
	has(value: T): boolean { /* … */ return false; }
	delete(value: T): boolean { /* … */ return false; }
	clear(): void { /* … */ }
	keys(): Iterator.<T> { /* … */ return undefined; }
	values(): Iterator.<T> { /* … */ return undefined; }
	entries(): Iterator.<[T, T]> { /* … */ return undefined; }
	forEach(callback: (value: T, value2: T, set: Set.<T>) => void, thisArg?: any): void { /* … */ }
	*operator...(): T;
}
```

```size``` is a count, of the **index type**, ```number```, as an array's ```length``` and ```capacity``` are. One type for every count means that a count from one container is comparable with a count from another: ```map.size < array.length``` is a sentence a program wants to write. A collection without type arguments reports the same type.

For typed Map and WeakMap `getOrInsertComputed`, the callback's `(key: K) => V` contract is checked even if a particular execution finds an existing key. Fresh callbacks receive `V` as return context, so `key => 1` remains valid for `V = uint8`; an established String result does not. A produced `any` result defers the value check to insertion while retaining the callback's known parameter and receiver obligations. This per-call rule does not change function subtyping or weaken runtime insertion checks, and uses no static occupancy analysis.

```get``` answers ```V | undefined``` rather than ```V```, because a lookup that finds nothing answers ```undefined```; a binding of type ```V``` therefore does not take a lookup's result without a test. ```getOrInsert``` and ```getOrInsertComputed``` answer ```V``` and never ```undefined```, since they insert what they did not find.

```keys```, ```values``` and ```entries``` return ```Iterator``` rather than the ```IterableIterator``` interface, so a chain of iterator helpers stays typed: ```m.values().map(f).toArray()``` carries ```V``` through. There are no per-collection iterator types - no ```MapIterator```, no ```SetIterator``` - because the bare-argument shorthand already carries what TypeScript needs those names for.

A ```Map``` iterates as ```[K, V]``` pairs and a ```Set``` as its elements, which is what the declared ```Iterable``` gives them; ```WeakMap``` and ```WeakSet``` declare neither and are not iterable.

### Untyped Collections Are Untouched

**A ```Map``` or ```Set``` written with no type arguments is an ordinary JavaScript ```Map``` or ```Set``` and stays one.** ```size``` is a Number, keys and values are unconstrained, ```for..of``` binds at ```any```, and no program that does not use these types can observe any of the above. This is the same carve-out an array has - a plain ```[1, 2, 3]``` reports a ```length``` that is a Number - and it is stated here because a collection has no other place to state it.

```js
const m = new Map();          // An ordinary Map
m.set(1, "a");                // Any key, any value
m.size + 1;                   // A Number, and it mixes with Numbers

const t = new Map.<string, uint8>();
t.size + 1;                   // The same
// t.set(1, 2);               // TypeError: 1 is not a string
```

The two coexist in one program without interacting: a specialization adds nothing to the shared prototype and changes nothing about the constructor.

## Set Operations

The result element type follows where elements can come from: ```intersection``` and ```difference``` draw only from ```this```, while ```union``` and ```symmetricDifference``` draw from both sides:

```js
class Set<T: type> {
	union<U: type>(other: Set.<U>): Set.<T | U> { /* … */ return undefined; }
	intersection<U: type>(other: Set.<U>): Set.<T> { /* … */ return undefined; }
	difference<U: type>(other: Set.<U>): Set.<T> { /* … */ return undefined; }
	symmetricDifference<U: type>(other: Set.<U>): Set.<T | U> { /* … */ return undefined; }
	isSubsetOf<U: type>(other: Set.<U>): boolean { /* … */ return false; }
	isSupersetOf<U: type>(other: Set.<U>): boolean { /* … */ return false; }
	isDisjointFrom<U: type>(other: Set.<U>): boolean { /* … */ return false; }
}
```

Where the other side's element type is not known, the result's is not either and the result carries none: a union with an unconstrained set is unconstrained, and answering ```Set.<T>``` would state more than the values support. The bound on ```other``` is ```Set.<any>```, the top of the collection family, which is admissible for the reason ```[].<any>``` is admissible as the top of the array family - a store is checked against the receiver's own element type at run time, so writing through the wider view is refused whatever the static type permitted.

When ```T``` and ```U``` are unrelated value types the compiler can constant-fold the answer: an ```intersection``` of a ```Set.<uint8>``` and a ```Set.<string>``` is empty without iterating, and ```isDisjointFrom``` is ```true```, since distinct value types share no values.

These take a **set-like** rather than only a ```Set``` - any object with ```size```, ```has``` and ```keys``` - as they do today. A set-like's ```size``` is read as a count and checked rather than coerced, the treatment ```reserve``` already gives an array's.

A ```Set``` of value type class instances deduplicates structurally, and a ```Map``` keyed on one compares its keys by value, per the keyed collections section of the main proposal.

## Promise Statics

```js
type PromiseSettledResult<R: type, E: type> = {
	status: string, // 'fulfilled' or 'rejected'
	value?: R,
	reason?: E
};

class Promise<R: type, E: type> {
	static withResolvers<R: type, E: type>(): {
		promise: Promise.<R, E>,
		resolve: (value: R) => void,
		reject: (reason: E) => void
	};
	static try<R: type, E: type>(callback: (...args: [].<any>) => R | Promise.<R, E>, ...args: [].<any>): Promise.<R, E> { /* … */ return undefined; }
	static all<R: type, E: type = any>(items: Iterable.<R | Promise.<R, E>>): Promise.<[].<R>, E> { /* … */ return undefined; }
	static allSettled<R: type, E: type = any>(items: Iterable.<R | Promise.<R, E>>): Promise.<[].<PromiseSettledResult.<R, E>>, undefined> { /* … */ return undefined; }
	static any<R: type, E: type = any>(items: Iterable.<R | Promise.<R, E>>): Promise.<R, AggregateError> { /* … */ return undefined; }
	static race<R: type, E: type = any>(items: Iterable.<R | Promise.<R, E>>): Promise.<R, E> { /* … */ return undefined; }
}
```

Each element can be a plain value or a promise. Think of awaiting the elements individually to find their types. The combinators still use ECMAScript's iteration and scheduling. A plain value contributes its type and `never` for rejection. A known promise contributes its fulfillment type and its rejection type, including through `Promise.resolve`. A structural thenable with an unknown outcome stays gradual. The checker never reads its `then` property.

<!-- run -->
```js
function one(): Promise.<uint8, string> { return Promise.resolve(1); }
const bytes: Promise.<[].<uint8>, string> = Promise.all([one(), 2]);
const first: Promise.<uint8, string> = Promise.race([one(), 2]);
const success: Promise.<uint8, AggregateError> = Promise.any([one(), 2]);
```

The destination supplies the type of a fresh literal, including one in a fresh spread. Here `2` can be a byte. A stored `[].<number>` keeps its declared element type. A direct explicit call such as `Promise.all.<uint8>(items)` specifies the collection element's fulfillment type. An optional second type argument specifies the input rejection type. The example below fails because the literal is outside the byte range.

<!-- run: static -->
```js
Promise.all.<uint8, string>([Promise.resolve(1), 300]);
```

| Method | Fulfillment | Rejection from the inputs |
|---|---|---|
| `all` | All values in input order | First rejection, with the union of possible reasons |
| `race` | The first result if it fulfills | First result if it rejects, with the union of possible reasons |
| `any` | First fulfillment | `AggregateError` when every input rejects |
| `allSettled` | One record per input, in order | `undefined` in the signature because input rejections become records |

An inferred tuple preserves each position for `all` and `allSettled`. The single winners of `race` and `any` use the union of the possible fulfillment types. The first position below cannot supply a rejection reason. Only the second position can supply a boolean reason.

<!-- run -->
```js
const pair: [uint8, Promise.<string, boolean>] = [1, Promise.resolve("ready")];
const both: Promise.<[uint8, string], boolean> = Promise.all(pair);
const outcomes: Promise.<[
  PromiseSettledResult.<uint8, never>,
  PromiseSettledResult.<string, boolean>
], undefined> = Promise.allSettled(pair);
```

The intrinsic combinator checks a contextual or explicit fulfillment contract on the final value, after assimilation and before observers see it. This also checks the present fields of each settled record. A failed check rejects the result. The input rejection type describes the promises supplied to the operation. The combinator preserves the ordinary rejection path, including errors thrown by an iterator or a `then` getter. It does not walk the input a second time.

## Array.fromAsync

```js
function Array.fromAsync<T: type>(
	items: AsyncIterable.<T> | Iterable.<T | Promise.<T, any>>
): Promise.<[].<T>, any>;

function Array.fromAsync<T: type, U: type>(
	items: AsyncIterable.<T> | Iterable.<T | Promise.<T, any>>,
	mapFn: (value: T, index: number) => U | Promise.<U, any>
): Promise.<[].<U>, any>;
```

When the element type is a value type or a typed class, ```fromAsync``` and ```toArray``` allocate the contiguous typed storage directly as elements settle, the same single-pass property the serialization document relies on for JSON arrays.

## Results of built-in functions

A plain built-in has no signature of this proposal. Where its result is stored, the place takes the type that its own specification gives the result, so `s ??= t.trim();` leaves a `string` in `s`. The function can have been replaced, so this proves nothing about the value: a typed place that takes it still checks it ([two strengths of a fact](narrowing-strengths.md)). A built-in that isn't listed, such as `JSON.parse`, tells nothing.

| Function | Result |
| --- | --- |
| `String`, `Date`, `escape`, `unescape` | `string` |
| `Number`, `BigInt`, `Symbol` | `number`, `bigint`, `symbol` |
| `Boolean`, `isNaN`, `isFinite` | `boolean` |
| The functions of `Math` | `number` |
| `Number.parseFloat`, `Number.parseInt`, `Date.UTC`, `Date.parse` | `number` |
| `Number.isFinite`, `isInteger`, `isNaN`, `isSafeInteger` | `boolean` |
| `BigInt.asIntN`, `BigInt.asUintN` | `bigint` |
| `JSON.stringify` | `string \| undefined` |
| `Object.hasOwn`, `isExtensible`, `isFrozen`, `isSealed` | `boolean` |
| `Reflect.defineProperty`, `deleteProperty`, `has`, `isExtensible`, `preventExtensions`, `set`, `setPrototypeOf` | `boolean` |
| `Object.keys`, `Object.getOwnPropertyNames`, `Object.getOwnPropertySymbols`, `Reflect.ownKeys` | an array |

| Method | Result |
| --- | --- |
| Of a string: `charAt`, `concat`, `normalize`, `padEnd`, `padStart`, `repeat`, `replace`, `replaceAll`, `slice`, `substr`, `substring`, `toLocaleLowerCase`, `toLocaleUpperCase`, `toLowerCase`, `toString`, `toUpperCase`, `toWellFormed`, `trim`, `trimEnd`, `trimStart`, `valueOf` | `string` |
| Of a string: `at`, `codePointAt` | `string \| undefined`, `number \| undefined` |
| Of a string: `charCodeAt`, `localeCompare` | `number` |
| Of a string: `endsWith`, `includes`, `isWellFormed`, `startsWith` | `boolean` |
| Of a string: `split`, `match` | an array, and an array or `null` |
| Of a number: `toExponential`, `toFixed`, `toLocaleString`, `toPrecision`, `toString` | `string` |
| Of a bigint, a boolean or a symbol: `toString`, and `toLocaleString` of a bigint | `string` |
| Of an array: `concat`, `filter`, `slice`, `splice`, `toReversed`, `toSorted`, `toSpliced`, `with` | an array |
| Of an array: `join`, `toLocaleString`, `toString` | `string` |
| Of an array: `every`, `includes`, `some` | `boolean` |
| Of a `RegExp`: `test`, `exec`, `toString` | `boolean`, an array or `null`, `string` |
| Of a `Date`: the methods that start with `get`, and `valueOf` | `number` |
| Of a `Date`: `toDateString`, `toISOString`, `toLocaleDateString`, `toLocaleString`, `toLocaleTimeString`, `toString`, `toTimeString`, `toUTCString` | `string` |
| Of a `Date`: `toJSON` | `string \| null` |
