# ECMAScript Proposal: Optional Static Typing

Current status of this proposal is -1. It's in a theoretical state at the moment to better understand how types could function in Javascript and the long-term future benefits or complications they could cause to future proposals.

Run `node scripts/check-examples.mjs` from this checkout to check the marked examples with a built sibling `engine262-proposal-runtime-types` checkout. You can pass the path to `lib/engine262.mjs` as the first argument. Each example runs in a fresh realm with its declared setup. The script checks normal completion, an early `StaticTypeError` with `<!-- run: static -->`, or a runtime `TypeError` with `<!-- run: throws -->`. Use an explicit assertion inside a block to check its result.

## Rationale

With TypedArrays and classes finalized, ECMAScript is in a good place to finally discuss types again. The demand for types as a different approach to code has been so strong in the past few years that separate languages have been created to deal with the perceived shortcomings. Types won't be an easy discussion, nor an easy addition, since they touch a large amount of the language; however, they are something that needs rigorous discussion.

The types described below bring ECMAScript in line or surpasses the type systems in most languages. For developers it cleans up a lot of the syntax, as described later, for TypedArrays, SIMD, and working with number types (floats vs signed and unsigned integers). It also allows for new language features like function overloading and a clean syntax for operator overloading. For implementors, added types offer a way to better optimize the JIT when specific types are used. For languages built on top of Javascript this allows more explicit type usage and closer matching to hardware.

The explicit goal of this proposal is not just to give developers static type checking. It's to offer information to engines to use native types and optimize callstacks and memory usage. Ideally engines could inline and optimize code paths that are fully typed offering closer to native performance.

### Native/Runtime Typing vs Type Annotations aka Types as Comments

This proposal covers a native/runtime type system and associated language features. That is the types introduced are able to be used by the engine to implement new features and optimize code. Errors related to passing the wrong types throws ```TypeError``` exceptions meaning the types are validated at runtime.

A type annotation or types as comments proposal treats type syntax as comments with no impact on the behavior of the code. It's primarily used with bundlers and IDEs to run checks during development. See the [Type Annotations proposal](https://github.com/tc39/proposal-type-annotations) for more details.

### Types Proposed

Since it would be potentially years before this would be implemented this proposal includes a new keyword ```enum``` for enumerated types and the following types:

```number```  
```boolean```  
```string```  
```object```  
```symbol```  
```int.<N>```
<details>
    <summary>Expand for all the int shorthands.</summary>

```js
type int8 = int.<8>;
type int16 = int.<16>;
type int32 = int.<32>;
type int64 = int.<64>;
type int128 = int.<128>;
```
</details>

```uint.<N>```
<details>
    <summary>Expand for all the uint shorthands.</summary>

```js
type uint8 = uint.<8>;
type uint16 = uint.<16>;
type uint32 = uint.<32>;
type uint64 = uint.<64>;
type uint128 = uint.<128>;
```
</details>

```N``` runs from 1 to 2^16 inclusive, so the widest integer field is eight kibibytes; the shorthands stop at 128 and the arbitrary-width form continues to the bound.

```bigint```  
```float16```, ```float32```, ```float64```, ```float128```  
```decimal32```, ```decimal64```, ```decimal128```  
The decimal types follow IEEE 754-2008 decimal arithmetic, so ```decimal128``` carries 34 significant digits and rounds ties to even by default. Scale and rounding mode can be fixed on a type through the ```DecimalContext``` meta type described in [primitive metadata](primitivemetadata.md), which is how money types are declared. See [decimal numbers](decimal.md) for the full definition.  
```vector.<T, N>```

<details>
    <summary>Expand for all the SIMD shorthands.</summary>
    
```js
type boolean1 = uint.<1>;
type boolean2 = vector.<boolean1, 2>; // the compact masks of two- and four-lane comparisons
type boolean4 = vector.<boolean1, 4>;
type boolean8 = vector.<boolean1, 8>;
type boolean16 = vector.<boolean1, 16>;
type boolean32 = vector.<boolean1, 32>;
type boolean64 = vector.<boolean1, 64>;

type boolean8x16 = vector.<boolean8, 16>;
type boolean16x8 = vector.<boolean16, 8>;
type boolean32x4 = vector.<boolean32, 4>;
type boolean64x2 = vector.<boolean64, 2>;
type boolean8x32 = vector.<boolean8, 32>;
type boolean16x16 = vector.<boolean16, 16>;
type boolean32x8 = vector.<boolean32, 8>;
type boolean64x4 = vector.<boolean64, 4>;
type int8x16 = vector.<int8, 16>;
type int16x8 = vector.<int16, 8>;
type int32x4 = vector.<int32, 4>;
type int64x2 = vector.<int64, 2>;
type int8x32 = vector.<int8, 32>;
type int16x16 = vector.<int16, 16>;
type int32x8 = vector.<int32, 8>;
type int64x4 = vector.<int64, 4>;
type uint8x16 = vector.<uint8, 16>;
type uint16x8 = vector.<uint16, 8>;
type uint32x4 = vector.<uint32, 4>;
type uint64x2 = vector.<uint64, 2>;
type uint8x32 = vector.<uint8, 32>;
type uint16x16 = vector.<uint16, 16>;
type uint32x8 = vector.<uint32, 8>;
type uint64x4 = vector.<uint64, 4>;
type float32x4 = vector.<float32, 4>;
type float64x2 = vector.<float64, 2>;
type float32x8 = vector.<float32, 8>;
type float64x4 = vector.<float64, 4>;
```
</details>

```rational.<N>``` (required width, or ```bigint``` for arbitrary precision) - an exact fraction of two ```int.<N>```; see [rational numbers](rational.md).
<details>
    <summary>Expand for the rational width aliases.</summary>

```js
type rational8 = rational.<8>;
type rational16 = rational.<16>;
type rational32 = rational.<32>;
type rational64 = rational.<64>;
type rational128 = rational.<128>;
```
</details>

```complex.<T>``` - a real and an imaginary part of a float type ```T```; see [complex numbers](complex.md).
<details>
    <summary>Expand for the complex shorthands.</summary>

```js
type complex64 = complex.<float32>;
type complex128 = complex.<float64>;
type complex = complex.<number>;
```
</details>

```any```  

These types behave like ```const``` declarations and cannot be reassigned.

### Variable Declaration With Type

This syntax is taken from ActionScript and other proposals over the years. It's subjectively concise, readable, and consistent throughout the proposal.

```js
var a: Type = value;
let b: Type = value;
const c: Type = value;
```

An unannotated `const` preserves the type supplied by a typed initializer. For example, `const n = makeUint8()` and `const n = (makeUint8())` both have type `uint8` when the function declares that result. The same rule covers typed constructions, conversions, binding aliases, member and element reads, and operators using typed values. An explicit annotation, including `any`, takes precedence. An untyped initializer remains dynamic; numeric constants keep their literal propagation behavior. The binding is immutable, while its fields and elements keep their declared mutability. Initialization still checks the inferred type when the source cannot be trusted statically. A mutable `let` can request a fixed inferred type with `:=`.

Exact flow knowledge does not make a stored Number an adaptable literal: `let n: number = 5; let x: uint8 = n;` is an early type error. Use an explicit conversion, `(n := uint8)`, to cross that numeric boundary. Unannotated numeric constants retain literal propagation. The checker still knows the stored value is 5 for equality and dead-path checks. See specification `sec-numeric-value-provenance`.

The same provenance distinction applies to ordered comparisons. [Flow domains and operator provenance](flow-regression-triage.md) records the comparison repair and explains why an initialized union and an unconstrained union parameter can require different checking outcomes.

A typed declaration without an initializer is initialized to the type's default value rather than ```undefined```: numeric and SIMD types default to ```0```, ```string``` to ```''```, ```boolean``` to ```false```, nullable unions to ```null```, and array types to an empty (or zero-filled fixed-length) array. This matches the default ```value``` behavior of typed property descriptors described in the object typing section. A value type class, a typed class every field of which has a value type, defaults field by field, without running its field initializers or its constructor; a class with a field of a reference type, or no typed field, has no default unless it declares one with `static default`, and a declaration of it needs an initializer. A number literal beside a BigInt operand adopts `bigint`, so `b + 1` for a `bigint` `b` is `b + 1n`.

Zero-filling is part of the semantics, not an optimization a program may opt out of, and the reason is security rather than convenience: an allocation that exposed the bytes of a previously freed one would leak whatever had been there - another script's data, a former secret, a heap pointer that defeats address randomization. A fresh page from the operating system is already zero, so the fill costs nothing on a large new allocation; reused memory must be cleared regardless, so there is nothing to gain by exposing it. There is deliberately no uninitialized-allocation form. The one pattern it would serve, allocate then fill from I/O, is covered by placement ```new``` over an existing buffer and by array views.

```js
let a: uint32; // 0
let b: string; // ''
let c: uint8 | null; // null
let d: [4].<uint8>; // [0, 0, 0, 0]
```

```var```, ```let```, and ```const``` accept the same annotations. A ```const``` normally requires an initializer, but a typed ```const``` may omit it and then takes the type's default - the same zero value a typed field without an initializer takes - fixed immutably at that value. The temporal dead zone is unchanged: accessing ```a``` above its ```let``` line remains a ReferenceError. The default value applies at the declaration, not before it.

Assigning a ```const``` doesn't compile in typed code. Untyped code keeps the TypeError it throws when the line runs. The same goes for every other binding that can't be assigned: a ```using``` binding, a ```const ref```, an import, a type alias, the name of a class or a function expression inside it, and a ```const``` in a ```match``` pattern.

```js
class Vec { x: float32 = 0; operator+=(v: Vec) { this.x += v.x; return this; } }
const limit: uint8 = 1;
const position = new Vec();

function f(step: Vec) {
  // limit = 2;       // TypeError: limit is declared const
  // limit += 1;      // TypeError: this stores the sum
  position += step;   // Vec declares operator+=, which updates the value and assigns nothing
  position.x = 4;     // a member of the value, not the binding
}
```

A ```ref``` alias of a ```const``` may be read, and storing through it is the same error. See [stores to immutable bindings](immutable-binding-stores.md).

### typeof Operator

```typeof```'s behavior is essentially unchanged. All numerical types return ```"number"```. SIMD, rational, and complex types return ```"object"```.

```js
let a: uint8 = 0; // typeof a == "number"
let b: uint8|null = 0; // typeof b == "number"
let c: [].<uint8> = []; // typeof c == "object"
let d: (uint8) => uint8 = x => x * x; // typeof d == "function"
```

```typeof``` reports the underlying JavaScript type of a value. To obtain a value's *type object* - a first-class, interned value you can compare, key a ```Map``` on, compute with at compile time, or reflect - use ```Reflect.typeOf```, defined with the rest of the type-object model, structural identity, and compile-time type expressions in the [type objects and reflection](typeobjects.md) extension.

### instanceof Operator

A class used on the right of `instanceof` supplies its effective static `Symbol.hasInstance` contract, including inherited and specialized hooks and established immutable class aliases. A known incompatible argument is checked just as at the corresponding direct hook call. Unknown and viable alternatives retain runtime dispatch; the checker executes no hook or getter.

Type objects implement ```Symbol.hasInstance```, so ```instanceof``` extends to every type in the proposal through the existing protocol with no new operator semantics. The check is a subtype test against the value's runtime type:

The right operand must be an object. A known scalar value there is an early type error, including in an unused function; the same rule applies to `in` and private-name `in`. A union is rejected by this check only when every alternative is known to be non-object. Type objects such as `uint8` remain valid, as do objects with a custom `Symbol.hasInstance`; being eligible does not require being a constructor. Unknown operands retain the runtime checks.

A participating typed `instanceof` target also checks its effective `Symbol.hasInstance` contract. A present hook that cannot be called, or whose known signatures cannot accept the actual left operand, establishes an early error when every selected alternative fails. The hook is called even for a primitive left operand. Its result need not be Boolean: an Object result is truthy. Nullish hooks select ordinary callable-target fallback. An optional hook prevents a closed negative proof unless that fallback also fails under the rule below; an open callable object or a viable union alternative prevents rejection. Checking invokes no hook or getter and uses the actual well-known Symbol identity, including inherited and specialized contracts.

When `instanceof` selects the ordinary fallback, a participating right operand is also rejected early if its creation origin proves that it has no call capability. Both facts are required: a nullish effective `Symbol.hasInstance` and a proved ordinary object origin, such as a stable binding initialized by an object literal. An open structural type or a class name alone does not prove non-callability. A missing hook declaration, a callable custom-hook possibility, an unknown factory, or a replacement whose origin is not fixed keeps the runtime judgment. The check evaluates no hook, getter or reference, and a primitive left operand does not skip this fallback requirement.

```js
let a: uint8 = 0;
a instanceof uint8; // true
a instanceof uint16; // false, a distinct type even though typeof reports "number" for both

// `Meter` is `float32.<{ m: 1 }>`, and a bare literal adopts it because the cast
// into `Dimensions` is declared - see [primitive metadata](primitivemetadata.md).
// Without that declaration a dimensionless value is not a length, and the
// `subtype` hook says so.
const m: Meter = 5;
m instanceof float32; // true, a parameterization is a subtype of its base

const arr: [4].<uint8> = [0, 0, 0, 0];
arr is [4].<uint8>;   // true
arr is [].<uint8>;    // false - a fixed-length array cannot be grown, and [].<uint8> says it can
arr : Span.<uint8>;   // a fixed array IS assignable to a window, which is how a
                      // function accepts "any array of uint8, however long"
```

**A known element type supplies the sort order.** ```sort``` and ```toSorted``` compare by text when given no comparator, which is why ```[10, 9, 1].sort()``` is ```[1, 10, 9]``` in JavaScript. Where the element type is declared, that type's own order is used instead, so a typed array agrees with the corresponding ```TypedArray``` rather than contradicting it:

```js
let a: [].<uint8> = [10, 9, 1];
a.sort();                          // [1, 9, 10], as Uint8Array does

const b = [10, 9, 1];
b.sort();                          // [1, 10, 9], unchanged
```

A type is ordered when it's a numeric type, ```bigint```, ```string```, ```boolean```, an enum, or a class declaring ```operator <```. An enum uses the order it already has — a ```string```-based enum by declaration position, not alphabetically, so a sequence of severities sorts the way it reads:

```js
enum Level: string { Low = "low", High = "high" };
let levels: [].<Level> = [Level.High, Level.Low];
levels.sort();                     // [Low, High], not ["high", "low"]
```

Without a comparator, an array uses text comparison when its element type has no declared order. This includes arrays of `any`, arrays of objects with no declared comparison, and arrays with no element type.

A comparator receives the elements at their declared width. For `uint8`, subtracting 3 from 1 gives 254. For `int8`, subtracting -128 from 127 gives -1. Either difference can give the wrong sign for a sort. For descending order, compare the elements directly and return a small signed result. This also keeps adjacent `uint64` values distinct where converting both to `Number` would lose a bit.

```js
const bytes: [].<uint8> = [3, 1, 2];
bytes.toSorted().join(",");                                 // "1,2,3"
bytes.toSorted((a, b) => a > b ? -1 : a < b ? 1 : 0).join(","); // "3,2,1"

const wide: [].<uint64> = [9007199254740992n, 9007199254740993n];
wide.toSorted((a, b) => a > b ? -1 : a < b ? 1 : 0).join(",");
// "9007199254740993,9007199254740992"
```

**Declaring ```operator <``` is enough.** A relational operator a class doesn't declare is derived from the one it does, so a type becomes fully comparable — and sortable — from a single declaration:

```js
class Version {
  constructor(n) { this.n = n; }
  operator <(o: Version) { return this.n < o.n; }
}

new Version(2) > new Version(1);   // true, derived as (1 < 2)
new Version(2) <= new Version(1);  // false, derived as !(1 < 2)
```

```a > b``` is ```b < a```, ```a <= b``` is ```!(b < a)```, and ```a >= b``` is ```!(a < b)```. A declared operator always wins over the derivation, so a class may still declare all four and have each used as written.

Note that deriving ```<=``` this way assumes a *total* order. For a type where two values can be mutually incomparable — as ```NaN``` is among numbers — ```!(b < a)``` answers ```true``` where ```false``` is meant, so such a type should declare ```<=``` itself.

Classes are unchanged: a class's type object is its constructor, whatever static members it has, and prototype chain semantics apply exactly as today. In a fully typed program these checks compile away or reduce to cheap tag tests. The ```instanceof``` operator is useful at boundaries where the static type is a union or ```any```, and a successful check narrows the static type in that branch, as ```Array.isArray``` does for arrays, the nominal counterpart to the structural ```is``` operator from the [dependent record types](dependentrecordtypes.md) document:

```js
function f(a: uint8 | string) {
  if (a instanceof uint8) {
    // a: uint8 in this branch
  }
}
```

Typed functions all share ```Function.prototype```. The signature lives in the type, and a named function can type check whether the value has an overload matching it:

```js
type F = (uint8) => uint8;
const f = (x: uint8): uint8 => x * x;
f instanceof F; // true
f instanceof Function; // true, unchanged
```

### Union and Nullable Types

Narrowing retains the original declaration's participation in typed checks while refining the type used by each check. For example, an ordinary property access on a typed nullable binding narrowed to `null` is an early error even inside an unused function. A narrowing frame is not a new declaration: lexical shadowing, explicit `any`, and mutation invalidation retain their existing effects.

All types except ```any``` are non-nullable. The syntax below creates a nullable ```uint8``` typed variable:
```js
let a: uint8 | null = null;
```

A union type can be defined like:
```js
let a: uint8 | string = 'a';
```

The ```|``` can be placed at the beginning when defining a union across multiple lines. It's purely visual — a leading ```|``` means nothing beyond the alignment it gives, so ```| T``` is just ```T```. The same holds for ```&``` in an intersection, and both are allowed wherever a type is written, not only in a ```type``` declaration:
```js
type a =
  | b
  | c;

let x:
  | uint32
  | null = 5;

type d =
  & e
  & f;
```
A leading token may appear once and only before the first member, so ```a | | b``` does not parse.

#### null, undefined, and the Short-Circuiting Operators

```null``` and ```undefined``` remain distinct values with distinct types. A value type admits neither unless its union says so, and an engine is free to represent a small nullable union with a tag or sentinel rather than boxing the value.

```js
let a: uint8 = 0;
// a = null; // TypeError: uint8 is non-nullable
let b: uint8 | null = null;
let c: uint8 | undefined; // undefined
```

The nullish coalescing operators `??` and `??=` narrow the union they operate on. Using them where the left side can never be nullish is a compile-time TypeError because the fallback is dead code, and so is using them, or `?.`, where the left side is always nullish, since then the other branch is the dead one:

```js
let a: uint8 | null = f();
let b: uint8 = a ?? 5; // ?? removes null and undefined from the result type
a ??= 5; // a is narrowed to uint8 until a nullable reassignment

let d: uint8 = 0;
// d ?? 5; // TypeError: left side of ?? is never null or undefined
```

Optional chaining adds `undefined` to its result type when the chain can short-circuit. On a known non-nullish receiver, `?.` is allowed and keeps the ordinary member or call result type. Parentheses end a chain: `(o?.a).b` performs an ordinary access on the result of `o?.a`.

An ordinary property operation rejects a participating receiver whose type contains only `null` and `undefined`. This covers named and computed reads, writes, updates, deletion and calls: `function f(x: null) { x.a; }` is an early error. Boxing other primitives remains valid. A skipped `x?.a.b` does not perform those accesses, while `(x?.a).b` checks the reached outer receiver. Existing declared-member checks on mixed unions still apply. Untyped and `any` receivers keep runtime timing; the check neither reads a reference nor removes runtime liveness checks.

```js
interface IExample { a: uint8; }
let o: IExample | null = f();
const a = o?.a; // uint8 | undefined
let b: uint8 = o?.a ?? 0;
```

```&&=``` and ```||=``` require the left side to be valid in a boolean context per the control structures section, and the assigned right side must be assignable to the declared type of the left side.

### Intersection types

A callable intersection keeps its call contract. For example, `((uint8) => void) & { tag: string }` requires both a callable accepting `uint8` and the `tag` member. Calls check arguments, references and results through the callable signatures; multiple signatures use ordinary overload selection. Optional calls and tagged templates follow the same rule.

An intersection combines object interfaces; the result requires every member of each:

```js
interface A { a: uint32; }
interface B { b: string; }
type AB = A & B;
function f(o: AB) {} // o.a and o.b are both required
```

An intersection of object types normally merges into one object type. A shared name takes the intersection of its declared types, since the value must satisfy every arm. Keep the arms separate where a named exception would erase another arm’s [index signature for the same key](index-domains.md#when-can-object-intersections-merge).

```js
type Both = { a: uint32 } & { b: string };  // One object type: { a: uint32, b: string }
type Narrowed = { a: number } & { a: 5 };   // { a: 5 } — the same type, interned
```

```Narrowed``` narrows because ```5``` is a subtype of ```number```. It does **not** work over a sized numeric, and the reason is the one the literal types section gives: a numeric literal's base is always ```number```, and a ```number``` value is not a ```uint32``` value — which is why ```uint8 & number``` is ```never```. So no value is both a ```uint32``` and the Number 5, and an earlier draft of this section was wrong to call that pairing fine:

```js
// type Bad = { a: uint32 } & { a: 5 };     // TypeError: no value is of both
//                                          // uint32 and 5 at member `a`
type Conflict = { a: uint32 } & { a: string }; // TypeError, for the same reason
```

A literal type over a numeric type other than ```number``` — the ```uint8``` 3 as a type — is reachable through construction and has no syntax. It is fillable: a numeric literal in a position of such a type is converted at the base and then compared, so the type has values a program can write rather than only ones a cast can reach. That is what narrows a sized-numeric member:

```js
const Five = Reflect.makeType({ kind: 'literal', value: (5 := uint32), base: uint32 });
type T = { a: uint32 } & { a: Five };  // { a: Five }
let v: T = { a: 5 };                   // the literal crosses at uint32

// A literal of the wrong value is refused by the literal type...
// let w: T = { a: 6 };
// ...and one out of range by the base's own rule, which is the base's to give.
```

The reach is one layer. A *written* numeric literal keeps its ```number``` base however it is used, so ```{ a: uint32 } & { a: 5 }``` stays empty; re-basing it from a sibling member would make that pair inhabited and would depend on an order ```&``` does not have.

**A member no value can inhabit empties the object.** A required member of ```never``` leaves the object with no values, since a value would have to hold one of a type that has none, so the object is ```never``` and a dead arm drops out of a union containing it. An *optional* member of ```never``` does not: it declares a member that may never be present, which every value omitting it satisfies. This is why the conflicting cases above are reported at the ```&``` rather than at each use — the type is empty either way, and the annotation is where both types are written.

```js
type T = { a: never };        // never
type U = { a?: never };       // inhabited by {}
type V = string | { a: never }; // string
```

A tuple and a fixed-length array reduce the same way, and for the same reason: a value would have to hold a value of a type that has none. The rule has to be the object's rather than a weaker one, because a program can write the same shape either way — ```type Pair<A: type, B: type> = [A, B]``` and ```type Result<T: type, E: type> = { value: T, error: E }``` are one shape with two spellings, and an instantiation at the empty type that answered differently for them would make inhabitation a property of how a shape was written.

```js
type T = [uint8, never];  // never
type U = [4].<never>;     // never
type V = [...[].<never>]; // inhabited by the empty tuple — a rest supplies no element
type W = [].<never>;      // inhabited by []
type X = [0].<never>;     // inhabited by []
```

What this costs is that a type-level list cannot be a tuple type when one of its positions is the empty type — and it costs nothing in practice, because the [type programming](typeprogramming.md) extension's list currency is an array of types rather than a tuple type. ```elementTypes``` returns one and ```tupleOf``` consumes one, so a program that filters ```never``` out of a list reads the array and builds the tuple from the result, which no longer has such a position. TypeScript keeps such a tuple, but keeps ```{ a: never }``` as an object too, so it is not evidence for treating the two products differently; Rust reduces both, its ```(i32, !, char)``` and a struct with an uninhabited field being equally uninhabited.

**An intersection no value can inhabit is ```never```.** Two types are *disjoint* when no value is of both: two different primitives, a primitive and an object or function or array, two different literals, and anything built out of those. So ```number & bigint```, ```uint8 & string```, ```'a' & 'b'```, and ```uint8 & { a: uint8 }``` all denote ```never```, and a dead arm drops out of a union that contains one.

**Two unrelated classes have no common value.** Single inheritance is why: a value is an instance of one class, so no value is an instance of two neither of which extends the other, and such an intersection is reported where it is written.

```js
value class A { x: uint8 = 1; }
value class B { y: uint8 = 1; }
// type T = A & B;   // TypeError: no value is an instance of both A and B

abstract class Shape { }
class Circle extends Shape { }
class Rect extends Shape { }
// type Both = Circle & Rect;   // the same, and the mistake this actually catches

value class D extends A { }
type Fine = A & D;               // a base and its subclass share the subclass's values
```

The rule is about *classes* and nothing else. An interface and an enum are nominal too, and both overlap freely: a value satisfies any number of interfaces, a class may implement them, and a class intersected with an object type is inhabited by a subclass carrying the member.

```js
interface I { x: uint8; }
interface J { y: uint8; }
let v: I & J = { x: 1, y: 1 };   // fine
value class M extends A implements J { y: uint8 = 1; }
let w: A & J = new M();          // fine
type X = A & { y: uint8 };       // fine
```

Note that ```Symbol.hasInstance``` can be overridden so ```instanceof``` says otherwise. That doesn't bear on this: the override doesn't reach ```Reflect.typeOf``` or ```is```, which are what the type system reads.

That drop-out is what a union *means*, not something a program writes: a written empty intersection is a TypeError wherever it appears, including inside a union, for the reason the next paragraph gives. Where the arm arises from a type ARGUMENT there is nothing to refuse at the declaration, and the reduction is what a program sees:

```js
type U<T: type> = string | (number & T);
// U.<number> is string | number — the arm survives
// U.<uint8>  is string — uint8 and number are disjoint, so the arm is never and drops out
```

**Writing one is a compile-time TypeError.** The reduction says what the type *is*; the error says where you hear about it. Left to reduce silently, a mistyped ```&``` surfaces as "not assignable to ```never```" at every use of the annotation, which is how an erasure checker reports it and is the least useful place to say it:

```js
// type T = number & bigint; // TypeError: no value is of both number and bigint
type T = number | bigint;    // the thing that was almost certainly meant
```

This is the same call the language already makes for a narrowing test that can never succeed — ```d ?? 5``` where ```d``` is a ```uint8``` is dead code and is reported, not silently narrowed. A written empty intersection is that mistake with less excuse, since both members are right there. A test written as a library call is held to the same standard: ```Object.is(d, 300)``` for a ```uint8``` ```d``` can never be true and is reported as ```d === 300``` is, and a proved original call can supply SameValue-compatible branch facts. SameValue still separates ```+0``` from ```-0``` and decimal cohorts; its narrowing is not a rewrite to strict equality.

Only the *syntax* is refused. ```never``` is a real type and computation reaches it freely: ```exclude(T, T)``` is ```never```, a builder constructing a disjoint intersection gets ```never``` rather than a throw, and a generic body is not rejected for an instantiation that may never happen — in ```type F<T: type> = T & string``` nothing is disjoint until ```T``` is known, and ```F.<number>``` is then ```never``` with no complaint. Writing ```never``` directly is fine, and so is ```uint8 & never```, which states what the rule is for catching.

Disjointness is decided on a type's **base**, never on its metadata, which is what keeps [primitive metadata](primitivemetadata.md) layering usable. Two refinements of one primitive share values, so they intersect:

```js
type Email = string.<{ pattern: /^.+@.+$/ }>;
type Verified = string.<{ brand: 'Verified' }>;
type VerifiedEmail = Email & Verified; // A string that is both. Inhabited.
// type Bad = Email & uint8;           // TypeError: the bases are disjoint
```

The base is reached by walking the whole chain, not one link, since parameterizing an already-parameterized type nests:

```js
type E = string.<{ brand: 'E' }>;
type N = E.<{ brand: 'N' }>;  // Base is E, whose base is string
type T = N & string;          // Fine: N reaches string through E
```

A base need not be a primitive. A literal base is decided by the primitive under it, and an object or array base carries a brand too, so two brands over one object shape intersect exactly as two over a ```string``` do.

A parameterization applies to any postfix type and composes with itself and with an indexed access in either order, so an intermediate name is never required:

```js
type N = string.<{ brand: 'E' }>.<{ brand: 'N' }>;   // refine a parameterized type
type T = [].<uint8>.<{ brand: 'B' }>;                // brand an array
type B = Box.<uint8>.<{ brand: 'B' }>;               // brand a generic application
type X = O['a'].<{ brand: 'B' }>;                    // brand an indexed access
type Y = (string | uint8).<{ brand: 'B' }>;          // brand a parenthesized type
```

Each denotes the same type its named form does &mdash; `type E = string.<{ brand: 'E' }>; type N = E.<{ brand: 'N' }>` and the chained spelling above are one type, not two equal ones.

**The base decides what ```.<>``` means, not the argument.** Where the base declares type parameters the arguments are types; otherwise they are a metadata record:

```js
type Box<T: type> = { value: T };
type A = Box.<{ a: uint8 }>;          // Box declares T, so this SUPPLIES it
type B = string.<{ brand: 'V' }>;     // string declares nothing, so metadata
```

The argument cannot decide it, because a metadata record is written as an object type — ```Box.<{ a: uint8 }>``` is the same text either way. This is the rule already used for the other two things that share the bracket: whether an argument is a type or a value, and which parameter a named argument fills, are both read off the declaration.

Where the base is a type parameter the reading waits for the instantiation:

```js
type F<T: type> = T.<{ brand: 'B' }>;
type G = F.<string>;                  // string.<{ brand: 'B' }>
```

A generic all of whose parameters have defaults can be written with an empty list, which is what lets it be branded without repeating the defaults:

```js
type Grid<T: type = float64> = { v: T };
type H = Grid.<>.<{ brand: 'V' }>;    // Grid.<> is Grid.<float64>
```

That is also why intersection is not the way to brand a primitive here. TypeScript writes ```string & { __brand: 'X' }``` because it has nowhere else to put the tag, and must therefore leave every ```primitive & object``` intersection inhabited to keep the idiom working. This proposal gives a brand a real home in the type, so it can reduce the case TypeScript cannot.

### Type Aliases and Recursion

A ```type``` alias may refer to itself and to other aliases, including mutually. Aliases are hoisted within a module, so declaration order doesn't matter.

An alias is a binding that can't be assigned, and in an expression it holds its type. A generic one holds the declaration before it is applied: ```Pair.<uint8>``` is a type, and ```Pair``` can be exported, copied and passed on. See [the value of a generic alias](generic-alias-values.md).

The only restriction is a layout restriction: a value type's layout may not contain itself, directly or through other value types, because such a layout has no finite size. A cycle is legal whenever it passes through a *reference position*: a field whose type is a reference type, an array element, an interface member, the values of an index signature, or a union that leaves a choice. ```T | null``` of an object type leaves one, and so does a union of several types, which has more than one possible layout and is stored by reference.

A field whose type is a value type class is stored inline by default, so a bare field of such a type embeds a copy. A subclass instance may not be assigned to one at all: the base's storage is its own width and a subclass that adds storage does not fit, so the store is refused rather than silently reduced to the base slice. The same is true of an array element and a tuple position, and of whole arrays and tuples: a ```[N].<Sub>``` is not a ```[N].<Base>``` and a ```[Sub]``` is not a ```[Base]```, since each is laid out as its own element type. A subclass that adds no storage has the base's layout, is a value as its base is, and is accepted at every position of the base. The subtype relation is untouched — a subclass still satisfies ```is``` and ```instanceof```, and a bound ```T extends Base``` carries the whole value — and ```subclass := Base``` is the explicit widening where the base part is actually wanted.

```js
value class Base { x: uint8; }
value class Sub extends Base { y: uint8; }                                  // adds storage
value class Same extends Base { get twice(): uint8 { return this.x * 2; } } // adds none
const subs: [2].<Sub> = [new Sub(), new Sub()];
// const b: Base = new Sub();               // TypeError: Sub is not assignable to Base
// const bs: [2].<Base> = subs;             // TypeError: [2].<Sub> is not assignable to [2].<Base>
// const t: [Base, uint8] = [new Sub(), 1]; // TypeError: Sub is not assignable to Base
// const pair: [Sub] = [new Sub()];
// const wide: [Base] = pair;               // TypeError: [Sub] is not assignable to [Base]
const s: Base = new Same();                 // Fine: the same layout
const ss: [Base] = [new Same()];            // Fine
```

Each of these is refused when it runs too, where the value arrives through ```any``` and the checker could not see it.

A whole tuple of value types follows the same rule one step further: it is stored only where its own tuple type is declared. A tuple type is covariant position by position, and that was written for a tuple two names share, where a store through the wider name is checked. A tuple of value types is a value. It is copied when it is bound, and the copy is laid out as its own positions, so a ```[uint8 | string]``` binding given a ```[uint8]``` would hold a tuple that refuses the string its type allows. Carrying the wider positions on the copy instead would make a copy into a conversion between two layouts, and a conversion between value types is written:

```js
const a: [uint8] = [3];
// const w: [uint8 | string] = a;            // TypeError: a tuple of value types is stored as its own positions
const w: [uint8 | string] = [...a];          // a new tuple, built at the wider type
const x = a := [uint8 | string];             // the same, as a conversion
w[0] = "s";                                  // fine, and a[0] is still 3
const sames: [Same] = [new Same()];
// const bases: [Base] = sames;              // TypeError, though Same adds no storage: a [Same] is not a [Base]
const bases: [Base] = [...sames];            // each Same is stored at a position of Base
```

The type relation is untouched here as well. ```a is [uint8 | string]``` is true, and a bound takes the tuple whole, as it takes a subclass whole:

```js
function first<T: type extends [uint8 | string]>(t: T): T { return t; }
const r: [uint8] = first(a);                 // T is [uint8]
function id<T: type extends Base>(v: T): T { return v; }
const sub: Sub = id(new Sub());              // T is Sub, though a Sub is not stored where a Base is declared
```

A tuple with a position of a reference type is not a value: a ```[Dog]``` is an ```[Animal]``` when both are classes held by reference, because the tuple holds pointers and a store through the wider type is checked where it is made.

| What a tuple of value types does at a wider tuple type | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Refused; the widening is a spread or ```:=``` | One more token where it is wanted. The message names both spellings | Rust and Zig convert a tuple only explicitly. It is the rule this language already has for a subclass at its base, and for a ```[N].<T>``` at another element type | A copy is always a copy of the layout | A store the checker accepts is never refused for its type. A tuple has one type | **Chosen** |
| Accepted, and the copy carries the wider positions | Nothing to write | Swift, C# and C++'s ```std::tuple``` convert a tuple element by element | A bind can change layout: two bytes become three for ```[uint8, uint8]``` at ```[uint8 \| null, uint8]``` | Sound, but the result is another type than its source, so it is no longer ```===``` to it, and a fixed array would still not convert | Rejected |
| Accepted, and the copy keeps its own positions | Nothing to write | None for a value | None | The checker accepts ```w[0] = "s"``` and it throws on a tuple nothing else holds | Rejected: what it did before |

The rule has no side door. An array built from a literal or a spread stores each of its elements, so ```[...subs]``` at a ```[].<Base>``` is refused as ```[sub]``` is; and a read-only window, which is otherwise allowed a wider element because nothing is stored through it, is not taken over such an array either, since every element read through it would be a ```Sub```:

```js
// const bs: [].<Base> = [...subs];          // TypeError: Sub is not assignable to Base
// const w: ReadonlySpan.<Base> = subs;      // TypeError: [2].<Sub> is not assignable to ReadonlySpan.<Base>
const sames: [].<Same> = [new Same()];
const ws: ReadonlySpan.<Base> = sames;       // Fine: Same adds no storage
```

An optional field of a value type class, ```T | null```, is inline too: a discriminant and the payload, defined in [memory layout](memorylayout.md#optional-values), so ```[10].<A>``` is ten instances and ```[10].<A | null>``` is ten optional instances, both contiguous. Closing a recursive cycle is therefore not a property of the field but of the class: a class that contains itself is not declared ```value```, so that its instances are held and passed by reference and its fields alias. ```sealed``` and ```abstract``` classes are reference types too, so a field of one holds any subclass directly and needs no modifier:

```js
type Tree = { value: float64, children: [].<Tree> }; // Through an array
type List = { value: uint32, next: List | null }; // Structural types are reference types
type Node = NumberNode | UnaryNode | BinaryNode; // A class union has many layouts, so it's a reference
type Expr = { k: 'num', v: float64 } | { k: 'sum', l: Expr, r: Expr }; // So has a union of object types
type Dir = { [name: string]: Dir }; // Through an index signature: a directory has as many entries as it was given

// type Bad = { next: Bad }; // TypeError: Bad has an infinite layout
// type Worse = { l: Worse } | { l: Worse }; // TypeError: one type written twice leaves no choice
// value class C { c: C; } // TypeError: a value type class cannot contain itself
// value class D { d: D | null; } // TypeError: an optional is inline, so this is still infinite
// value class D { name: string; d: D; } // TypeError: whatever its other fields are
class D { d: D | null; } // Fine: D is not a value class, so the field is a reference

type Expression = { op: string, operands: [].<Expression> } | Literal; // Mutually recursive
type Literal = { value: float64 };
```

Assignability between recursive structural types is decided coinductively: while checking whether ```A``` is assignable to ```B```, the pair is assumed to hold, and the check succeeds if nothing contradicts the assumption. This is what lets two independently declared but structurally identical trees be assignable.

Generic aliases use the same recursive graph rule. Repeating an application with the same declaration context and completed arguments closes a structural edge; it does not require endless expansion. Callable parameter and result positions do not embed their types' storage inline. Forming `type N<T: type> = { f: (N.<T>) => void }; type X = N.<uint8>;` therefore describes a finite recursive contract. Bare cycles and infinite inline layouts remain errors, and growing computations retain their evaluation budget. See [recursive alias formation](recursive-alias-formation.md) for the identity, publication and resource requirements and the evaluated alternatives.

A function over a recursive alias is generic like any other, and its calls are checked:

```js
type List<T: type> = { value: T, next: List.<T> | null };

function last<T: type>(list: List.<T>): T {
  while (list.next !== null) list = list.next;
  return list.value;
}
last({ value: 'a', next: { value: 'b', next: null } }); // 'b', a string
// last(5); // TypeError
```

### Literal Types

A literal is usable as a type, denoting the single value it names. String, numeric, boolean, and bigint literals all qualify:

```js
type Direction = 'north' | 'south' | 'east' | 'west';
let d: Direction = 'north';
// d = 'up'; // TypeError: 'up' is not assignable to Direction

type Bit = 0 | 1;
type Ready = true; // Inhabited only by true
```

A literal type is a value type: its identity is its value, and an untyped literal propagates into a literal-typed slot the same way a numeric literal propagates into a numeric type. A union of literals is the common form, and it pairs with structural types to make a discriminated shape without an enum:

```js
type Shape =
  | { kind: 'circle', radius: float64 }
  | { kind: 'rect', width: float64, height: float64 };

function area(s: Shape): float64 {
  return s.kind == 'circle' ? Math.PI * s.radius ** 2 : s.width * s.height;
}
```

A union of literals is what the ```keyof``` operator of the [type objects](typeobjects.md) extension produces, and what the [dependent record types](dependentrecordtypes.md) document uses for its discriminant fields and its JSON-Schema ```const```/```enum``` mappings. A single literal also refines a primitive to one value; a *range* of a primitive's values is expressed with [primitive metadata](primitivemetadata.md) instead.

A union of literal types can prove that a `switch` covers every possible input. An omitted label is allowed for a literal union. Choose an enum or sealed hierarchy when adding a case must alert callers. See [Exhaustiveness and its Limits](#exhaustiveness-and-its-limits).

### any Type

Using ```any | null``` would result in a syntax error since ```any``` already includes nullable types. Arrays of ```any``` are written ```[].<any>```, so generic code that fills in ```any``` for an element parameter is fine. (```[]``` alone is the *empty tuple*, not an array — the terse bracket pair went to the meaning that is actually written.) A fixed-length array of ```any```, ```[N].<any>```, is a length-N array of reference slots. For example:

```js
let a: [];
```

### Variable-length Typed Arrays

A generic syntax ```.<T>``` is used to type array elements. Throughout the proposal, generic parameters are declared with ```<...>```, as in ```class A<T: type> {}```, while all generic argument application, whether in a type or an expression, uses ```.<...>```, as in ```new A.<uint8>()```. The leading ```.``` avoids grammar ambiguity with the less-than operator in expressions like ```a<b>(c)```.

```js
let a: [].<uint8>; // []
a.push(0); // [0]
let b: [].<uint8> = [0, 1, 2, 3];
let c: [].<uint8> | null; // null
let d: [].<uint8 | null> = [0, null]; // Not sequential memory
let e: [].<uint8 | null>|null; // null // Not sequential memory
```

```new [].<T>()``` constructs the same empty variable-length array as the ```[]``` literal at that type, and is the form to reach for where no literal is convenient - assigning a fresh column inside a generic method, for instance.

The constructor of an array type takes one argument, the source of the elements. Anything iterable is a source, and the array is a copy of it, never a view:

```js
const a = new [].<uint8>(new Set([3, 1, 2])); // [3, 1, 2]
const b = new [4].<uint8>([1, 2, 3, 4]);      // exactly four, for a fixed length
const c = new [].<uint8>(a);                  // a copy: c !== a
// new [4].<uint8>([1, 2, 3]);  TypeError: the type has 4 elements
// new [].<uint8>(8);           TypeError: 8 is not iterable
```

```new A(source)``` is the array that ```const t: A = [...source];``` binds, so each item is checked as a store to an element is. With no argument a fixed-length array holds the default of its element type at every index, each element its own, and a variable-length one is empty; where the element type has no default, a fixed-length array needs its source. This is how ```Set``` and ```Map``` read their one argument, and a nullish source is no source, as it is for them.

A number is refused, not read as a count and not read as a value to fill with. The count is the length in the type, or [```withCapacity```](#array-length-type-and-operations) for an array that grows, and a fill is ```new [4].<uint8>().fill(7)```. A view of existing storage is a [```Span```](#array-views), which a construction never is.

The index operator doesn't perform casting just to be clear so array objects even when typed still behave like objects.

```js
let a: [].<uint8> = [0, 1, 2, 3];
a['a'] = 0;
'a' in a; // true
delete a['a'];
```

Deleting an indexed element of a typed array results in a type error since typed arrays cannot contain holes. When the receiver type and key establish that the target is a typed position, the error is reported before evaluation, including in an uncalled function. For example, deleting position `0` of a `[2].<uint8>` or `[uint8]` is an early error. An ordinary property, or a key beyond a fixed tuple's positions, is not a typed position. When the target is only known dynamically, the attempted deletion throws a `TypeError`; array resizing and reference-liveness rules are unchanged.

The runtime refusal follows the backing contract even through `any` and reflection, including currently absent protected indices. Owned typed Array `pop`, `shift` and shrinking `splice` check tail descriptors at their ordinary deletion steps but retain those locations until the final length truncation. A failed length update cannot leave a deleted tail; actual removals retain ordinary reference invalidation and descriptor-barrier behavior. See [typed storage deletion](typed-storage-deletion.md) for the decisions, phases and reentry rules.

The same deletion check applies to a union when every executing alternative establishes protected storage. For example, `delete a[0]` for `a: [2].<uint8> | [3].<uint8>` and `delete o.x` when every alternative declares typed `x` are early errors. Optional chaining removes alternatives on which no deletion occurs. A dynamic alternative or key keeps the runtime judgment; an index beyond all fixed extents does not become a typed position.

The proof also covers finite key sets. Deleting `a[k]` for `a: [2].<uint8>` and `k: 0 | 1` is an early error, as is deleting `o[k]` when every possible key selects a declared typed property. Compare actual Symbol identities. Every executing receiver/key combination must establish protected storage; an unknown key or a fixed-container nonposition keeps this judgment dynamic. Deletion does not perform a read-bounds check.

The protected index domain also includes every canonical array index of a growable typed array, each written fixed tuple position whether or not it has a default, and the tail of a tuple with a proved trailing unbounded array rest. Thus `delete a[0]` is an early error for `a: [].<uint8>` or `a: [uint8 = 1]`, and `delete a[99]` is an early error for `a: [uint8, ...[].<uint8>]` even when its current rest is empty. The judgment uses the declared domain, not current occupancy. Noncanonical keys and fixed tuple nonpositions remain ordinary properties. A fixed, nested or non-final rest does not imply an unbounded domain; an unresolved domain or key retains runtime checking. Resizing and reference-liveness rules are unchanged.

```js
const a: [].<uint8> = [0, 1, 2, 3];
// delete a[0]; TypeError: Cannot delete an element of a typed array
```

### Fixed-length Typed Arrays

```js
let a: [4].<uint8>; // [0, 0, 0, 0]
// a.push(0); TypeError: a is fixed-length
// a.pop(); TypeError: a is fixed-length
a[0] = 1; // valid
// a[a.length] = 2; Out of range
let b: [4].<uint8> = [0, 1, 2, 3];
let c: [4].<uint8> | null; // null
```

Typed arrays would be zero-ed at creation. That is the allocated memory would be set to all zeroes.

Sharing a fixed-length typed array across agents is opt-in with the ```shared``` modifier. A ```shared``` array is backed by a SharedArrayBuffer and follows the host's cross-origin isolation requirements for shared memory:

```js
let a: shared [4].<uint8>;
```

### Mixing Variable-length and Fixed-length Arrays

```js
function bytes(c: boolean): [].<uint8> {
  const a: [4].<uint8> = [0, 1, 2, 3];
  const b: [6].<uint8> = [0, 1, 2, 3, 4, 5];
  return c ? [...a] : [...b];
}

function padded(c: boolean): [6].<uint8> {
  const a: [4].<uint8> = [0, 1, 2, 3];
  const b: [6].<uint8> = [0, 1, 2, 3, 4, 5];
  return c ? [...a, 0, 0] : b;
}
```

### Any Typed Array

```js
let a: []; // [].<any> is the same type, spelled explicitly
let b: [] | null; // null
```

### Tuple Types

A closed declared default is validated when its tuple or object type is formed, including interface properties, even if no value needs the default. Literals and folded expressions receive the same conversion check as other evaluable defaults. Generic-dependent defaults are checked after specialization supplies their dependencies. The existing compile-time evaluation budget applies, and the converted default is used consistently by construction and reflection.

A declared integer default uses the digits you write, including a unary sign. Its type determines which values fit. The same declaration can therefore produce different defaults at different type arguments.

```js
type Entry<T: type> = { id?: T = 9007199254740993 };
const exact: Entry.<uint64> = {};
const rounded: Entry.<number> = {};
String(exact.id);   // "9007199254740993"
String(rounded.id); // "9007199254740992"

type Tail = [int64 = -9223372036854775808]; // fits
// type Bad = [int64 = -9223372036854775809]; // early type error
```

The converted value belongs to the type. Construction, reflection and type identity all use it. An explicit `Number(...)` still rounds, and `uint8(9007199254740993)` explicitly wraps to `1`. See [Declared integer defaults](declared-integer-defaults.md) for the boundary rules and alternatives.

A tuple rest spreads a sequence type: its resolved, canonical operand must be an array or tuple. Write `[...[].<T>]` for an unbounded run of `T`; `[...T]` is valid only when `T` resolves to a sequence. Dependent generic operands retain this requirement until substitution, without rejecting the open declaration. Closed scalar and `any` operands, and unions that do not canonicalize to one sequence type, are errors. `Reflect.makeType` enforces the same formation rule.

A tuple type is a fixed-length sequence of individually typed positions, written with the element types in brackets. Where ```[N].<T>``` is N elements of one type and ```[].<T>``` is any number of one type, ```[T1, T2, ...]``` is a fixed count of possibly-different types:

```js
let pair: [uint32, string] = [1, 'a'];
let triple: [uint8, uint8, uint8] = [255, 0, 128];
```

A proven constant index retains a required tuple position's type. A literal-typed key such as `i: 0`, or an unannotated numeric `const i = 0`, selects the same position as `t[0]`. Calls, reads, stores and borrows through it use that position's contract, and a proven negative, fractional or out-of-range fixed-tuple index is an early type error. Key facts respect lexical shadowing and explicit annotations, including `any`. General numeric indexing and positions whose presence or correspondence depends on defaults or a rest remain subject to runtime checks.

```js
function update() {
  const t: [uint8] = [1];
  const i = 0;
  t[i] = 2;       // Valid uint8 store
  // t[i]();     // Early type error: uint8 is not callable
  // t[i] = 's'; // Early type error: incompatible store
}
```

A trailing position may carry a default, which is what lets a shorter array satisfy a longer tuple return, as the typed return values for destructuring section uses. *Trailing* is a rule, not a habit: a position without a default may not follow one that has it, and no default may follow a spread. A tuple is positional, so the only way to leave a position out is to stop short of it, and that omits a suffix and nothing else - a default anywhere but the tail could never be taken, since supplying the position after it supplies it too. A shape that wants to omit something in the middle names its members, which is an object type.

```js
let p: [uint8, uint32 = 10] = [1]; // p is [1, 10]
```

A tuple may spread another tuple or an array type, at the front or the back, which is how a variable head or tail is expressed:

```js
type Row = [uint32, ...[].<float32>]; // An id followed by any number of floats
type Grown<T: type> = [...Row, T]; // Row with one more typed position appended
```

Intersecting a tuple, or an array, with an object type produces an array-like value that also carries named properties — the shape a regular-expression match result has, for instance:

```js
type Match = [string, ...[].<string>] & { index: uint32, input: string };
```

The homogeneous counterpart of that, an array with named properties, is equally an ```interface X extends [].<E>``` as the tagged-template section writes ```TemplateStringsArray```; the intersection form is the general spelling when the positions differ.

The same reading gives each parameterized family its top: ```Set.<any>``` is a set of some element type and ```Map.<any, any>``` a map of some key and value types, and every specialization is assignable to its family's top. Element invariance is untouched for every other argument, for the reason it is untouched for arrays - what makes ```any``` admissible where general covariance is not is that a store is checked against the receiver's own element type at run time, so writing through the wider view is refused whatever the static type permitted. A BARE ```Map``` or ```Set``` is not the top; the top has a spelling, and it is the one that composes, as ```Map.<string, Set.<any>>``` does.

Layout follows the same rule as a class: a tuple of value types is itself a value type laid out contiguously, and a tuple containing a reference position is a reference type. Every tuple is an array, so the array-of-any type ```[].<any>``` doubles as the bound of the tuple family: a type parameter written ```T extends [].<any>``` is satisfied by any tuple or array, which is the bound the [RegExp](regexp.md) and [binary packet](examples/binarypacket.md) documents use to accumulate element types. That bound was spelled ```[]``` in an earlier draft. It moved because the short form was never actually used for it — across this document, the other design documents and the 190-program challenge corpus, ```[]``` in bound position appeared zero times while ```[]``` meaning the *empty tuple* appeared about thirty, and the empty tuple had no spelling at all. The old reading also failed silently: ```[]``` was not an error, it was a different type, so a reader who wrote it expecting TypeScript's meaning got a program that compiled and meant something else.

#### Fixed-length arrays and tuples are values

A fixed-length array of value types, and a tuple of value types, are value types, as a value class is. They have no declaration to carry the word ```value```, so they are values exactly when their elements are. They are copied when bound, assigned, stored into a typed field or element, passed and returned, and two of them are equal when their elements are. A dynamic array ```[].<T>``` is not: it owns storage that can grow, and is shared when assigned, as every JavaScript array is. Neither is an array or tuple with an element that is a reference.

```js
const a: [2].<uint8> = [1, 2];
const b = a;                      // a copy
b[0] = 9;
a[0];                             // 1

const u: [2].<uint8> = [1, 2];
a === u;                          // true: the same value
new Set([a]).has(u);              // true: one member, as for a value type class

const m: [2].<[2].<uint8>> = [[1, 2], [3, 4]];
m[0][1] = 5;                      // in place: a store through a path copies nothing
m[1] = m[0];                      // copies the row in; the two rows stay two
const row = m[0];                 // a copy of the row

function cross(p: [3].<float32>, q: [3].<float32>): [3].<float32> { /* ... */ }   // nothing allocated

const grow: [].<uint8> = [1];
const same = grow;                // the same array: a dynamic array is an object
```

This is what makes the layout true. ```[2].<[2].<uint8>>``` is four bytes only if no program can tell that the two rows are separate objects, and [memory layout](memorylayout.md#optional-values) names the four ways a program can tell: a store that does not copy, a read that does not copy, equality by identity, and a weak reference. All four are closed for a value type class, and are closed here in the same way, so ```new WeakRef(a)``` is a TypeError and a tuple of value types has a ```byteLength```.

To share one instead of copying it, say so. A callee stores to its caller's array through a ```ref``` parameter or a window; a binding or a loop reaches storage in place with ```ref```; and a large array is passed without a copy as a ```Span``` or a ```ReadonlySpan```, which is what a window is for.

```js
function scale(ref out: [3].<float32>, k: float32) { out[0] *= k; }      // scale(ref v, 2)
function scaleAll(out: Span.<float32>, k: float32) {                    // scaleAll(v, 2)
  for (let i = 0; i < out.length; ++i) out[i] *= k;
}
const ref row0 = m[0];                                                   // the row itself
for (const ref r of m) r[0] = 9;                                         // writes m
```

A binding is where the copy is made, whatever the expression: ```const q = c ? p : r``` copies, and so does a binding from a call. A method that returns the value it was called on, as ```sort```, ```reverse``` and ```fill``` do, returns that value and not a copy, so a chain stays in place, and binding the result copies it:

```js
a.sort().reverse();               // sorts a, then reverses a
const s = a.sort();               // sorts a; s is a copy of it
```

Only a ```new``` and a literal are built directly in the binding, with no copy.

An argument whose parameter is a window is not copied, since a window is over storage the callee does not own. An untyped function is given a copy, as it is of a value type class; hand it a window if it is to work in place.

| What a fixed-length array or tuple of value types is | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| A value: copied when bound, assigned, stored, passed and returned; compared by value | One rule for every aggregate of value types, and the rule a value type class already follows. Equality and ```Map``` keys work. ```const b = a``` no longer shares a fixed array | Go's ```[N]T```, with the slice as the reference form; Rust's ```[T; N]``` and tuples, ```Copy``` when their elements are, with ```&[T]``` to borrow; Zig; Swift; D; C++'s ```std::array``` and ```std::tuple```; C#'s ```ValueTuple``` | No allocation to make or return one. A real copy of N elements at each bind and pass; a window avoids it | The layout table is true: all four channels are closed | **Chosen** |
| An object when named, inline when stored | JavaScript habits hold for a named array. ```const r = m[0]``` copies while ```const b = a``` shares, for one type | C, where an array in a struct is storage and a named one decays to a pointer | No copy to bind. An allocation per value and per read out of a slot | One type with two behaviours, and no way for the checker to tell which a store is to | Rejected |
| Always a reference, never inline | JavaScript's rule | Java, C# arrays, JavaScript | A matrix is an array of pointers | Contradicts the layout this document gives a fixed array | Rejected |
| A tuple is a value and a fixed array is an object | Tuples gain equality and cheap returns; arrays keep every habit | C# | Mixed | ```[uint8, uint8]``` and ```[2].<uint8>``` are the same bytes and would behave differently, where every tuple is an array | Rejected |

##### A store to a copy

Copying has one failure nobody sees: a store to a copy that was taken for the original. It is an error where it is written.

```js
function scale(out: [3].<float32>, k: float32) {
  out[0] *= k;                    // TypeError: out is a copy of the argument and nothing reads it after this store
}
value class Stack {
  items: [64].<uint32>; top: uint32;
  push(x: uint32) {
    const items = this.items;
    items[this.top] = x;          // TypeError: items is a copy; write this.items[this.top], or bind with const ref
    this.top += 1;
  }
}
for (const row of m) row[0] = 9;  // TypeError: row is a copy of the element; iterate with const ref
value class Particle { x: float32; step(): void { this.x += 1; } }
function moved(p: Particle): Particle { p.x += 1; return p; }   // fine: the copy is used
const initial: Particle = new Particle();
function stepCopy() { const p = initial; p.step(); }   // TypeError on the discarded change to p
function advance(p: Particle) { p.step(); }            // an override can have other effects
```

The rule covers a value type class, a fixed-length array and a tuple alike. A binding holds a copy when it is a parameter whose type is written or follows from the function type it is passed as, a binding initialized from anything but a ```new``` or a literal, a name an object pattern binds, or the variable of a ```for...of```, and none of them is declared ```ref```. A store to a field or element of one, by an assignment, a compound assignment or an update, is a TypeError when nothing can read the binding afterwards.

It is written to have no false instance. A binding is judged only when every use of it is such a store or a read of a primitive field or element; one that is passed, returned, called a method on, captured by a function, or taken by ```ref``` or by a window is left alone, since something may read it or hold a second name for it. A method call is the one exception: a call, as a statement, of a method whose body does nothing but store to ```this``` is a store to the copy. Its body may read its parameters, its own locals and fields of ```this```, store to fields of ```this```, and call methods of the class that do the same; anything else, such as an output, a ```throw```, a loop or a store elsewhere, makes the call the program's own, and so does an overload or an override that may run in its place. A catchable arithmetic exception is observable. The checker must establish normal completion of division, remainder, exponentiation and shifts before it can diagnose an entire call or a direct store on that binding as lost. A binding at the top level of a script or module is not judged, because other code can read it. It applies in checked code only, and to bindings whose type is written or follows from typed storage, so an untyped helper that is handed a copy is not caught. A name that an array pattern binds is a copy too and is not caught, because the checker has no type for it. The parameter of a callback handed to an array's ```forEach``` has the element's type, so a store through it is judged.

The checker follows a known construction through immutable bindings that preserve its class. The selected method and any other methods it calls on `this` must be established on that receiver. A parameter or mutable array element typed `Particle` can hold a subclass from another script or module. Its `step` may update a counter, even when the caller never reads its copy. A direct final store to the parameter's numeric field still has the usual diagnostic.

The arguments also count. Given a method `set(v: uint8) { this.x = v; }`, `p.set(4)` can be diagnosed when nothing reads the copy afterwards. In `p.set(next())`, the caller still observes anything `next()` does, including throwing an exception. The same applies to a getter read or an iterator consumed by a spread argument.

For example, a method that executes `this.n /= k` on a copied `uint8` can throw `RangeError` when its parameter is zero. A caller can catch that exception even if it never reads the copy. A body that divides by a fixed 2 still has the discarded-store diagnostic. Number and binary floating-point division by zero have their ordinary floating-point result. An independently illegal integer expression such as `p.n /= 0` keeps its zero-divisor diagnostic.

| How a lost store is prevented | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| A store to a copy that nothing reads afterwards is an error | Nothing to write; the message names what was meant. A copy that is used is untouched | Rust warns of a value assigned and never read; Go's linters report a field assignment that is never observed; C# refuses a store to a field of a struct returned by value | None at run time | Catches the out-parameter, the cached field and the loop variable. Cannot see into untyped code | **Chosen** |
| A parameter or ```const``` binding of a value type cannot be stored to | Certain, and familiar | Rust's bindings without ```mut```; Swift's ```let``` and parameters; Zig's parameters | None | Refuses ```const p = new P(); p.x = 1```, which is how an object is built, and changes what ```const``` means | Rejected |
| Only a parameter cannot be stored to | Small | Zig | None | Misses the cached field and the loop variable | Rejected |
| Nothing | Nothing to learn | Go, C++ and D leave it to the programmer | None | A store silently does nothing | Rejected |

A result is a copy too. A function copies what it returns, and a getter is a function, so a store through the result of one is to a copy that nothing names, and nothing can read it afterwards:

```js
const pick = (i: uint8): Particle => particles[i];
pick(0).x = 1;                    // TypeError: a call answers a copy, and nothing names this one
value class Body {
  p: Particle;
  get center(): Particle { return this.p; }
}
const body: Body = new Body();
body.center.x = 1;                // TypeError: center is a getter, which answers a copy
body.p.x = 1;                     // fine: the field's own path
const p = pick(0); p.x = 1; particles[0] = p;   // fine: bound, changed and stored back
```

The same mistake with a typed ```Map``` cannot be written as a path: ```cache.get(key).x = 9``` is already an error, because the result may be ```undefined```, and so are ```list.at(0).x = 9``` and ```list.find(f).x = 9```. It is written by binding and narrowing, and that binding holds a copy as a binding of the value does:

```js
const g = cache.get(key);         // Particle | undefined
if (g !== undefined) g.x = 9;     // TypeError: g is a copy and nothing reads it after this store
if (g !== undefined) { g.x = 9; cache.set(key, g); }   // fine: stored back
```

A store through a call or getter result is an error when the selected function is known to return a copy. A lexical function, a named static method, or an own instance member of a known construction can establish that. An instance member needs both the actual class and the declaration that supplies the read. A checked subclass cannot declare a field over an inherited getter, but a dynamic instance can still acquire an own property over it.

```js
function first(a: [].<Particle>): ref Particle { return ref a[0]; }
first(particles).x = 1;           // lands: a ref result is a location, not a copy
scores.sort()[0] = 9;             // lands: a built-in may return what it was given

class Shape { o: Point; get origin(): Point { return this.o; } }
const shape: Shape = new Shape();
shape.origin.x = 1;                         // TypeError on a write to the getter's discarded result
function nudge(s: Shape) { s.origin.x = 1; } // a later caller can supply live storage
// class Sprite extends Shape { origin: Point; }          // TypeError: Shape declares origin an accessor
```

A later script can pass `nudge` an instance with its own data property named `origin`. The write then changes the caller's point. A method has a similar case. A callable field typed `() => Point` can hold `Reflect.get.bind(null, holder, "point")`, which returns the point in `holder` directly. The same behavior is possible through an open child of a sealed root in another module. Even on a known receiver, a getter or method override returning `any` can return an ordinary object. Assigning through the result changes that object. The checker checks the actual result types as well as the base contract. It leaves a write through uncertain dispatch to execution even when the producer sees no subclass. A constructor or field initializer can install an own property before the instance is sealed, and static initialization can change a descriptor before the prototype freezes. Where the receiver is known, its initialization is understood and its own selected member returns by value, the diagnostic still applies.

| What a store to a result does | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Diagnose an established by-value result, including an own method or getter of a known sealed instance | Identifies a discarded write on a known construction. A base-typed parameter needs no annotation at the call site | C# diagnoses stores to a returned struct. Here the receiver can also have an own data property | Bounded source checks at check time. No runtime guard | A later subclass can supply live storage. Some genuinely discarded stores on unknown receivers run | Chosen |
| An error for value type classes only | Misses ```entity.position.x = 1``` on a class held by reference | Rust, where only a struct is returned by value | None | No false instance, and the store on a reference class is lost silently | Rejected, now that a field cannot replace an inherited accessor |
| An error for every declared method and getter, of every class | Also catches the store on an extensible or ```dynamic``` instance | C#, where a subclass cannot replace a property with a field | None | Refuses a store that lands where an instance was given an own property of the name, or where a subclass's field holds a function that answers a location | Rejected |
| Nothing | Nothing to learn | Rust's compiler accepts a store to a field of a temporary; Clippy reports one to a struct or tuple literal only | None | The store is silently lost | Rejected |

### Array length Type And Operations

A proved intrinsic `push`, `pop`, `shift`, `unshift` or `splice` on a fixed-extent array is an early error when its established length effect necessarily changes that extent. Compute `splice` effects after index coercion and clamping. Zero-item insertions, removing from an empty array and equal-count replacement do not fail this extent rule. Dynamic extents, unknown counts and replaced methods retain runtime checks. Unchanged length does not waive element, storage or reference-liveness rules.

The type of an array gives its methods their signatures, in a function as at the top of a file and for every element type. `sizes.push(300)` on a `[].<uint8>` is an early error, the `u` in `users.map((u) => u.name)` is a `User`, and the result of `users.filter(…)` is a `[].<User>`. A method that the file replaces, or that an earlier script has replaced, has no such signature. See [Methods of typed arrays](array-methods.md).

A signature is not a proof, because other code can replace a method before the call. Three kinds of judgments need a proof that the call selects the intrinsic: that a call changes a fixed length, that a test is dead, and that a check can be left out. Own properties, prototypes and getters can change the function selected by a lookup. A bounded source proof can use fresh lexical origins and engine-owned identities. Uncertain cases retain runtime checks. An execution-time inline-cache guard is no such proof.

The original `push`, `unshift`, `splice` and `fill` use [the numeric context of each destination](array-numeric-arguments.md). With `const x = 9007199254740993` and `const a: [].<uint64> = []`, both `a.push(x)` and `a["push"](x)` store exactly 9007199254740993. This holds even if the method is known only at runtime. An untyped replacement receives the ordinary Number 9007199254740992. Argument effects can change the array, but the call keeps the function it already selected. The indices and counts of `splice` and `fill` keep their usual coercions.

The original `push`, `unshift` and `splice` check the supplied items of an owned typed array together. The method first checks length, index and movement constraints. It then takes the items in order at their actual destination types, before looking up the species, moving elements or changing storage. [Ordered scalar rests](scalar-rest-storage.md) that depend on the whole sequence keep their checks at the writes.

```js
const xs: [].<uint8> = [1, 2, 3];
const input: any = [4, "bad"];
try { xs.splice(1, 1, ...input); } catch (e) { /* TypeError */ }
// xs is still [1, 2, 3].

Object.defineProperty(xs, "2", { writable: false });
try { xs.splice(1, 2, 4, 5); } catch (e) { /* TypeError */ }
// Both items fit. The second write fails, leaving [1, 4, 3].
```

Argument evaluation, iteration and user conversions keep their effects. Even a failed call can therefore change the array through user code. `fill` remains repeated assignment. It takes its value at each reached write and skips conversion on an empty range. See [when insertion arguments are checked](array-numeric-arguments.md#when-are-insertion-arguments-checked).

The original `with` and `toSpliced` also use [the numeric context of the copy](copy-numeric-arguments.md). With `const a: [1].<uint64> = [1]`, both `a.with(-1, x)` and `a.toSpliced(0, 1, x)` preserve every digit of `x` above. The first result keeps the fixed extent. The second can grow. For a tuple, `with` takes the replacement at the selected position after checking the index. The positions alone give `toSpliced` no insertion type. It reads the prefix before taking the inserted items and the suffix afterwards. Neither method reads the elements it replaces or removes.

The original `includes`, `indexOf` and `lastIndexOf` take [one search argument at the comparison type](search-numeric-arguments.md). Given `const a: [].<uint64> = [x]` and `const b: any = a`, `a.includes(x)`, `a["includes"](x)` and `b.includes(x)` all find the same integer. With `const y: any = x`, `a.includes(y)` misses because `y` already holds the rounded Number. A tuple searches at the union of its position types. A window uses the element type it exposes. The start index keeps its ordinary meaning.

On a `Span.<T>` or `ReadonlySpan.<T>`, `slice`, `filter`, `toSorted`, `toReversed`, `with` and `toSpliced` return growable owned arrays of `T`, even if the window has a stated length or the result is empty. A widened read-only window supplies its own `T`. The copy takes its storage type after initial coercions and before reading source elements. Every source read checks the window at that point. A completed copy is independent of later relocation or resizing of the source.

Comparators for `sort` and `toSorted` must accept the two elements; their result retains JavaScript numeric coercion, so returning `"0"` is allowed. Reducers must accept the accumulator, element, index and receiver; the accumulator may have a different type from the element. It has the type of the callback's first parameter, or that of the result that the callback is written to return, or else that of the initial value: `sizes.reduce((sum: uint32, x) => sum + uint32(x), 0)` adds at 32 bits. No callback body is executed or ordering law proved during checking.

A copy made by `slice`, `filter`, `toSpliced`, `splice` or `concat` has the storage type the operation creates. A homogeneous copy is growable, even when its source has a fixed extent. Knowing the result's initial length does not make that length part of its storage type. `toSorted`, `toReversed` and `with` are the exception, because they cannot change a length: on a fixed-length array each returns an array of that fixed length, as [described below](#fixed-length-copies). Tuple positions are retained only when the operation guarantees them. Mutating `sort` and `reverse` return their receiver. None of these facts removes a reference-liveness check.

An array type takes one type argument, its element. The type of a length - and of an index, a ```capacity```, and a view's length - is the language's *index type*, fixed for every array rather than declared per array.

```js
[].<T>
```

```js
let a: [].<uint8> = [0, 1, 2, 3, 4];
let b = a.length; // 5, a Number
```

The index type is ```number```. A count is a whole number from 0 to 2⁵³ − 1, and that full range is allocatable and usable: an array type is not bounded by the maximum length of an ordinary ```Array```, which a view over a large buffer can exceed. An instance is an ```Array``` in its methods and its element behaviour, and not in its extent limit.

A write to a typed array's `length` is a typed count boundary too. `a.length = 3` is valid for a growable array; `a.length = "3"`, `a.length = -1` and `a.length = 1.5` are early type errors, and so is a value of a sized integer type, which is written as `number(n)`. An `any` value is checked at runtime: a value that is no Number is a TypeError, and a Number that is no count is a RangeError. Untyped arrays retain JavaScript's existing length coercion.

An explicit increase of a typed array's `length` initializes every new position with its backing type's default. These are present own elements, including when the default is `undefined`; they are never holes. Each position gets its own default and any required value copy. A type with no default refuses this increase. The engine prepares the defaults before publishing any of the requested new elements, length or allocation change. Ordinary default-evaluation effects remain observable, and a conflicting reentrant resize or backing-contract change rejects the outer operation. Descriptor and extensibility checks precede initialization and are checked again before publication. See [length-growth initialization](array-growth-initialization.md) for the decisions and insertion follow-up.

Owned typed Array elements must be own data properties. Acquiring that storage refuses remaining own accessors after membership reads but before materialization writes; reflective data-to-accessor replacement throws `TypeError`. This includes `[].<any>` and tuple backing. Ordinary property references, named Array properties, and inherited values used to initialize missing own data retain their separate rules. See [typed Array accessors](typed-array-accessors.md) for alternatives, failure phases, and reference behavior.

Acquiring owned array or tuple storage from a compatible sparse Array explicitly initializes missing own elements from their admitted values while preserving identity. A hole supplies `undefined`, not a type default; inherited values are retained without replaying getters. Pure `is` checks do not initialize storage. Publication follows successful materialization and revalidation, and failures preserve earlier ordinary effects. See [sparse incoming admission](sparse-storage-admission.md) for descriptors, reentry, and the decisions.

An indexed write that grows typed storage initializes skipped positions from their actual defaults before publishing the new tail. A new own data element defined without a value uses its type's default; explicit `undefined` is still a supplied value. Growing `unshift` and `splice` keep their new tail definitions private until the new extent is initialized, so inserting supplied functions does not require function defaults. Once insertion arguments have passed, existing-element writes and independent callback effects remain visible on a later failure. Capacity and reference invalidation change only when growth publishes. See [insertion initialization](array-insertion-initialization.md) for descriptor, callback and failure-order rules.

A literal length that contradicts a fixed extent is an early type error, even in an unused function. A compatible count does not waive the [reference-liveness rules](references.md): resizing during a `ref` loop still fails, and removing a borrowed element still invalidates that borrow.

One type describes every count that a container reports or accepts: a ```length```, a ```capacity```, an index, a view's length, and the ```size``` of a ```Map``` or ```Set```. Strings, untyped arrays and ```Uint8Array``` count in it too. So counts of different containers can be compared, ```map.size < array.length``` as well as ```text.length === array.length```, and ```a.length / 2```, ```a.length - 1``` of an empty array and ```Math.sqrt(a.length)``` give what they give for every other array. A program that stores a count in a sized integer converts it, as ```uint32(a.length)```. [Counts](counts.md) compares this with counting in a sized integer.

An index is a count as well. Reading an element at -1, 0.5 or `NaN`, or past the end, throws a RangeError, and storing to one of the first three does too. At a constant index of the first two kinds it is an early error. A missing index, `undefined` or `null`, throws a TypeError. An array with no element type answers ```undefined``` to all of these, exactly as it does today.

A search that finds nothing gives ```undefined``` in typed code, and -1 in any other: ```const i = users.indexOf(u); if (i !== undefined) users.splice(i, 1);```. A test for -1 is an early error there. [Searches](searches.md) shows the rule and what else was considered.

An implementation may be unable to reach the full range - a host whose arrays are ordinary ```Array``` objects cannot. It reports such a count as unimplemented rather than as a range violation, because a ```RangeError``` would say the language forbids the value and a reader would conclude the range does not exist.

An earlier draft of this design read a second type argument as the length type, written ```[].<T, Length = uint32>```. It was never implemented: the argument parsed and was discarded, so every such array got the default length type regardless of what was written, which made a typo indistinguishable from a feature. An array type with more than one type argument is now refused. Should a per-array index type be wanted later, an optional second argument defaulting to the index type can be added without changing the meaning of anything written today.

Setting the ```length``` truncates or initializes new elements as applicable. Growth reallocates only when the current capacity is insufficient.

A ```[].<T>``` keeps a capacity at least its length, so ```push``` is amortized O(1); a reallocation copies the existing elements by their layout, which for value types is one contiguous copy rather than an element-by-element loop.

The capacity - the allocation backing the array, counted in elements - is controllable, so a loop that knows its output size allocates once. ```capacity``` reads it, ```reserve(n)``` grows it to hold at least ```n``` elements without changing the length, and the static ```[].<T>.withCapacity(n)``` constructs an empty array with room for ```n```:

The intrinsic `[].<T>.withCapacity(n)` accepts the index type and returns an empty growable `[].<T>`. Publish that static contract only when bounded origin and effect facts prove that the call selects the original method. The property remains replaceable: prior mutation, getters, argument effects, or a future call through an unknown origin can defeat the proof. Capacity is allocation state, never a fixed extent or permission to keep references live across relocation.

A proved tuple mutation checks each actual destination slot. For `splice`, each inserted item takes the type of its position at the proposed final length. The union used to read a tuple cannot authorize a write. `reverse`, `copyWithin`, `fill` and `splice` must respect their index conversions, selected ranges, overlap order and permitted stored-value conversions. For `[uint8, string]`, moving the String to slot zero fails; filling only slot one with a String is valid. Empty ranges perform no writes. Unknown indices, effects, replacements and `any` remain dynamic, and an arbitrary sort callback proves no permutation. Store compatibility proves neither extent preservation nor reference liveness.

```js
const out = [].<uint32>.withCapacity(1024); // length 0, capacity >= 1024
out.push(x); // No reallocation until the capacity is exceeded
out.capacity; // >= 1024
out.reserve(4096); // Grow the allocation; length unchanged
```

Capacity never shrinks implicitly, and shortening the array does not release it either - a ```length =``` or a ```pop``` changes the length and leaves the allocation where it is. ```shrinkToFit()``` is what releases it, down to the length. Asking to release room the array does not have is a no-op, so a caller need not know the capacity to ask, and a fixed ```[N].<T>``` is always already at fit. A fixed ```[N].<T>``` has no allocation distinct from its type: its capacity is exactly ```N``` for the life of the array, a ```reserve``` within ```N``` is a no-op, and a ```reserve``` past ```N``` is a TypeError - the same refusal a ```push``` or a ```length =``` gets, since the storage is the extent and the extent is part of the type. A ```reserve``` that reallocates invalidates every reference into the array, so the next read or write through one is a TypeError - the relocation half of the [liveness rules](references.md), which is the half that exists because a ```reserve``` changes capacity without changing length and no length check could see it. Because a fixed ```[N].<T>``` never reallocates, a reference into one is never invalidated by a ```reserve```. ```withCapacity``` reserves rather than fills - a zero-filled array of a known length is a fixed ```[N].<T>```.

A ```shrinkToFit``` that actually releases relocates too, and it invalidates MORE than a shortening does. Removing an element invalidates the reference to the element removed and leaves the rest readable, because that storage has not moved; releasing capacity moves all of it, so every live reference goes, including ones to elements that remain. The release is binding rather than a request an implementation may decline - an optional relocation would make an optional invalidation, and a program correct on one implementation would raise on another.

These three members live on the prototype of an array that HAS an element type, which inherits from ```Array.prototype```. Every array method reaches a typed array unchanged, and ```capacity```, ```reserve```, and ```shrinkToFit``` reach only an array with an element type - ```'capacity' in []``` is false for an ordinary array. Putting them on ```Array.prototype``` would add three members to every array in the language that exist to refuse the receiver they will usually have.

A count passed to one of these is CHECKED rather than coerced. ```a.reserve("4")``` is refused, because an operation that accepted a String as a count would disagree with the operations that report one. A Number that is no count, such as -1 or 1.5, is a RangeError, and an early error where it is written. The ceiling is that of a count, not the maximum length of an ordinary ```Array```.

A write to `capacity` is an early type error when the actual getter-only descriptor is established. The array type alone is insufficient: an own writable shadow or a replacement setter may make the write valid. The same principle applies to a collection's `size`. Compound stores and updates retain the write requirement; a skipped logical store does not. Establishing the descriptor runs no getter and changes neither reservation nor reference liveness.

```js
let a: [].<uint8> = [0, 1, 2, 3, 4];
a.length = 4; // [0, 1, 2, 3]
a.length = 6; // [0, 1, 2, 3, 0, 0]
```

```js
let a: [5].<uint8> = [0, 1, 2, 3, 4];
// a.length = 4; TypeError: a is fixed-length
```

<a id="fixed-length-copies"></a>The change-by-copy methods preserve fixed lengths when the operation cannot change the length. ```toSorted```, ```toReversed```, and ```with``` on a ```[N].<T>``` return a new ```[N].<T>```, while ```toSpliced``` always returns a variable-length ```[].<T>``` since its length may differ. On a ```[].<T>``` each returns ```[].<T>```. The length type generic carries over in both cases.

```js
const a: [4].<uint8> = [3, 1, 2, 0];
const b = a.toSorted(); // [4].<uint8> [0, 1, 2, 3]
const c = a.with(0, 9); // [4].<uint8> [9, 1, 2, 0]
const d = a.toSpliced(1, 2); // [].<uint8> [3, 0]

let v: [3].<float32> = [3, 1, 2];
v = v.toSorted();           // a [3].<float32> again, with no spread
// b.push(1);               // TypeError: a fixed-length array cannot change length
```

A fixed-length array is not a growable one, so the result does not bind to a ```[].<T>``` as it is. A growable copy is written with a spread, or with ```slice```, which always returns a ```[].<T>```:

```js
// const e: [].<uint8> = a.toSorted();   // TypeError: [4].<uint8> is not assignable to [].<uint8>
const e: [].<uint8> = [...a.toSorted()]; // [0, 1, 2, 3], growable
const f = a.slice().sort();              // [].<uint8> [0, 1, 2, 3]
```

On a window the three return an owned ```[].<T>```, whatever length the window's type states. The same window is a ```Span.<T, N>``` and a ```Span.<T>```, and its copy has one type whichever the program wrote.

```map``` builds a new array whose elements the callback chooses, and it carries no type until it is bound, as a literal's does not. So it binds at a fixed-length type as well as a growable one, and is refused only where the lengths are known to differ:

```js
const doubled: [3].<float32> = v.map((x) => x * 2);   // three elements in, three out
// const two: [2].<float32> = v.map((x) => x * 2);    // TypeError: the lengths differ
const list = v.map((x) => x * 2);                     // unbound, a growable array
```

### Windows

A ```Span.<T>``` is a fixed-length window over a run of elements it does not own. Its elements can be read and written; its length cannot change.

A window has a non-writable, non-configurable own `length`. A known store to it is an early type error, even when assigning the same length. This includes updates, compound assignments, destructuring and writes through local reference aliases. Window-producing calls, buffer views and column projections preserve the permission. Owned arrays keep their own length rules; writing a window element still uses the ordinary bounds and reference-liveness checks.

```js
let owned: [].<uint32> = [1, 2, 3];
function sum(xs: Span.<uint32>): uint32 { /* reads xs */ }
sum(owned);                       // an owned array coerces
sum(fixed);                       // a [4].<uint32> coerces too
```

The brackets of an array type say what is known about its EXTENT: ```[N].<T>``` states one and ```[].<T>``` says it varies. Whether a value owns its storage is a different question, and this is the type that answers it. That is why it is a name rather than a bracket form - a bracket carrying both would make ```[].<T>``` differ from ```[N].<T>``` on one axis and from a window on another, and ```let buf: [].<uint32> = []``` would stop meaning what it obviously means.

A window is what a function writes when it wants "any array of T, however long". A ```[N].<T>``` is NOT assignable to a ```[].<T>``` - the extents have to agree, because ```[].<T>``` promises growth and a fixed array cannot grow - so a parameter that accepts either is a ```Span.<T>```.

Coercion runs one way. An owned array becomes a window; a window never becomes an owned array, since neither the storage nor the right to grow it is the window's to give. Obtaining an owned array from a window is explicit - ```[...window]``` copies the elements into a new one.

```js
let w: Span.<uint32> = owned;
w[0] = 9;                         // writes through to `owned`
w.push(1);                        // not a member: a window cannot grow
w.capacity;                       // not a member: a window owns no allocation
[...w];                           // a new owned array, explicitly
```

A window has the array methods that do not change a length, and iterates. It has no ```push```, ```pop```, ```shift```, ```unshift```, ```splice```, ```capacity```, ```reserve```, or ```shrinkToFit```. Because it iterates, it is an ```Iterable``` of its element. A method that copies its elements - ```slice```, ```concat```, ```filter```, ```map```, ```toSorted``` and the rest - returns an owned array, never a window, and in ```concat``` a window joins as the run of elements it is.

An optional second argument fixes the length in the type. ```Span.<T>``` is a window of unknown length and ```Span.<T, N>``` one of exactly N, which is what lets ```window.<N>``` check once and leave the accesses inside unchecked.

Element access is bounds-checked in both directions. A read past the end raises, and so does a WRITE - unlike an owned ```[].<T>```, where a write past the end grows the array, and unlike a ```[N].<T>```, where it is an attempted growth and refused. A window's length is fixed, so a write past it has nowhere to go.

#### Read-only windows

```ReadonlySpan.<T>``` is a window nothing is stored through. It is what a function writes when it will only read.

```js
function count(xs: ReadonlySpan.<uint8 | string>) { return xs.length; }
const bytes: [].<uint8> = [1, 2, 3];
count(bytes);                     // fine: an array, at a wider element
count([1, 'a']);                  // a tuple too

function first(xs: ReadonlySpan.<uint8>): uint8 {
  // xs[0] = 1;                   // TypeError: read-only
  // xs.sort();                   // TypeError: sort stores in place; toSorted returns a copy
  const sorted = xs.toSorted();   // an owned [].<uint8>
  return xs[0];
}
function lend(xs: Span.<uint8>) { return first(xs); }   // a Span may be lent as read-only
```

An array of either extent, a tuple and a ```Span``` coerce to it, at their own element type or a wider one, and it coerces back to none of them. The wider element is sound because the coercion makes a window that carries ```T```: a search through it compares at ```T```, and a copy from it is stored at ```T```. On the array itself ```includes('s')``` would be refused by a ```[].<uint8>```.

It has every member of ```Span``` that neither stores to an element nor yields a value through which one can be stored. That leaves out ```sort```, ```reverse```, ```fill```, ```copyWithin```, ```set``` and ```buffer```; ```subarray``` and ```window``` stay and return a read-only window; the array a callback is handed is the read-only window.

A store to an element is a TypeError where it is written, and so is a store to a field or position inside an element that is stored inline, a value type class or a tuple, since those are the array's storage. An element that is a reference is different: the window holds the reference, and the object it refers to is as writable as it was.

An inline element stays read-only wherever it is reached without a copy, because it is still the array's storage: as the ```this``` of a method, through a ```ref```, and when a reference to it is held in a plain object. A method that only reads runs; one that stores throws at the store. A copy is the reader's own.

```js
value class Particle { x: float32; step(): void { this.x += 1; } speed(): float32 { return this.x; } }
function read(ps: ReadonlySpan.<Particle>) {
  ps[0].speed();           // fine: it only reads
  // ps[0].step();         // TypeError when it runs: this is the element, and it is read-only
  const held = { p: ps[0] };
  // held.p.x = 2;         // TypeError when it runs: held.p is still the element
  const own = ps[0];       // a copy
  own.step();              // fine: it is the reader's own,
  return own.speed();      // and is read afterwards
}
```

The language does not mark which methods store to ```this```, so a call on the element is accepted where it is written and refused when it stores. On a copy the checker reads the method instead: a call of one whose body does nothing but store to ```this```, as ```step``` does, with nothing reading the copy afterwards, has no effect at all, and is the TypeError a store to the copy is. Marking such methods, as Rust's ```&mut self``` and Swift's ```mutating``` do, would refuse the call on the element earlier too, and is not part of this.

A read-only window does not freeze the array beneath. An element changed through another reference is seen through it, and growth invalidates it, as for any window. Freezing is not modelled: ```Object.freeze(a)``` is ```a```, and a window is a distinct value.

| How a reader says it only reads | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| It cannot; it takes ```Span.<T>``` | Cannot take a narrower array, and nothing stops a write | JavaScript | None | A reader's signature says nothing | Rejected |
| ```readonly [].<T>```, a modifier with no value of its own | Familiar | TypeScript's ```readonly T[]```, sound there because its arrays carry no element type at run time | None | Unsound here: the array beneath refuses a search argument of the wider type, and a copy is typed wider than it is | Rejected |
| ```ReadonlySpan.<T>```, a second window | One name beside ```Span```, with its rules for length, liveness and copying | C#'s ```Span<T>``` and ```ReadOnlySpan<T>```; Swift's ```MutableSpan``` and ```Span```. C++'s ```std::span<const T>``` and Zig's ```[]const T``` put it on the element. Rust's ```&[T]``` is the same split and stronger: nobody writes while it is held | A window an implementation may elide | Sound: the window carries the type it was taken at. No syntax | **Chosen** |
| A permission on ```Span```: ```readonly Span.<T>``` | One name | C++, Zig | The same | The same type, with a position for ```readonly``` the language does not have | Rejected |

#### Windows and the arrays beneath them

A window names storage it does not own, so it is a reference in the sense of [references.md](references.md) and follows those rules. Growing the array beneath it invalidates it:

```js
let a: [].<uint32> = [1, 2, 3];
let w: Span.<uint32> = a;
a.push(4);                        // the allocation may relocate
w[0];                             // TypeError: the window outlived its allocation
```

An operation that does not relocate does not invalidate: a ```reserve``` for room the array already has, and a ```shrinkToFit``` on an array already at fit, leave every window over it valid. A window over a ```[N].<T>``` is never invalidated, a fixed extent having nothing that relocates.

Two things in this design were already windows before the type had a name. An array view over a buffer is one, and an ```SoA``` column projection is one - which is why their invalidation rule is this rule rather than a second copy of it.

### Array Views

For a scrolling list, use a [live page](reactivity.md#live-pages) such as `view(entries).window(() => start, 4)` from `std:reactivity`. This selects the current logical positions of a dense owned array. It keeps the original aliases, follows reallocations and exposes read-only sequence operations. `snapshot()` fixes membership and preserves the identity of reference rows. Use the memory views below for direct access to a storage region.

Like ```TypedArray``` views, this array syntax allows any array, even arrays of typed objects to be viewed as different objects. 

```js
let view = Span.<Type>(buffer [, byteOffset [, count [, byteElementLength]]]);
```

```js
const buffer = new ArrayBuffer(32);
let b = Span.<uint32>(buffer, 0, 8); // 8 ELEMENTS, as `new Uint32Array(buffer, 0, 8)` is
```

The third argument is the ```count```, as it is for ```TypedArray``` and ```DataView```: give one and the view is FIXED at that many elements, omit it and the view tracks its buffer. The fourth, ```byteElementLength```, is the stride and defaults to the size of the element type. So ```Span.<uint32>(...)``` reads 4 bytes per element. The ```byteElementLength``` can be less than or greater than the actual size of the type. For example (refer to the Class section):

```js
value class A {
  a:uint8;
  b:uint16;
  constructor(value) {
    this.b = value;
  }
}
const buffer = new ArrayBuffer(9);
const b = Span.<uint16>(buffer, 1, undefined, 3); // 1-byte offset, 3-byte stride per element
b.length; // 2
```

The ```buffer``` argument accepts any typed array as well as existing ```TypedArray```, ```ArrayBuffer```, and ```SharedArrayBuffer``` instances, so a ```[].<uint8>``` and a ```Uint8Array``` viewing the same buffer alias the same memory. Views read and write using platform byte order, matching ```TypedArray```. Individual class members can fix their byte order for parsing wire formats with the ```@endian``` decorator described in the [memory layout](memorylayout.md) extension.

Because views can overlap like this, an engine assumes by default that any two views into a buffer may alias, and it cannot use type to rule that out: a ```[].<float32>``` and a ```[].<uint32>``` over the same bytes alias legitimately, which is the point of reinterpreting a buffer. Two cases are the exception, derivable from construction rather than assumed. A fixed ```[N].<T>``` placed by ```new``` into a freshly allocated region does not alias any other view a program can name, and two ```window``` views over statically disjoint extents - ```a.window.<8>(0)``` and ```a.window.<8>(8)``` - do not alias each other, though windows at overlapping or runtime-computed offsets are assumed to alias as usual. There is deliberately no ```noalias``` annotation for the general case: without a way to verify it, such an annotation would be C's ```restrict```, an unchecked promise whose violation is undefined behavior - the one hazard this proposal removes everywhere else. Where two references genuinely do not alias and it matters for vectorization, the structure carries the guarantee, distinct ```SoA``` columns and disjoint windows, rather than a programmer's assertion.

Views over resizable buffers use current bounds, as ```TypedArray``` does. See [resizable-buffer view lifetime](resizable-view-lifetime.md) for recovery, nested borrows and the design alternatives. A ```[].<T>``` view is length-tracking: its ```length``` derives from the buffer's current byte length, growing and shrinking as the buffer is resized. A fixed ```[N].<T>``` view has a fixed byte extent recorded at construction; while the buffer is smaller than that extent the view is out of bounds and access throws a TypeError; regrowth restores access. Actual buffer detachment is permanent. Growth never invalidates a view. ```shared``` views over a growable ```SharedArrayBuffer``` track growth the same way, and shared buffers never shrink.

```js
const buffer = new ArrayBuffer(4, { maxByteLength: 16 });
const tracking = Span.<uint8>(buffer); // no count, so length-tracking: length 4
buffer.resize(8);
tracking.length; // 8
const fixed = Span.<uint8>(buffer, 0, 8); // a count, so fixed at 8
buffer.resize(4);
fixed.length; // 0 - the bytes it was fixed over are gone
// fixed[0]; // TypeError: the view's extent exceeds the resized buffer
buffer.resize(8);
fixed.length; // 8 again - it recovers when the bytes come back
```

The view constructor takes a byte offset, which is the right unit for parsing a wire format and the wrong one for indexing a table. ```window``` takes element indices instead:

A class listing that gives member signatures with no bodies, like the one below, describes the typed shape of an existing or intrinsic type rather than defining new behavior. This declare-style form is used throughout the proposal and the extensions for built-ins.

```js
class Array<T: type> {
  window(start: number, end: number = this.length): Span.<T> { /* … */ return []; }
  window<Length: number>(start: number): Span.<T, Length> { /* … */ return []; }
}
```

The overload with a value generic returns a window whose length is in its type, so a row of a table has a type that says how long it is - which is what lets its accesses skip the per-element check. A window aliases the array it came from, as any view does.

```js
const rows: [64].<uint32> = new [64].<uint32>();
const row = rows.window.<8>(entityIndex * 8); // a Span.<uint32> of 8, no byte arithmetic
row[0] = 1;
rows[entityIndex * 8]; // 1, the same storage

rows.window(0, 8); // a Span.<uint32>, length 8
```

### Relationship to TypedArray

```%TypedArray%``` and its constructors are DEPRECATED in favour of these types, and their semantics are untouched. A ```Uint8Array``` reports its ```length``` as a Number, wraps a store that does not fit, and behaves in every respect as it does today. Nothing here changes an object that already exists.

Those two are not in tension, and the distinction is what makes the deprecation safe: deprecated says a program SHOULD move, untouched says no program BREAKS by not moving.

Where the proposal is active, an implementation should report the deprecation once per agent on first use of a ```%TypedArray%``` constructor or its prototype - once, not per call site, because a diagnostic that fires inside a loop over binary data is noise. Nothing about the notice is observable to a program: no new property, no altered return value, no thrown completion.

The two are SEPARATE ARRAY SYSTEMS rather than one system with two spellings, and they do not mix directly. A ```Uint8Array``` is not a ```[].<uint8>``` and does not coerce to one - its elements are Numbers rather than values of a numeric value type. ```%TypedArray%``` is the system for byte-oriented work against existing APIs; these are the system for typed storage. A program picks one per data structure rather than converting between them.

Where they meet is a buffer, which both understand:

```js
const u = new Uint8Array([1, 2, 3]);
const w = Span.<uint8>(u.buffer);  // the same bytes, at the element type
w[0] = 9;
u[0];                              // 9
```

The alternative was to give ```%TypedArray%``` the growth and the element checks of an array type, so the two families were interchangeable. It was measured and declined, since existing programs rely on what it does today. Its counts need no such change: both families count in Numbers.

One gap is open and worth stating rather than discovering. ```Uint8ClampedArray``` CLAMPS a store where a ```[].<uint8>``` refuses it and typed arithmetic wraps - three answers to one operation, and the clamping one has no spelling here yet. The capability exists in the numeric library, where ```Math.addSaturating``` saturates, so an element type whose STORE saturates is the shape a solution would take. Until there is one, a program using ```Uint8ClampedArray``` for ```ImageData``` has no replacement.

### Bounds Checks

Indexed access into a typed array is bounds-checked, as it is today. The type system elides the check wherever it can prove the index is in range, so the patterns a hot loop is written in pay nothing:

- In `for (const ref p of a)` over owned typed storage, the engine knows its induction variable stays in bounds. A [reference loop](reference-loop-liveness.md) pins the length and a resize throws `TypeError` at that operation. A capacity change can still invalidate the current borrow, so a proof of bounds alone cannot eliminate the relocation check.
- Indexing a fixed-length ```[N].<T>``` with an index the compiler knows is below ```N``` - a value generic that a ```where``` clause constrains below ```N```, or the counter of a ```for``` over a range from the [ranges](ranges.md) extension whose members all fall below ```N``` - needs no runtime check, because ```N``` is a compile-time constant and the bound is proven statically.
- ```window.<N>(start)``` checks once that ```start + N``` fits and returns a ```Span.<T>``` of N whose own accesses are then the case above, so a fixed-size window hoists a single check to cover ```N``` of them.

A value generic alone is not enough, which is why the ```where``` clause is part of the case rather than an alternative to it. Inside a generic body the parameter's *value* is not yet bound, so ```a[I]``` in a function over ```[N].<T>``` says nothing about how ```I``` relates to ```N``` and may index 9 into a ```[4]```. The ```where``` clause supplies the relation and is checked at each specialization, so the body can assume it without being re-checked per application.

The C-style ```for (let i = 0; i < N; i++)``` carries no range, so its counter proves nothing and the check stays. That is deliberate rather than an oversight: recovering a bound from a loop's *shape* is the analysis this design avoids by putting the bound in a *type*, and supporting both would leave it unclear which one a program relies on. ```for (const i of 0..<N)``` is the spelling that carries the proof, which is the same trade Rust makes when ```for i in 0..n``` is the idiom and the indexed form is the slow one.

Which range it is matters only in that its members stay below ```N```. ```0..<N```, ```0..=N-1```, and any narrower span all prove the same thing, and ```0<..=N``` proves nothing, its largest member being ```N``` itself. The bounds are part of what the members are, so the four shapes of one span do not all qualify.

These are the guarantees Rust's slice and iterator code leans on: the checked operation is the default, and the idioms that let the compiler discharge the check are the ones performance-critical code already uses. Where the bound cannot be proven - a runtime index into a variable-length array - the check stays, and a program that wants it gone makes either the extent or the index statically known.

Without it the same window is spelled with the element size folded in by hand, ```Span.<uint32>(rows, entityIndex * 8 * uint32.byteLength)```, which is correct and repeats the element type three times.

With the [ranges](ranges.md) extension the index operator takes a range, so ```rows[start..<end]``` is the same view and is the form to prefer. ```window``` remains for a fixed length over a runtime start.

### Multidimensional and Jagged Array Support Via User-defined Index Operators

A numeric index operation is writable only when its selected contract supplies a setter or a read operator returning a reference location. A known getter-only value result makes assignment, updates, compound fallback and destructuring stores early errors. A declared compound operator without a store, a definitely skipped logical store and an ordinary string-key property access retain their existing behavior. Unknown selection remains checked at runtime; reference permission and liveness checks still apply.

Rather than defining index functions for various multidimensional and jagged array implementations the user is given the ability to define their own. More than one can be defined as long as they have unique signatures.

`m[(effect(), 2)]` supplies one index, and the final literal receives the selected index parameter's contextual type. Earlier operands keep their effects and checks. `m[a, b]` supplies two indices where an accessor applies. See [comma index contracts](comma-index-contracts.md) for the evaluation, provenance and reference boundaries.

Generic metadata key claiming and closed computed operator results have distinct declaration and application boundaries. See [metadata admission](metadata-admission.md) for the checking-phase decisions, dependency handling and retained availability questions. See [metadata publication](meta-publication.md) and [metadata snapshot admission](metadata-snapshots.md), [metadata producer admission](metadata-producer-admission.md) and [Symbol-keyed metadata](symbol-metadata.md) and [Symbol binding identity](symbol-binding-identity.md) for failed-declaration recovery, pending-input conflicts and default evaluation limits.

See [Metadata range endpoints and special carriers](metadata-range-admission.md) for endpoint and carrier admission, and [Metadata range normalization](metadata-range-normalization.md) for endpoint domains.

Endpoint-domain membership, reflection, and iteration fit are distinguished in [range-membership.md](range-membership.md).
Numeric iterator item types, exact progression, rounding and failure state are specified in [range-iteration.md](range-iteration.md).

Domain-preserving intersection, containment and emptiness are detailed in [range-selection.md](range-selection.md), with static method results in [range-selection-types.md](range-selection-types.md).
Explicit range iterator result contracts are detailed in [range-iterator-results.md](range-iterator-results.md).
Terminal range helper and callback contracts are detailed in [range-terminal-helpers.md](range-terminal-helpers.md). Lazy mapper inference and filter preservation are detailed in [range-lazy-helpers.md](range-lazy-helpers.md). Native parameter names and omission follow [named-intrinsic-routing.md](named-intrinsic-routing.md). Explicit mapper specialization and lazy output admission follow [intrinsic-generic-map.md](intrinsic-generic-map.md). Concrete callable receiving boundaries are detailed in [concrete-callable-specialization.md](concrete-callable-specialization.md); union, object-property, homogeneous-array and tuple boundaries are detailed in [union-callable-admission.md](union-callable-admission.md), [object-callable-admission.md](object-callable-admission.md), [array-callable-admission.md](array-callable-admission.md) and [tuple-callable-admission.md](tuple-callable-admission.md). Intrinsic mutation plans and failure order are detailed in [tuple-mutation-plans.md](tuple-mutation-plans.md). Required prefix/rest/suffix storage, resizing and static index domains are detailed in [tuple-suffix-storage.md](tuple-suffix-storage.md). Default range iterator and loop-entry contracts are detailed in [range-default-iterator.md](range-default-iterator.md). Flattening eligibility and item contributions are detailed in [range-flatmap.md](range-flatmap.md). Range reduction shares one accumulator contract across initial value, callback recurrence and result; see [range-reduce.md](range-reduce.md).

An example of a user-defined index to access a 4x4 grid with ```(x, y)``` coordinates. A fixed-length array of a value type is a value, so a class over one is a value and is declared ```value class```: a grid is copied where it is bound, compared by its elements, and laid out as its base is. Its elements are the whole of its value, so it declares methods and accessors and no instance field.

```js
value class GridArray<W: uint32, H: uint32> extends [W * H].<uint8> {
  get operator[](x: uint32, y: uint32) {
    return ref this[y * W + x];
  }
}
const grid = new GridArray.<4, 4>();
grid[2, 1] = 10;
```

```js
value class GridArray<W: uint32, H: uint32> extends [W * H].<uint8> {
  get operator[](i: uint32) {
    return ref this[i];
  }
  get operator[](x: uint32, y: uint32) {
    return ref this[y * W + x];
  }
}
const grid = new GridArray.<4, 4>();
grid[0] = 10;
grid[2, 1] = 10;
```

For a variable-length array it works as expected. A dynamic array is held by reference, so the class is not declared ```value``` and one grid is one object under every name. This example indexes into a 4x4x4 grid:

```js
class GridArray extends [].<uint8> {
  get operator[](x: uint32, y: uint32, z: uint32) {
    return ref this[z * 4**2 + y * 4 + x];
  }
}
const grid = new GridArray();
grid.push(...);
grid[1, 2, 3] = 10;
```

A class over an array type that declares no constructor has its base's, so a grid is made from existing elements, and it is a copy of them:

```js
const cells = new [64].<uint8>();
const grid = new GridArray(cells); // the 64 elements of cells, copied
```

A construction never aliases its argument. Custom indexing over existing storage, with no copy, is a class that holds a ```Span``` of it:

```js
class GridView {
  cells: Span.<uint8>;
  constructor(cells: Span.<uint8>) {
    this.cells = cells;
  }
  get operator[](x: uint32, y: uint32, z: uint32) {
    return ref this.cells[z * 16 + y * 4 + x];
  }
}
const view = new GridView(cells.window(0, 64));
view[1, 2, 3] = 10; // cells[57] is 10
```

### Conversions

A derived class can accept a message through `new E("message")` while rejecting `E(7)` and `7 := E`. For a scalar, the selected target class needs a converting constructor or an inbound operator, which a registered partial can supply. A checker diagnoses a proven missing route before evaluation. See [scalar conversion to a class with a native superclass](native-superclass-conversion.md) for the examples and design criteria.

Calling an immutable alias of a known Type Object preserves its explicit-conversion contract and exact-literal behavior. Resolve the alias initializer in its own lexical scope. Shadowing and explicit `any` erasure keep their existing meanings; a mutable or unknown value is not a proved conversion target. No initializer or type builder executes to discover that target, and initialization order is unchanged.

**A value of one value type never implicitly becomes a value of another.** ```uint8``` does not widen to ```uint16```, ```float32``` does not widen to ```float64```, and ```number``` is a value type like the rest, so it converts to none of them. Every conversion between distinct value types is written out. This is the rule Rust, Swift, and Go use, and it exists because there is no widening that is lossless for every pair: ```int64``` to ```float64``` loses precision above 2^53, and a language that admits the easy cases has to enumerate the hard ones anyway.

```js
let a: uint8 = 1;
// let b: uint16 = a; // TypeError: uint8 is not assignable to uint16
let b: uint16 = uint16(a); // Explicit, and free at runtime

let c: float32 = 1;
// let d: float64 = c; // TypeError: float32 is not assignable to float64
// let e: number = c; // TypeError: number is float64
```

**Which values a conversion accepts depends on the target.** A numeric type takes only numeric values, at a boundary and at a cast alike. Reading a number out of text is a parse, not a conversion, so a string is written with ```uint8.parse(s)``` or ```uint8.tryParse(s)```; ```uint8("5")``` and ```let a: uint8 = s``` are both TypeErrors. This is what keeps an annotation a check rather than a coercion: without it a ```float64``` annotation accepts an object or a missing field and yields NaN, since every value is in range at a float width and nothing can fail.

```js
function read() { return "5"; }
// let a: uint8 = read();     // TypeError: a string is not a conversion source
// let b: uint8 = uint8(read()); // TypeError: same reason, a cast is not a parse
let c: uint8 = uint8.parse(read()); // 5, and "abc" would be a SyntaxError
let d = uint8.tryParse(read());     // uint8 | null, handled by narrowing
let e: uint8 = Number(read());      // also fine: Number(s) is written, and is numeric
```

**`any` does not erase a numeric value's type.** A sized numeric value must already satisfy a numeric target or be explicitly converted, even after passing through `any`. For example, a `uint16` at a `uint8` boundary is a TypeError whether its value is 1 or 300. The checked numeric conversion applies to ordinary Number and BigInt values: 1 can become a `uint8`, while 300 raises a RangeError. Explicit numeric casts retain their specified wrapping, truncation and rounding behavior.

```js
function typed(): any { return (1 := uint16); }
// let a: uint8 = typed(); // TypeError: uint16 remains uint16 through any
let b: uint8 = typed() := uint8; // explicit conversion
function untyped(): any { return 300; }
// let c: uint8 = untyped(); // RangeError: Number conversion would wrap
```

**The ```string``` type takes what has a canonical text, when it converts.** A number, a bigint, and a boolean each have exactly one text that denotes them, and ToString of them is total and loses nothing. ```undefined```, ```null```, an object, and a symbol have only a diagnostic text: those are the language's best known silent failures, the ```"undefined"``` that reaches a user and the ```"[object Object]"``` where a field was meant. So a conversion to ```string``` admits the first group and refuses the second, and a program that wants one of the second writes ```String(v)```.

**A conversion happens only where the type was not known.** A value whose type is known statically is judged by assignability, and assignability converts nothing: a ```number``` is not a ```string```, so ```let a: string = 5``` is a TypeError before the program runs, exactly as ```let n: number = 5; let a: uint8 = n``` is. The canonical-text rule decides the case the checker cannot, a value that reaches a ```string``` boundary untyped, as an ```any``` does, and there it runs at the boundary. This is the same shape as the numeric rule above, which converts an untyped number and refuses an untyped string.

```js
// let a: string = 5;       // TypeError before the program runs: 5 is not a string
// let b: string = true;    // TypeError, likewise
let c: string = String(5);  // "5", written, and therefore said
let d: string = 5 := string; // "5", a cast is an instruction
let v: any = 5;
let e: string = v;          // "5": untyped, so converted by the rule above
let w: any = undefined;
// let f: string = w;       // TypeError at run time: only a diagnostic text
```

**The ```boolean``` type takes a boolean.** A value of any other type is refused at the boundary, and a program that means the truthiness writes ```Boolean(v)``` or ```!!v```. An earlier form of this design converted here, reasoning that ToBoolean is total, that every value has a defined truthiness, and that ```if (v)``` is the language's own idiom for asking. The flaw in that reasoning is that a boundary is a *store* and not a question: ```if (v)``` interrogates a value in place and moves on, while an annotation mints a durable answer that no longer carries what it was made from.

Totality is what disqualifies the conversion rather than what recommends it, and the rule is this design's own. The numeric rule refuses a string source because a read that cannot fail would let a missing field become a NaN that surfaces far from the annotation that admitted it. ToBoolean cannot fail at all either, so at a ```boolean``` boundary a missing field became ```false``` and the string ```'false'``` became ```true``` — absence and its opposite laundered into legitimate-looking answers, at the very position that was annotated to catch them. What is lost is not the value's bit but everything else about it: the difference between a string that said ```'false'``` and one that said ```'yes'```, and the difference between a field that was ```false``` and one that was never there.

A **cast still converts**, because a cast is an instruction rather than a boundary: ```v := boolean``` gives the truthiness, exactly as ```v := number``` wraps and truncates where an annotated binding would throw.

Four things remain implicit, and none of them is a conversion between two typed values.

**Literals have no type.** A numeric literal takes the type of its context, and one that doesn't fit is a compile-time TypeError rather than a silent truncation. This is what makes the rule above livable: the arguments and initializers that would want a conversion are usually literals, and a literal never needs one. Beside an operand whose type only its value shows, as in an untyped function, the literal takes that type when the expression runs, for every numeric type: ```a + 1``` for an ```a``` holding a ```decimal64``` adds a decimal one, ```a === 0.1``` for one holding a ```rational64``` one tenth is ```true```, and ```case 1``` selects a ```uint8``` 1. A float takes a literal it must round, and not one it would round to an infinity: ```x * 1e39``` beside a ```float32``` is refused as ```const y: float32 = 1e39``` is, and so is ```1e309``` at a ```float64```. Where the type is known only when the expression runs, a literal the type cannot hold is a RangeError, as ```a + 300``` is for an ```a``` holding a ```uint8``` and ```a + 1e400``` for one holding a ```decimal64```; only an equality finds it equal to nothing.

**Integer contexts read the digits before rounding.** `const id: uint64 = 9007199254740993.0` keeps the final 3. So does `90071992547409930e-1`. At `uint8`, `1e-900` fails because it is a nonzero fraction. An explicit `Number(...)` supplies the rounded value. See [Numeric literals in integer contexts](contextual-integer-literals.md) for conversions, counts, selected operands and the distinction between a literal and arithmetic.

**```Object.is``` reads a literal as ```===``` does.** For a ```uint8``` ```x```, ```Object.is(x, 5)``` is ```true```, as ```x === 5``` is, because the literal takes ```x```'s type; ```Object.is(x, n)``` for a ```number``` ```n``` stays ```false```, values of two numeric types being distinct, and an untyped array's ```includes``` or a ```Set```'s ```has``` finds a typed element only by a value of its type, as a ```[].<uint8>``` finds one by a literal.

**A ```const``` of a numeric constant behaves as if inlined.** ```const K = 3.14``` used where a ```float64``` is wanted is a ```float64```, and where a ```float32``` is wanted a ```float32``` — the same two values the literal ```3.14``` gives in those positions, from one binding. The initializer may compute: ```const TAU = 2 * PI``` qualifies, and so does a chain of such constants. Nothing about the binding changes — ```typeof K``` is ```'number'```, ```K === 3.14``` holds, and with no contextual type it is a ```number```, so untyped code runs unchanged.

An import of that constant follows the same rule. After `export const id = 9007199254740993`, a consumer's `const wide: uint64 = id` keeps the last digit, even though `String(id)` gives `"9007199254740992"`. A namespace access such as `data.id` works too. Each access still reads the binding and can throw before initialization. See [Numeric constants across modules](imported-numeric-constants.md).

A ```let``` does **not** take its context's type. A mutable binding's type must be fixed, or a reassignment would have nothing to check against — so ```let``` is the spelling for an ordinary ```number``` variable, and ```const n: number = 5``` is how a constant is pinned to one. The distinction is the one TypeScript already draws between ```const x = 5``` and ```let x = 5```, and the diagnostic says which fix applies:

```js
let K = 3.14;
let r: float64 = 2.0;
K * r;    // a "let" holds a "number" rather than taking this position's "float64";
          // declare it "const" if it is never reassigned, or annotate it
```

**The constants of ```Math``` take their context's type too.** ```Math.PI * radius ** 2``` works wherever ```radius``` is a float type, because ```Math.PI``` cannot be *written* as a literal that denotes π — which is the only reason these are named individually. ```Math.PI```, ```E```, ```LN2```, ```LN10```, ```LOG2E```, ```LOG10E```, ```SQRT2```, and ```SQRT1_2``` participate; the limits on ```Number``` deliberately do not, since ```Number.MAX_SAFE_INTEGER``` narrowed to a ```float32``` would not be the maximum safe integer of anything. The property is untouched — still a non-writable, non-configurable data property, not an accessor — because this is typing rather than a runtime change.

Narrowing a constant's ```float64``` value to a narrower float **is** the correctly rounded result, not a double rounding: an intermediate carrying at least ```2p + 2``` bits rounds equivalently to rounding once, and ```float64```'s 53 cover ```float32```'s 50 and ```float16```'s 24.

One takes part wherever a ```const``` of a numeric constant does: alone, under a sign, and inside a constant expression, so ```const TAU = 2 * Math.PI``` is such a constant and ```deg * (Math.PI / 180)``` is read as one. Where a binary float is wanted it is the literal of its value. An integer position refuses it as it refuses any fraction, and a decimal or a rational, whose values a ```number``` does not denote exactly, takes it by a conversion the program writes. With no type wanted it is the ```number``` it has always been.

```js
const TAU = 2 * Math.PI;
function turn(r: float32): float32 { return r * TAU; }
function rad(deg: float32): float32 { return deg * (Math.PI / 180); }
let k: float32 = Math.PI;             // the float32 nearest pi
let m: float32 = -Math.PI;
// let n: uint32 = Math.PI;           // TypeError: 3.141592653589793 is not assignable to uint32
// let d: decimal128 = Math.PI;       // TypeError: a number is not a decimal128; write Math.PI := decimal128
```

**A number that replaces a value takes the type of that value.** In ```stock.get(name) ?? 0``` for a ```Map.<string, uint32>``` the 0 is a ```uint32```, so the sum after it works on the day that the name is missing too. The same holds for ```||```, the arms of ```? :``` and ```match```, a default in a pattern such as ```{ width = 1 }: { width?: uint8 }```, and the results of a function without a result type. A number that the type can't hold stays a ```number```, as the -1 in ```i ?? -1```. See [Numbers beside the values that they replace](numbers-beside-values.md).

**The expression written in place is the same constant.** Arithmetic on literals and on such constants, ```4 ** 2``` or ```(K * 2)```, beside a typed operand is read as the constant it is, at that operand's type. So ```z * 4 ** 2``` for a ```uint32``` ```z``` is ```z * 16``` with a ```uint32``` 16, which is what ```const K = 4 ** 2; z * K``` is. It holds in each position where a literal takes the other operand's type: arithmetic, a comparison, an equality, a ```case``` label and ```Object.is```. The value is computed first and then takes the type, so a value the type cannot hold is a TypeError before the program runs, as the literal is, and ```300 - 100``` beside a ```uint8``` is 200. A call, a ```let``` or a ```number``` binding anywhere in the expression makes it a value of its own type, which takes none.

```js
function at(x: uint32, y: uint32, z: uint32): uint32 {
  return x + y * 4 + z * 4 ** 2;      // 4 ** 2 is the uint32 16
}
const K = 4 ** 2;
function same(z: uint32) { return z * K === z * 4 ** 2; } // true
function three(z: uint8) { return z === 2 + 1; }          // true for a z that is 3
function scaled(z: uint32) { return z * (7 / 2); }        // z * 3: beside an integer, / is the integer's
// function over(z: uint8) { return z + (200 + 100); }    // TypeError: 300 is not in the range of uint8
// function call(z: uint32) { return z * Math.pow(4, 2); } // TypeError: a number and a uint32 do not mix
```

**A constant means one thing beside one type.** Beside an integer, ```7 / 2``` is 3 in every operator that reads it: ```z * (7 / 2)```, ```z < 7 / 2```, ```z === 7 / 2```, a ```case 7 / 2:``` and ```Object.is(z, 7 / 2)``` are all over the integer 3, because the operand's type is the constant's context in each. A constant the type cannot hold is refused where the literal is: ```z < 200 + 100``` beside a ```uint8``` is a TypeError before the program runs, as ```z < 300``` is, and in an equality it is equal to nothing, so ```if (z === 200 + 100)``` is a test that can never succeed, as ```if (z === 300)``` and ```case 200 + 100:``` are. A ```const``` of a constant is read as if it were written in place. An operand that picks one of its operands hands the context to each of them, so ```z * (c ? 16 : 2)``` and ```z * (scale ?? 1)``` are over a ```uint32``` 16, 2 or 1.

With no annotation in sight there is no context to give. In ```function f(x) { return x * (7 / 2); }``` the constant is the ```number``` 3.5 it has always been. Passed a ```uint8```, that value is asked to take the type when the line runs, and 3.5 is not a ```uint8```: a RangeError, not a quiet 3. A constant written exactly is exact there too, so ```x === 2 ** 53 + 1``` compares a ```uint64``` with 9007199254740993.

**Masks and flags are constants.** The bitwise operators and the shifts over constants, ```1 << 4```, ```0xF0 | 0x0F``` and ```~0xFF```, are constant expressions, and a typed context computes them in its type. An integer has no bits until it has a type, so these are the type's own operators: ```~0``` is 255 at a ```uint8``` and -1 at an ```int8```, ```1 << 31``` is 2147483648 at a ```uint32``` and the sign bit at an ```int32```, and ```1 << 40``` at a ```uint64``` is 2**40, where 32-bit ```number``` arithmetic gives 256. One ```const MASK = ~0xFF``` is the right mask beside a ```uint32```, a ```uint64``` and an ```int32```. A shift distance the type refuses of a value it refuses of a constant, and the arithmetic around these operators stays exact, so ```~0 + 1``` at a ```uint8``` is a TypeError. With no type in sight they are the ```number``` operators they have always been.

```js
function flags(z: uint32) {
  return [z & (1 << 4), z & ~0xFF, z === 1 << 4];   // each constant is a uint32
}
const MASK = ~0xFF;                                  // on its own, the number -256
function low(a: uint32, b: uint64) { return [a & MASK, b & MASK]; } // the low byte cleared, at each width
const top: uint32 = 1 << 31;                         // 2147483648
const wide: uint64 = 1 << 40;                        // 1099511627776
const ones: uint8 = ~0;                              // 255
enum Access: uint32 { Read = 1 << 0, Write = 1 << 1, All = Read | Write, Owner = 1 << 31 }
function below(z: uint32) { return z < 7 / 2; }      // z < 3
// const over: uint8 = 1 << 8;                       // TypeError: a shift distance of 8 shifts every bit out of uint8
// function f(z: uint8) { return z < 200 + 100; }    // TypeError: 300 is not in the range of uint8
```

**A decimal divides as a decimal.** In a decimal or a ```float128``` position the literals of a constant expression take the type and the type's own operators compute it; nothing is computed as a ```number``` and converted. So ```let third: decimal128 = 1 / 3``` is 0.3333333333333333333333333333333333, the decimal division, and ```let q: float128 = 0.1 + 0.2``` is the sum of two ```float128``` values. Beside an operand it is the same expression: ```d * (7 / 2)``` and ```d === 7 / 2``` are over the decimal 3.5.

```js
const third: decimal128 = 1 / 3;                     // 0.3333333333333333333333333333333333
const cents: decimal64 = 1.10 / 1;                   // 1.10, the digits written kept
function price(d: decimal64) { return d * (7 / 2); } // d * 3.5
function same(d: decimal64) { return d === 7 / 2; }  // true for a d that is 3.5
```

```js
function f(a: uint8) {}
f(1); // The literal is a uint8
// f(256); // TypeError: literal out of range for uint8

let a: uint8 = 200;
a + 1; // uint8. The literal propagates
// a + 300; // TypeError: literal out of range for uint8
```

**Untyped bindings are dynamic.** A binding without an annotation is ```any```, so it converts at runtime with a check, exactly as it does today. Only two statically typed values are held to the rule above, which is where the mistakes are.

```js
let i = JSON.parse(text); // any
const count: uint32 = i;  // Checked when it runs: 3 becomes a uint32, and -1 is a RangeError
i < count;                // Nothing is refused early. When it runs, a Number and a uint32 still don't mix: a TypeError
```

**Metadata parameterizations of one primitive convert by their meta protocol.** ```Kilometer``` and ```Meter``` are both ```float32```, and the ```conversionFactor``` and ```quantize``` hooks in [primitive metadata](primitivemetadata.md) apply at assignment, argument, and return boundaries. That is a conversion within a type, not between two of them.

Explicit numeric parameterization construction retains its admitted runtime type without changing the source or payload. See [Numeric metadata construction identity](numeric-construction-identity.md) for membership, same-type conversion, failures and both explicit spellings.

**User-defined casts still apply**, because the class that declares them opted in. A constructor taking a ```float32``` makes ```let t: MyType = 1;``` legal, and an ```operator T()``` - a parameterless member that converts the receiver - makes the reverse legal. When a type can't grow such a constructor because its constructor is already spoken for, as ```Temporal.Instant```'s takes epoch nanoseconds, it declares a cast *from* the source instead: ```operator MyType(value: Source)```, a member of the target that takes the source and runs with no receiver. It is consulted at the same assignment, argument, and return boundaries a converting constructor is, with a constructor preferred when both could apply.

The standard library is overloaded for the value types, so nothing in it forces a conversion. ```Math.clz32``` of a ```uint32``` is a ```uint32```, ```Math.min``` of two ```float32``` is a ```float32```, and ```array.length``` is a ```number```, as every count is, that compares against an unannotated loop counter without a cast.

For a literal that fits multiple written numeric parameters, `number` keeps the ordinary Number behavior. The order among the ranked value types is `float64`, `float128/32/16`, `decimal128/64/32`, unsigned integers, signed integers, then rationals. Each integer family prefers wider widths. A [written `bigint` destination](numeric-generic-overloads.md#where-does-a-written-bigint-parameter-rank) is a fallback to any other fitting numeric destination at the same literal rank. For `uint8` and `bigint` overloads, `2` chooses `uint8`, `300` chooses `bigint`, and `2n` matches `bigint` exactly. The rule applies to literals. Established domains keep their ordinary matches.

A [conditional argument](numeric-generic-overloads.md#when-the-argument-chooses-a-value) must fit as a whole. With a `uint8` overload and a catch-all, `pick(c ? 2 : 3)` selects the byte overload and `pick(c ? 2 : 256)` selects the catch-all even when `c` is true. A union parameter can admit the two operands through different members. [BigInt constants](numeric-generic-overloads.md#which-bigints-can-adapt) use their exact integer for range checks and round once at a floating-point destination.

<!-- run -->
```js
function f(a: float32) {}
function f(a: uint32) {}
f(1); // float32 called, by the literal ranking
f(uint32(1)); // uint32 called, because the argument is typed
```

It's also possible to use operator overloading to define implicit casts. The following casts to a heterogeneous tuple:

```js
value class A {
    x: number;
    y: number;
    z: string;
    operator [number, number, string]() {
        return [this.x, this.y, this.z];
    }
}

const a = new A();
const [x, y, z] = a;
```

### Explicit Casting

A cast is a call on the type, and ```:=``` is the same conversion written after the value, which reads better trailing a large literal or object. A class is cast the same way, as C++'s ```T(x)``` converts through a constructor: ```Vertex({ x: 0, y: 0 })``` is ```{ x: 0, y: 0 } := Vertex``` and ```MyType(5)``` is ```5 := MyType```. Every spelling of the class casts as its name does, as every spelling of ```uint8``` does: an alias, ```type W = Vertex; W({ x: 0, y: 0 })```, an application of a generic class, ```Box.<uint8>({ v: 1 })```, and an optional call, ```Vertex?.({ x: 0, y: 0 })```; and ```new W()``` constructs a ```Vertex```. A call on a class with no argument or several is a TypeError, a class being constructed with ```new```. A class casts this way when it uses any of the proposal's syntax, a typed member, a declared operator, a type parameter, a class modifier or an implemented interface, or extends one that does; a class written in JavaScript keeps JavaScript's TypeError for any call. The constructor itself is unchanged, so ```[o].map(Vertex)``` throws as before; a callback is written ```[o].map((x) => Vertex(x))```. The same operator is also a typed-assignment expression usable in any expression position, covered in the typed assignment section.

```js
let a := uint8(65535); // 255, the lowest 8 bits. The typed assignment infers uint8
let b = 65535 := uint8; // 255, the same conversion
// let c: uint8 = 65535; // TypeError: literal out of range for uint8
```

The third line is the difference between a cast and a literal. A cast is an instruction to discard information, so it truncates; a literal that doesn't fit its type is a mistake, so it doesn't compile.

What is cast is typed on its own first. ```uint8(Math.round(x))``` rounds a ```float64``` and converts the result, and ```uint8(half(x))``` calls the ```half``` that ```x``` selects. The type cast to is read only where the value has no type without it, as for a function with a signature for each of [several results](#overloading-on-return-type). See [what a conversion converts](conversion-operands.md).

Many truncation rules have intuitive rules going from larger bits to smaller bits or signed types to unsigned types. Type casts like decimal to float or float to decimal would need to be clear.

### Arithmetic and Overflow

A unary numeric operator checks a known typed operand's domain after user-defined operator dispatch. `function f(x: bigint) { +x; }` is an early type error, as are `+`, `-`, and `~` on an annotated `symbol`. BigInt negation and bitwise NOT remain valid, and unary plus still preserves the proposal's numeric types, including `uint64`; an implementation's use of a BigInt payload does not make `uint64` the ECMAScript BigInt type.

This is an operand-contract rule. An annotation, declared member or typed return can carry the contract through constants, patterns and iteration bindings. A union is rejected only when all its alternatives are forbidden by that operator. Ordinary JavaScript `+1n`, `+Symbol()` and `+BigInt(1)`, and aliases derived solely from those untyped values, keep their catchable runtime exceptions. An unrelated annotation elsewhere in the body does not change that timing, and ordinary mutable `let` inference remains dynamic.

Arithmetic never promotes. Two operands of the same value type produce that type, and two operands of different value types are a TypeError, since neither converts to the other. A peer literal operand takes the other operand's numeric base, excluding metadata. Ordinary operator admission then decides the pair; explicit binding, argument, return and cast contexts retain their own requirements, as do integer exponents and shift counts.

For a numeric union, the checker rejects an operator only when every possible operand alternative is known to fail. It considers declared and derived operators first, then the built-in family's supported operations and numeric identity, including brands. For example, `(uint8 | int8) * (uint16 | int16)` has no valid pair, and `~x` for `x: float32 | float64` has no supported alternative. An overlapping pair, unknown alternative, or possible declared operator retains the runtime judgment. Literals are considered in each applicable numeric context without committing a failed attempt. This differs from calls, which must satisfy every reachable known function alternative.

`undefined` and `null` are the exception, since an operator turns them into NaN, 0 or a wrong branch without a message. In typed code an operand that may be one of them beside another value is an early error until the program has tested it: `prices.get(key) * count`, `user.age < 18` for an optional `age`, `i++` and `users[i]` for an `i: number | undefined`. Write `(prices.get(key) ?? 0) * count`, or test it first. `+` with a String and declared operators take the value as before. See [Values that may be missing](missing-values.md).

Built-in `++` and `--` also reject an established conversion or write-back failure. All four prefix/postfix forms reject a `boolean`, `null`, `undefined`, or `symbol` location when its contract leaves no successful path. A numeric singleton such as `1` requires checking the updated value: it cannot hold `2`. The destination is the actual write contract, which may be wider than a narrowed read or getter result. A `1 | 2` parameter remains usable because incrementing `1` can succeed; incrementing `2` keeps its runtime error. Number, BigInt, numeric wrapping and the current numeric-to-String update conversion remain valid. Declared updates keep their own result/store checks; readonly and reference-liveness rules still apply.

A built-in update uses both the location's read type and its actual write contract. A known numeric result cannot be stored through a callable or structural-object setter, or into a nominal destination without an applicable conversion. Reject only when every established conversion/store path fails. Numeric-to-string update conversion remains valid, declared operators retain precedence, and reference liveness is unchanged.

An untagged template or built-in string concatenation rejects a participating operand known to be only Symbol: `function f(s: symbol) { return `${s}`; }`, `"" + s`, and `s + ""` are early errors. Participation is the operand-contract rule above. Explicit `String(s)`, a tag receiving the raw Symbol, and applicable declared operators remain valid. A `symbol | string` operand, `any`, or an ordinary JavaScript `${Symbol()}` retains runtime conversion and exception timing. A nested untagged template still converts its own substitutions even when its result is passed to a tag.

An established built-in concatenation has a `string` result even when its String operand is represented by a literal type, flow refinement, brand, String-only union or established generic bound. Destination checks use that result before evaluation; an annotation does not turn concatenation into numeric addition or parsing. Selected declared operators keep their result contracts, and unresolved left-hand dispatch stays conservative. See [concatenation result typing](concatenation-checking.md) for the rules, direction matrices and verification boundaries.

Binary arithmetic, bitwise operations and ordering likewise reject a participating primitive-conversion failure on a known built-in path. `function f(s: symbol, n: number) { s * n; }` is an early error, as is multiplying an annotated `bigint` by an annotated `boolean`: Boolean converts to Number, which cannot multiply with BigInt. Apply declared and derived operators and literal adoption first. Ordering and equality retain their own rules; this does not ban mixed BigInt/Number ordering, Symbol equality, or otherwise successful coercions. Reject unions only when every possible selected path is invalid; open dispatch and unknown operands remain dynamic.

The built-in unsigned right shift `>>>` is unavailable for ECMAScript `bigint`, even when both operands are BigInt. A participating `bigint` pair in `x >>> count` or `x >>>= count` is an early error after dispatch and literal adoption. BigInt `<<` and `>>`, Number `>>>`, and sized integer shifts such as `uint64 >>>` retain their meanings; a host BigInt payload does not make a sized integer the ECMAScript BigInt type. Compose this domain exclusion with conversion failures across unions, rejecting only when every selected path is invalid. Unknown operands and ordinary untyped BigInt expressions retain runtime checking.

An implicit `ToPrimitive` step can also fail from an effective declared `Symbol.toPrimitive` contract. A known present non-callable hook, an impossible hint-argument crossing, or a callable hook whose applicable returns can only be Objects establishes an early error. Use the actual `string`, `number` or `default` hint and the actual Symbol identity. Computed keys, reached member-key conversions, untagged substitutions and selected built-in coercion paths share this rule. Nullish hooks keep ordinary fallback; open members, unknown results and viable alternatives prevent a negative proof. A Symbol result is a valid property key. Tagged raw substitutions, Boolean conversion, strict equality, skipped optional access and applicable declared operators do not acquire a conversion they otherwise skip. The checker never executes conversion methods or getters, and ordinary JavaScript and `any` retain runtime timing.

When the effective exotic hook is proved nullish, the checker can follow ordinary fallback: `toString` then `valueOf` for a string hint, and the reverse for a number or ordinary default hint. Known non-callables are skipped, Object-only results continue, and a possible primitive result prevents an exhaustion proof. If neither candidate can produce a primitive, conversion is an early error. Missing declarations on open objects do not prove that the exotic hook or fallback members are absent. This analysis reads effective contracts without running getters or methods.

A successful primitive conversion also retains its result contract for the particular consuming operation. A hook returning only Symbol cannot feed implicit text or numeric conversion, and a hook returning only BigInt cannot feed unary plus. Those are early errors on a participating, selected built-in path. Symbol results remain valid property keys, BigInt results can be negated or interpolated, and an applicable declared operator can bypass conversion. The result summary is local to the conversion; the original expression and binding keep their Object type. Actual hints and viable overload/union/fallback alternatives determine whether a negative proof is possible.

Known primitive conversions feed the selected operator's numeric-family rule. On a built-in numeric path, Boolean, `null`, `undefined` and String become Number; that does not make them operands of a matching sized numeric family, so `n * s` for `n: uint8` and `s: string` is refused as `n * m` is for `m: number`, and so are `n << s` and `n < s`. Reject a participating operation when every converted path fails, including a comparison whose own family rule fails. Preserve ordinary Number coercions, String concatenation with `+`, contextual literal adoption, declared operators and unresolved or `any` alternatives. At runtime the same values reach the operator as the Number ToNumeric makes of them, an object as the primitive it converts to, so `uint8(3) < "4"` throws as `uint8(3) < 4` does for a Number value, while a Number holding an integer is still a shift distance or an exponent: `uint8(3) << true` is `uint8(3) << 1`, and one holding none, a `v` holding 2.5 or NaN in `uint8(3) << v`, is a `RangeError`, as a negative distance is; written as a literal, `uint8(3) << 2.5` doesn't compile.


```js
let a: uint8 = 200;
let b: uint8 = 100;
let c: uint16 = 1;
a + b; // uint8
// a + c; // TypeError: uint8 and uint16 have no common type
uint16(a) + c; // uint16

let x: float32 = 1;
x * x; // float32, computed in float32. No rounding through float64
```

This matters most for the float types. C promotes ```float``` to ```double``` in many contexts, so the same source produces different results depending on where a value is used. Here ```float32``` arithmetic is ```float32``` arithmetic, which is what makes a computation reproducible across engines.

Integer overflow wraps, discarding the bits that don't fit, which is what an explicit cast does and what a ```TypedArray``` store has always done. Signed types wrap in two's complement, and unary minus on an unsigned value wraps the same way - ```-x``` on a ```uint``` is ```2**width - x``` modulo ```2**width```, not an error - so a signed operation applied to an unsigned value is defined, though casting to the signed type first is usually clearer.

```js
const a: uint8 = 255;
a + 1; // 0
const b: int8 = 127;
b + 1; // -128

const array: [].<uint8> = [0];
// array[0] = 300;     // does not compile: a literal follows the literal rule everywhere
array[0] = uint8(300); // 44: the explicit cast wraps, as every cast does
```

The literal store is rejected rather than wrapped because the ```Uint8Array``` compatibility argument does not extend to new syntax, and a literal that does not fit its destination is a mistake here as in every other typed position; the wrap is an explicit cast away, which is where wrapping already lives. Silent wrapping is the wrong answer when the value is a count rather than a bit pattern, so the checked and saturating forms are named:

```js
Math.addChecked(a, 1); // RangeError: 256 is out of range for uint8
Math.addSaturating(a, 1); // 255
```

```addChecked```, ```subChecked```, ```mulChecked```, ```divChecked```, and their saturating counterparts are overloaded for every integer type. Floats saturate to an infinity as they do today, and decimals raise a RangeError, since their range is a property of the type rather than of the format.

Each form performs the operation its operator performs and differs only in what happens when the type cannot represent the answer, so the division forms truncate toward zero exactly as ```/``` does: ```Math.divChecked(a, 2)``` on an ```int32``` holding 7 is 3, not an error about 3.5. Division is also the only one of the four that can overflow for a reason other than magnitude, in exactly one case, the most negative value of a signed type divided by -1. A zero divisor raises in both forms, including the saturating one: saturating chooses among the results a type can hold, and a division by zero has no result to be nearest to.

The Math functions sit on the checked side of the same split: they are overloaded over the numeric types with declared, checked returns, so ```Math.pow(a, b)``` on two ```uint8``` values throws the RangeError that ```a ** b``` wraps past, and ```Math.sqrt``` of an integer type is the integer root, truncated toward zero like integer division. The listing, including the numeric predicates, is summarized in the [standard library](standardlibrary.md) document.

Division carries edge cases the other operators don't, since it can fail rather than merely wrap. They are covered in the integer division and remainder section below.

### parseFloat and parseInt For Each New Type

For integers (including ```bigint```) the parse function would have the signature ```parse(string, radix = 10)```.

```js
let a: uint8 = uint8.parse('1', 10);
let b: uint8 = uint8.parse('1'); // Same as the above with a default 10 for radix
// let c: uint8 = '1'; // TypeError: string is not a conversion source; call uint8.parse
```

For floats, decimals, rational, and complex the signature is just ```parse(string)```.

```js
let a: float32 = float32.parse('1.2');
```

The accepted input is the grammar of a typed literal of that type, with optional leading and trailing whitespace and an optional sign. That means numeric separators are accepted, and the radix-taking form accepts the matching prefix:

```js
uint32.parse('4_294_967_295'); // 4294967295
uint8.parse('0b1111_1111', 2); // 255
uint16.parse('0xFFFF', 16); // 65535
float32.parse('1.2e3'); // 1200
```

Unlike ```parseInt``` and ```parseFloat```, no trailing garbage is consumed: the entire string must be a literal of the type. Parsing throws on any erroneous input, including a value outside the type's range, rather than returning ```NaN```. An integer type can't represent ```NaN``` at all, so throwing is forced there, and doing the same for the float types keeps a failed parse from becoming a hidden ```NaN``` that surfaces far from its cause.

```js
// uint8.parse('256'); // RangeError: 256 is out of range for uint8
// uint8.parse('12abc'); // SyntaxError: not a uint8 literal
// float32.parse(''); // SyntaxError
```

For code that expects failure, each type also has a non-throwing form returning a nullable union, which narrows the way any nullable does:

```js
const a: uint8 | null = uint8.tryParse(input);
if (a != null) {
  // a: uint8
}
```

### Function signatures with constraints

A typed function without an explicit return type has one inferred from what its body returns, and that inferred type is the function's return type for every purpose a written one serves. ```void``` may still be written, and is what a body infers when nothing it returns carries a value.

```js
function f() {} // untyped function, return type any
function f2(a: int32) { return 10; }  // typed by its parameter, so the return is inferred: number
function g(a: int32) {} // nothing returned carries a value: void
function h(a: int32): void {} // identical behavior to g with the return type written explicitly
```

An earlier form of this design defaulted the return type to ```void``` instead, which made the second line above an error at the declaration. Two things are wrong with that. It breaks the gradual path in the one direction the design is built around — adding a type to one parameter of a working function would reject the ```return``` statements it already had — and it splits the language against itself, since an arrow already infers its result and a refactor from arrow to declaration would have to add an annotation to keep compiling.

Extracting a subexpression into a local does not lose the type. A ```const```, or a ```let``` that is never assigned, is a name for its initializer's value, and a return that reads one carries what the initializer had:

```js
function first(): uint32 { return 5; }
function wrap()  { return first(); }        // uint32
function wrap2() { const v = first(); return v; }   // uint32, the same
function wrap3() { let v = first(); v = 7; return v; }  // nothing: `v` may change
```

This gives the local no type of its own: ```v``` is still ```any``` where anything else asks, so an annotation over it is checked at the boundary as before, and ```Reflect.typeOf``` still reads the value.

Inference is bounded by what the program annotated. A function participates when its signature declares a type, or when what it returns derives from one; a function with neither returns ```any``` as it always has, so a source text with no annotations computes nothing and means exactly what it meant before. What an annotation buys is reach: the type travels as far through returns as the returns carry it.

Declaration provenance is separate from the number of possible values. Returning `s` from `let s: string = "s"` remains anchored even when flow knows the singleton value, and an explicit `null`, `undefined` or literal-type annotation can also anchor a return. Parentheses preserve this provenance. An unchanged unannotated local carries its initializer's contribution and provenance: naming or widening a literal alone creates no anchor. An untyped local or parameter still shadows an outer annotation.

A returned function literal preserves the declaration provenance of its callable contract. Written or contextual non-`any` signature positions and a participating inferred result can anchor its producer; a plain literal's privately known result cannot. Captured generic defaults therefore remain visible through an unannotated wrapper that returns an annotated closure. Generator yield and completion contributions remain independent when either is unknown. See [callable literal contributions](inference-provenance.md#callable-literal-contributions) for examples, compatibility controls and the design decision.

Admission to a callable contract compares effective generic bounds under each signature's own captured inputs. A bound whose computation becomes closed after enclosing arguments are supplied must be completed when the comparison requires it; an absent description is not an unconstrained parameter. Completion belongs to that signature context and does not replace the declaration's symbolic bound or evaluate unused parameter defaults. See [captured bounds at callable admission](inference-provenance.md#captured-bounds-at-callable-admission).

A closure's published result uses a captured binding's declared or inferred contract, independently of the current value where the closure declaration is visited. For `let s: string | number = "s"; function g() { return s; }`, the capture contributes `string | number`; a later valid Number store remains valid. This changes neither capture semantics nor reference liveness. Return and yield contributions use their source-position scopes, including whole-block shadows, function-scoped `var`, shared switch scopes, loop heads and separate handlers. A nested same-named local cannot replace an outer alias's type or declaration provenance. Local function signatures are available throughout their owning scope, and result dependencies use that declaration environment. Provisional results do not publish untyped callees, and a transparent local initializer does not become a captured binding contract. Ordinary nested functions keep their own receiver binding; arrows retain the lexical receiver. See specification `sec-contribution-environments` and [the inference design decisions](inference-provenance.md).

Class method inference uses the declaring class's receiver after its effective member contracts are available. Instance and static receivers have separate member views, and forward method dependencies do not change the result. Class and method type parameters retain their scopes and substitute into published results. An ordinary nested function has its own receiver; an arrow retains lexical `this`. The receiver judgment neither binds an extracted method nor narrows a mutable field to its initializer's value. See specification `sec-method-contribution-receivers` and [the inference design decisions](inference-provenance.md).

Callable conformance compares a written result type when present and the completed published result otherwise, on both sides of the comparison. This applies to interface methods, callbacks, returned functions and generic callable crossings. Generic parameter matching retains established bindings; a wider expected result is checked covariantly and does not overwrite them. A completed unknown inferred result remains distinct from an explicit `any` annotation. These result contracts do not become overload identity or ranking inputs, or an unwritten storage promise on a replaceable function declaration binding. Explicit storage annotations and inferred `:=` value contracts remain enforced. See specification `sec-effectivesignaturereturn` and `sec-issignaturesubtype`.

A returned local function carries its completed published result even when its enclosing function never calls it. For example, a method that returns `f` where `function f(x: string) { return x; }` cannot implement an interface requiring `(x: string) => number`. Stable aliases and declaration reordering preserve the contract. Completion uses the returned function's own lexical environment, executes no code, and does not publish a private provisional result or infer an unanchored literal-only function merely because it escapes. Existing binding-stability, invariant-carrier and reference-liveness rules still apply. See [results through captured callable aliases](captured-callable-results.md) and specification `sec-callable-value-publication`.

Typed object methods and shorthand properties preserve these contracts through immutable bindings and returned objects. `const box = { m(x: string) { return x; } }` cannot satisfy `{ readonly m: (x: string) => number }`; writing `{ f }` instead of `{ f: f }` cannot hide a local function's published result. A later data property replaces the earlier descriptor at the same key. Writable member invariance, ordinary async/generator carriers, and unanchored dynamic behavior remain unchanged. See specification `sec-object-callable-contributions`.

Publication precedes the checks that consume it, independently of declaration order. Thus `{ const q: number = g(); function g() { return s; } let s: string = "s"; }` is rejected before execution. Resolving `g` uses its own lexical environment, including the contracts of captured typed constants; a requesting caller cannot substitute its own same-spelled parameter. Preparation obtains contracts without running initializers or initializing value bindings. With a compatible `q: string`, the same forward call still encounters the ordinary temporal dead zone at runtime. A provisional result from a literal-only callee creates no annotation-derived anchor and is not published merely because another inference requested it.

These dependencies include local constants and `:=` bindings captured by local functions. In `function f(x: string) { return g(); function g() { return s; } const s = x; }`, `s` derives its contract from the parameter of `f`. The function requesting that contract supplies neither its own parameters nor its receiver to the initializer. A contract that depends on narrowing at its initializer retains that flow dependency; using a wider operand annotation is not an equivalent answer. Local initializer contributions and captured binding contracts remain distinct. See specification `sec-initializer-inference-obligations` and [the captured-initializer decisions](inference-provenance.md#captured-initializer-dependencies).

A flow-dependent inferred binding is a dependency too. For `{ let u: string | number = "s"; const q: number = g(); function g() { return s; } const s = u; }`, the established flow at `s` gives it the `string` contract, so `q` is rejected before execution. Complete the required initializer and flow computations, then reconsider the consumer in its original context. A later assignment to `u` does not replace `s`'s contract. An unfinished inference input differs from a completed unknown type: neither substituting the wider declared union nor permanently treating unfinished work as `any` is correct. If an earlier test or store itself depends on an unfinished inferred result, its flow transfer must be recomputed before dependent contracts become final. See specification `sec-initializer-inference-obligations` and the alternatives in [inference provenance](inference-provenance.md). This also applies through chains such as `const s = h()` where `h` captures a later inferred binding: complete each producer under its own initializer context, then reconsider its consumers. For `let s := h()`, test the non-`any` requirement after that computation completes; a first-visit unknown is not yet its result, while a completed unknown still requires an annotation or ordinary `=`. Parameter defaults, binding-pattern defaults and class field initializers consume the same dependencies when their compatibility rules apply. Complete those checks in their original parameter, pattern or instance/static receiver context. Visiting a function body cannot make its declarations visible to a parameter default. Replacement of a callee is likewise a question about that binding, not every occurrence of its spelling: a write to an unrelated local does not suppress a known return contract. Captured writes and destructuring, iteration or `var` initialization that reach the same binding still count. Parameter/body environments and class static-block scopes follow JavaScript declaration instantiation. Checking a default does not execute it, change when it is selected, or relax its existing evaluability requirements.

A guard can narrow the initializer of a captured constant without narrowing future reads of its mutable source. The constant uses the flow at its declaration, including normal and abrupt predecessors and prior effects; a nested function reads the completed binding contract. Later writes to the source do not change that contract. Reference captures retain their location and liveness rules. The [source-flow comparison](inference-provenance.md#flow-at-a-captured-initializer) explains the chosen direction and the proof of concept’s remaining flow limitations. Successful participating initializations and stores contribute facts too: use the domain actually stored after the required conversions, retaining declared mutable-object and callable views. A private provisional callee answer or transparent untyped alias cannot become a captured storage contract through an assignment. See [stored domains in contribution flow](inference-provenance.md#stored-domains-in-contribution-flow) and specification `sec-initializer-inference-obligations`. Reference captures have a distinct dependency: `let ref s = x` uses the declared or completed inferred contract of the named location, even when the declaration follows the contribution requesting it. A guard or store that narrows the value of `x` does not replace that location contract. Preparing the type neither initializes `s` nor establishes a storage origin or lifetime. See [reference contract preparation](inference-provenance.md#reference-contract-preparation). An unresolved return or yield must not stop discovery of a later declaration needed to resolve it. A delayed contribution query retains its own source-position flow and contextual environments; later stores and suspension cannot supply substitute facts. Completing a binding contract requires reconsideration of consumers that used its unfinished answer. See [contribution discovery and query completion](inference-provenance.md#contribution-discovery-and-query-completion).


The dependency rule applies across ordinary functions, async functions, generators and async generators. A finite chain of async returns or delegated yields must not be rejected merely because its declarations exceed a checker's pass count. The call result retains its protocol: async fulfillment becomes `Promise.<T, any>`, and a generator keeps yielded and completion types separate. A default iterator shape or a private provisional result does not create an annotation-derived anchor. Unknown yield or completion information stays `any`; it is not a proof of `void`.

```js
function first(): uint32 { return 5; }
function wrap() { return first(); }   // anchored through first: uint32
const n: number = wrap();             // TypeError, before the program runs

function legacy() { return 'foo'; }   // no annotation anywhere: stays any
const s: number = legacy();           // no early error; the boundary still checks at run time

function either(b) { return b ? first() : legacy(); } // uint32 | string
```

The inferred type is enforced where the function returns, which is what keeps it from being a promise the body can quietly break: if ```first``` is later reassigned to something returning a string, ```wrap``` throws at its own ```return``` rather than handing the string to its caller. A function that means to promise nothing writes ```: any``` and is back to legacy behavior.

Evidence for a result is what the program writes: an annotation, a conversion, the construction of one of its classes, and the result of anything that this proposal types, passed on by reads, calls and operators. What a built-in function returns is not. ```function now() { return Date.now(); }``` stays as open as ```Date.now``` itself, so a test can install its own. A ```const``` follows the same list, and ```const t = Date.now()``` reads as a ```number``` without a check. See [the comparison](plain-code.md#which-values-give-a-function-a-result-type).

```void``` and ```undefined``` are both writable as return types and they say different things. ```void``` says the result must not be depended on, so no binding may hold it; ```undefined``` says the result is the value ```undefined```, which a binding may hold. Inference produces ```void``` for a body whose returns all carry no value, because that is the annotation such a function would have been given, and produces ```undefined``` only as a member of a union — a body that returns a ```uint32``` on one path and falls off the end on another infers ```uint32 | undefined```, which is a type an annotation can write.

An actual binding declared with a concrete `void` type is an early type error, including a local, parameter, destructured name or catch binding. An alias to `void` and an `any` initializer do not make such a binding valid. A generic application that resolves an actual binding to `void` is likewise refused; an unresolved parameter remains opaque. A function-type signature alone declares no runtime binding, and `void` in returns or protocol arguments such as `Generator.<Y, void, void>` remains valid. Write `undefined` for a binding intended to hold that value.

```js
function q(a: int32): void { }        // the result must not be depended on
// const x: undefined = q(1);         // TypeError: void is not assignable to undefined
function r(a: int32): undefined { }   // the result is undefined, and may be held
const y: undefined = r(1);
function t(b, a: int32) { if (b) { return a; } }  // inferred: int32 | undefined
// function u(b, a: int32): int32 { if (b) { return a; } }  // Syntax Error: can complete
//                                                          // without a return, and int32
//                                                          // does not admit undefined
```
A function that takes no parameters is made a typed function by writing the return type:

The last two lines are the same function written twice, and only one of them is legal. Where the return type is INFERRED, a body that can fall off its end contributes `undefined` to the inference and `t` is typed `int32 | undefined`. Where it is WRITTEN, the annotation is a promise to the caller, and a body that can complete without a `return` would break it silently &mdash; so it is a Syntax Error unless the declared type admits `undefined`. Where a call of a function that is written to return `never` ends the body, the check of that promise stays in the program: should the call return after all, the end of the body throws. `void` satisfies the rule, being the annotation for a function that returns no value; `int32 | undefined` and `any` satisfy it by admitting `undefined` outright.

Whether a body "can complete normally" is decided syntactically: `if`/`else` where both arms return, a `throw`, a `while (true)` with no reachable `break`, a `try` whose paths all return, and a `switch` with a `default` that no clause escapes are all total. Anything the rule cannot decide is treated as able to complete, since rejecting a total function is the worse mistake.
```js
function f(): void {}
```

An example of applying more parameter constraints:
```js
function f(a: int32, b: string, c: [].<bigint>, callback: (boolean, string) => string = (b, s = 'none') => b ? s : ''): int32 {}
```

#### Optional Parameters

A function used through another signature must accept its admitted omissions as well as its supplied values. An optional target without a default cannot promise a required source value. Defaults at either side and source types admitting `undefined` retain their effective binding semantics; rest distribution, reference markers and `any` retain their existing rules.

A contextual function signature preserves optional/default flags as well as parameter types. In `(x?: uint8) => void`, an unannotated implementation parameter has body type `uint8 | undefined` unless an effective default supplies the omitted value. Written annotations take precedence. All parameter binding identities and contracts are visible while checking defaults, including later and destructured parameters. This does not initialize them: an earlier default may create a closure over a later parameter, while invoking that closure too early still hits the temporal dead zone. Body declarations are outside the default-parameter environment.

While function overloading can be used to handle many cases of optional arguments it's possible to define one function that handles both:

```js
function f(a: uint32, b?: uint32) {}
f(1);
f(1, 2);
```

A parameter that is optional or has a default reads `undefined` as an argument that was left out. So an argument that may be `undefined` fits it, and a function can pass its own optional parameter on:

```js
function draw(size?: uint8, color: string = 'black') {}
function redraw(colors: Map.<string, string>, size?: uint8) {
  draw(size, colors.get('pen'));   // no size, or no pen, leaves it to draw
}
```

A function *type* may give a parameter a default, and a required parameter may follow a defaulted one only when it has a name, since a named argument is then the way to reach it. An unnamed one is reached only by position, which fills the defaulted position too, so its default could never be taken:

```js
type F = (a: uint8 = 1, b: uint8) => uint8; // b is filled by name: f(b: 2)
type G = (uint8 = 1, uint8) => uint8;       // TypeError: the default can never be taken
```

Every use of such a type shares the default, so its value has to be known while compiling and has to copy. A function or a method with a body has ordinary defaults, which run at each call: ```where(filter = {})``` makes a new object each time. See [defaults of methods](method-defaults.md).

A contextually typed function expression, arrow or object method checks each ordinary parameter default against its effective parameter type: its written annotation, otherwise the adopted contextual type. That type also governs the body binding and destructuring. A default does not override the contextual type. Defaults retain per-call evaluation and effects; a statically incompatible default is rejected even if a particular call supplies the argument.

### Typed Arrow Functions

A [generic arrow](generics.md) declares its type parameters before the parameter list. Inside that list, destructuring takes the same annotations as a function declaration. Parentheses in the return position can group a union. When the result is itself a function type the enclosing arrow still needs its own `=>`.

<!-- run -->
```js
const first = ([n: uint8]): (uint8 | null) => n;
const read = ({ (a: uint8) }) => a;
const id = <T: type>(x: T): T => x;
if (id.<uint8>(read({ a: uint8(4) })) !== first([uint8(4)])) throw Error();
```

A checked direct call can use a result established by an ordinary immutable closure. `const make = () => new Dog()` and `const make = function () { return new Dog(); }` can both reveal `Dog`. This leaves the function's identity, argument count and unannotated parameters alone. A plain numeric literal by itself establishes no result contract. A mutable or explicitly erased binding gives no such guarantee.

<!-- run: static -->
```js
class Dog { age: uint8 = 1; }
const make = () => new Dog();
const label: string = make();
```

If a later Script can replace the class, a call made now may still diagnose an incompatible destination when the construction is known to preserve its instance. That observation cannot establish the result for future invocations or remove the receiving check.

Optional calls apply the same receiver-presence rule as ordinary calls on the path that actually calls. After `const f = c.m`, `f?.()` has no receiver, while `c.m?.()` and `(c.m)?.()` preserve it. A nullish skipped call performs no receiver check. A receiver-free function signature remains callable; every class method retains its self receiver contract even if its body does not read `this`.

Completion analysis follows normal flow, returns, throws, and the targets of breaks and continues. An empty final switch clause reaches the implicit return; a grouped empty clause can instead fall through to a returning clause. A later unreachable return does not make a function total, and `finally` can replace an earlier completion. The resulting implicit `undefined` is checked against a written effective return type and included in inference where applicable.

A declared predicate is a signature contract, including on methods. Its narrowing types are substituted with the type arguments, and its target is matched to the argument actually bound by named or positional argument binding. Boolean predicates narrow guarded paths; void assertions narrow positions dominated by successful return. Unknown overload selection contributes no guessed predicate, and mutations still invalidate facts.

A fresh function literal with an unannotated return position can take its contextual signature's narrowing declaration, translating parameter targets by position. This is a declaration on the new function, without proving its body. Assigning a pre-existing plain Boolean function to a guard type cannot manufacture a narrowing promise, and a written return contract is not overwritten by context.

Callable conformance preserves the declared narrowing guarantee, including through assignments, callbacks, interfaces and overrides. A Boolean predicate promises both branches: a guard for `uint8` cannot replace a guard for `uint8 | string` over a domain containing String, because its false result could wrongly exclude String. Require equivalent narrowed sets within the advertised parameter domain; comparing the substituted types for identity is conservative. A void assertion has only its successful continuation and may establish a stronger fact. Parameter targets correspond by position, not spelling. This compares declarations rather than proving predicate bodies, and explicit `any` retains its gradual boundary.

An explicit `ThisType` is checked against the receiver supplied at a call, with runtime entry enforcement when its type is unresolved. The receiver keeps its identity. The self marker on ordinary methods continues to mean the receiver through which the method is reached, not the declaring class.

A function signature describes its arguments and result independently of whether the actual value supports construction. A statically identified typed arrow, generator, async function or async generator cannot be used with `new`. A statically identified typed class constructor cannot be called without `new`, including through tagged templates, except with one argument, in a call or an optional call, which converts it to the class (see Explicit Casting). Ordinary functions can still be constructors.

The checker follows direct expressions and reliable lexical origins, including immutable aliases. It withdraws a mutable origin when replacement is possible, including captured writes, assignment patterns and direct `eval`; shadowing is resolved in the binding's own scope. A function-type annotation alone does not establish construction capability, and an open property or replacing decorator does not provide a stable origin. These facts do not add public function-type syntax or change signature identity.

Conditional selections retain a conservative summary of these capabilities. If every possible origin is typed and cannot construct, `new (condition ? left : right)(...)` is an early error, including through an immutable alias. Equal function signatures do not erase that fact. An unknown or possibly constructible alternative keeps the runtime judgment. The corresponding rule rejects a call when every selected origin is a known typed class constructor.

The same reliable construction facts apply to `extends`. A participating type that permits only non-null primitive values, or a reliably identified typed arrow, generator or async function, is rejected as a superclass even in an unused body. `null`, ordinary function constructors, classes, generic bases, nullable unions and unknown mixins remain admitted. Heritage is checked in its lexical scope before the class body: the class self-name remains in its temporal dead zone, and class parameters shadow outer names. A participating non-null base is also rejected when its effective declared `prototype` type admits neither an Object nor `null`: a non-constructor fails the first stage, and a possible constructor with that contract fails the prototype stage. This is an all-invalid proof over selected paths. A possible null base, an Object-or-null prototype, or an unknown member/type prevents it; an undeclared property on an open shape is unknown. This does not require a construct signature, evaluate a getter or Proxy trap, validate inheritance cycles, or change runtime prototype checks or reference liveness.


The rule requires participation by the function's typed signature, reference/type parameters, a non-`any` binding annotation, or the class's typed declarations. Merely annotating an unrelated parameter does not change an ordinary expression such as `new (() => 1)()`: that retains its runtime exception. Explicit `any` and unknown values retain runtime checks.

```js
let a: (int32, string) => string = (n, s) => s + n;
let b: () => void = () => {};
let c = (s: string, x: int32) => s + x; // implicit return type of string
let d = (x: uint8, y: uint8): uint16 => uint16(x) + uint16(y); // widen before adding
let e = (x: uint8) => x * x; // a single typed parameter still takes its parentheses
let f = x => x * x; // an untyped parameter does not, as today
```

A parameter in a function type is a type, optionally introduced by a name and a colon. ```(uint8) => uint8``` takes one ```uint8```; ```(x: uint8) => uint8``` names it. A bare identifier is therefore a *type* rather than an implicitly typed parameter, which is the reverse of TypeScript and removes the case where a misspelled type quietly becomes a parameter name.

Two shapes are written out that a grammar would otherwise have to guess at.

The arrow is part of a function type, so a parenthesized type is always just a type. Without that rule ```(uint8)``` could be either a grouped ```uint8``` or a function taking a ```uint8``` and returning ```void```.

```js
let a: (uint8); // A uint8. Parentheses group, they do not make a function type
let b: () => void = () => {}; // A function taking nothing and returning nothing
```

An arrow function's parameter list is parenthesized whenever a parameter is typed, because otherwise the parameter's colon cannot be told from the conditional operator's:

```js
// let e = x: uint8 => x + 1; // Which colon is which?
// a ? x: uint8 => 1 : 2; // `a ? x : (uint8 => 1)`, or `a ? (x: uint8 => 1) : 2`?
let e = (x: uint8) => x + 1; // Unambiguous
```

#### Function Types in Unions

A function type's return extends as far to the right as it can, so the common case needs no parentheses:

```js
type Find = (string) => uint32 | null; // Returns uint32 | null
```

A function type is therefore not, by itself, a member of a union or an intersection. Putting one in a union means parenthesizing it, and that is true on either side, so the order of a union's members never matters:

```js
type A = ((string) => uint32) | null;
type B = null | ((string) => uint32); // The same type
```

The two readings of the same characters are then told apart by where the parentheses are rather than by which side of the ```|``` the function happens to sit on:

```js
type C = (b) => c | d; // A function returning c | d
type D = ((b) => c) | d; // A union of a function type and d

type E = (b) => c | ((e) => f) | g; // A function returning c | ((e) => f) | g
type F = ((b) => c) | ((e) => f) | g; // A union of two function types and g
```

```=>``` associates to the right, so a function that returns a function needs no parentheses either:

```js
type Curried = (uint8) => (uint8) => uint8; // (uint8) => ((uint8) => uint8)
```

Nullable function types are the common case the parentheses cost something for. The interface spelling of a call signature is bounded by its braces, so it needs none, which is a reason to prefer it once a type stops fitting on one line:

```js
let a: ((number | null) => number | null) | null = null;
let b: { (uint32 | null): uint32; } | null = null;
```

#### Type Operator Precedence

From tightest to loosest:

1. Generic application, ```Map.<K, V>```, and array types, ```[N].<T>```.
2. Intersection, ```A & B```.
3. Union, ```A | B```.
4. The return type of ```=>```, which reaches as far right as it can and so binds loosest of all.

Grouping parentheses override this anywhere. A parenthesized type is the same type, so ```(A)``` and ```A``` are interchangeable.

### Integer Binary Shifts

```js
let a: int8 = -128;
a >> 1; // -64, sign extension
let b: uint8 = 128;
b >> 1; // 64, no sign extension as would be expected with an unsigned type
```

### Integer Division and Remainder

Dividing two integers of the same type produces that type, so there is no fraction to keep. The quotient truncates toward zero, which is what ```Math.trunc``` does to the same division on Numbers and what ```(a / b) | 0``` has always done.

```js
let a: int32 = 3;
a /= 2; // 1

int32(-3) / 2; // -1, not -2
```

The remainder operator is unchanged from Number. Its sign follows the dividend.

```js
int32(-5) % 3; // -2
int32(5) % -3; // 2
```

These are one decision rather than two. Every integer division satisfies

```js
(a / b) * b + a % b === a;
```

and that identity holds only when the quotient and the remainder round the same way. Truncated division pairs with a dividend-signed remainder, floored division pairs with a divisor-signed one, and mixing the two produces an arithmetic that does not add back up. A ```%``` that returned a non-negative result while ```/``` truncated would break it for three of every four sign combinations.

Truncated division is the half of that pair worth keeping. Its divergence from Number is not a choice: an ```int32``` has no room for ```1.5```, so the type decides the answer. A floored ```%``` would be a choice, because both answers fit in the type. **Typed code changes what a program checks and what its values can represent. It does not change what an operator means.** Division is the exception only because the result type leaves nothing to decide.

Two smaller reasons point the same way. The hardware computes this pair: ```idiv``` on x86, and ```sdiv``` with ```msub``` on ARM, produce the truncated quotient and the dividend-signed remainder together, while a non-negative remainder needs a comparison and a conditional add after it. And the unsigned types are unaffected either way, since all the definitions agree when neither operand is negative, so redefining ```%``` would split its meaning for every integer type in order to change the answer for half of them.

The floored pair is named rather than assumed:

```js
Math.mod(-5, 3); // 1, taking the sign of the divisor
Math.divFloor(-5, 3); // -2
Math.divFloor(a, b) * b + Math.mod(a, b) === a; // The identity, for this pair
```

```Math.mod``` is Python's ```%```, Kotlin's ```mod```, and Haskell's ```mod```. For a positive divisor, which is every case where an index is being wrapped, it also equals the Euclidean remainder, so ```array[Math.mod(i, array.length)]``` is always in range. Where the divisor may be negative and a non-negative result is still wanted, ```Math.mod(a, Math.abs(b))``` gives it, which is why no separate Euclidean pair is needed.

Division by zero throws. An integer type has no ```Infinity``` and no ```NaN```, so there is nothing to return, and ```bigint``` already behaves this way.

A literal zero divisor never reaches runtime. It is the same kind of mistake as a literal that doesn't fit its type, so it doesn't compile. The same is true of a zero the checker can read as one: a ```const``` bound to a constant, an explicit conversion of a literal in either spelling, ```int32(0)``` or ```0 := int32```, or a ```const``` of the operand's own type - and a shift distance written any of these ways that is negative or at least the width is refused by the same rule.

```js
let a: int32 = 1;
let b: int32 = readDivisor();
const Z: int32 = 0;

// a / 0; // TypeError: the divisor is a literal zero
// a % 0; // TypeError: the divisor is a literal zero
// a / int32(0); // TypeError: the divisor is a literal zero
// a / Z; // TypeError: the divisor is a literal zero
a / b; // RangeError at runtime when b is zero

float32(1) / 0; // Infinity, unchanged. A float has somewhere to put it
float32(1) % 0; // NaN, unchanged
```

```bigint``` follows the same rule in checked code, code that uses any of this proposal's syntax, and only there: ```1n / 0n``` in a program without it keeps its runtime ```RangeError```, since that expression is legal today and rejecting it would be a breaking change, while a checked unit reports it where it is written, as it would for ```int64```.

A power is an operation like the others: ```uint8(3) ** 300``` computes 3**300 exactly and wraps it, giving 113. Its exponent is a count, as a shift distance is, rather than a quantity of the left operand's type, so it may be of any integer type and a literal exponent is taken as written: ```x ** k``` for ```x: uint8``` and ```k: int8``` is a ```uint8```. A negative exponent throws a ```RangeError```, as ```2n ** -1n``` does, since the reciprocal it names is no integer, and so does one that is no integer at all, ```x ** y``` for an untyped ```y``` holding 2.5; a known negative exponent, or one known to be no integer such as ```x ** 2.5```, doesn't compile.

One division overflows. The most negative value of a signed type divided by ```-1``` is its magnitude, which the type cannot hold, so it wraps by the overflow rule above, and the matching remainder is zero.

```js
int32(-2147483648) / -1; // -2147483648, wrapped
int32(-2147483648) % -1; // 0
Math.divChecked(int32(-2147483648), -1); // RangeError
```

#### Performance

Two of these rules have consequences that run against intuition, so they are written down rather than discovered.

**The floored operations are the cheap ones for a constant divisor.** Truncating toward zero on a signed type needs a sign bias that flooring doesn't, and an optimizing compiler emits, for a power of two:

| Expression | Instructions |
| --- | --- |
| ```x / 8``` | 4, a test, a lea, a cmov, and a shift |
| ```Math.divFloor(x, 8)``` | 1, an arithmetic shift |
| ```x % 8``` | 6 |
| ```Math.mod(x, 8)``` | 1, a bitwise and |
| the same on a ```uint32``` | 1 and 1 |

So ```Math.mod``` is not a slower spelling of ```%``` chosen for its sign. For the case it exists to serve, wrapping an index by a constant, it is the faster one. The reverse holds for a divisor that isn't known: ```a % b``` is the bare hardware remainder, and ```Math.mod(a, b)``` adds a fixup after it, which is branchless when the divisor's type says it is positive and a branch when it doesn't.

**Prefer an unsigned type where the value cannot be negative.** Unsigned division has no most-negative case to guard, uses the cheaper instruction, and reduces to a single shift or a single mask for a power of two.

**A constant divisor removes the division.** A compiler replaces ```x / 7``` with a multiply and two shifts. A 32-bit hardware division is an order of magnitude slower than that, so hoisting a divisor into a constant is the largest available win. ```a / b``` and ```a % b``` in the same expression share one division, so computing both costs nothing extra.

**Division by zero throwing is cheaper than it sounds.** The two failures are exactly the two the hardware already treats specially:

| Expression | This proposal | x86-64 ```idiv``` | AArch64 ```sdiv``` |
| --- | --- | --- | --- |
| ```x / 0``` | RangeError | faults, so the handler throws | returns 0, so a check is needed |
| ```MIN / -1``` | wraps to ```MIN``` | faults, so the handler returns ```MIN``` | returns ```MIN```, so nothing is needed |
| ```MIN % -1``` | ```0``` | faults, so the handler returns ```0``` | returns ```0```, so nothing is needed |

Wrapping the most negative division rather than trapping it is what makes the second and third rows free on ARM, where ```sdiv``` produces exactly that value. An engine needs at most one predictable compare against zero, and none on a platform whose fault handler can tell the two cases apart.

**A proved nonzero divisor can avoid a repeated zero check.** For plain integers the branch below already excludes zero on the division path. A library can also validate a [divisor with primitive metadata](primitivemetadata.md#nonzero-and-division) and declare division for that pair of operand types.

<!-- run -->
```js
function ratio(a: int32, b: int32): int32 {
  if (b != 0) return a / b;
  return 0;
}
if (Number(ratio(10, 0)) !== 0 || Number(ratio(10, 3)) !== 3) throw new Error();
```

A guard does not attach metadata. An engine must preserve the selected operator and the wrapping result of signed minimum divided by `-1`, even on machines whose division instruction traps on that pair.

**Float remainder is not cheap.** ```float32 % float32``` is a true floating point remainder rather than a machine instruction, and costs far more than the integer form.

### Type Propagation to Literals

An array literal hole occupies a position and contributes `undefined` to its contextual element check. A typed array or tuple that excludes `undefined` rejects the hole before evaluation, including in an unused function, an argument or a return. A hole does not take a tuple default: a default fills an absent trailing position, not a supplied `undefined`. Untyped literals retain ordinary JavaScript holes.

In ECMAScript currently the following values are equal:

```js
let a = 2**53;
a == a + 1; // true
```
The changes below expand the representable numbers by propagating type information when defined.

Types propagate to the right hand side of any expression.

```js
let a: uint64 = 2**53;
a == a + 1; // false
    
let b: uint64 = 9007199254740992 + 9007199254740993; // 18014398509481985
```

Types propagate to arguments as well.

```js
function f(a: uint64) {}
f(9007199254740992 + 9007199254740993); // 18014398509481985
```

Consider where the literals are not directly typed. In this case they are typed as Number as expected:

```js
function f(a: uint64) {}
const a = 9007199254740992 + 9007199254740993;
f(a); // 18014398509481984
```

In typed code this behavior of propagating types to literals means that suffixes aren't required by programmers.

This proposal introduces one breaking change related to the BigInt function. When passing an expression the signature uses ```bigint(n: bigint)```.

```js
//BigInt(999999999999999999999999999999999999999999); // Current behavior is 1000000000000000044885712678075916785549312n
BigInt(999999999999999999999999999999999999999999); // New Behavior: 999999999999999999999999999999999999999999n
```
Alternatively BigInt could remain as it is and ```bigint``` would have this behavior. The change is only made to avoid confusion.

This behavior is especially useful when using the float and decimal types.

```js
const a: decimal128 = 9.999999999999999999999999999999999;
```

Numeric separators and alternative bases propagate the same way, and a literal outside the target type's range is a compile-time TypeError rather than a silent wrap:

```js
const a: uint32 = 4_294_967_295;
const b: uint8 = 0b1111_1111; // 255
const c: uint16 = 0xFFFF;
// const d: uint8 = 256; // TypeError: literal out of range for uint8
```

BigInt literals keep the ```n``` suffix and stay ```bigint```. An unsuffixed literal assigned to ```int64```/```uint64``` relies on type propagation, so no suffix system is needed for the new integer types:

```js
const a: uint64 = 18446744073709551615; // propagated, exact
const b: bigint = 18446744073709551615n;
```

An unsuffixed literal beside a ```bigint``` operand takes ```bigint``` in a comparison as in arithmetic, as it takes any other numeric type, so ```b === 3``` compares with ```3n``` and ```b < 7 / 2``` with ```3n```, as ```b * (7 / 2)``` is ```b * 3n```. A literal that is no integer keeps JavaScript's comparison of a BigInt with a Number, and code that names no type keeps all of JavaScript's answers:

```js
function f(b: bigint) { return [b === 3, b < 7 / 2, b < 3.5]; }
f(3n); // [true, false, true]
3n === 3; // false: neither operand names a type
```

A stable lexical alias of a constructor preserves its argument contracts, including names, omission, `ref` and generic arguments. `const K = C; new K("bad")` is checked against the known constructor of `C`. Conditional targets are checked independently, not merged into an overload set. Reassignment, shadowing, explicit `any`, decorators and unknown origins retain their dynamic treatment.

#### A literal at a union

A union offers an object literal one alternative for each of its arms. Where the arms agree about a member, it takes that type. Where they differ, the literal is tried against each arm and must satisfy one complete alternative; which arm is written first decides nothing.

```js
type U = { m(): int32 } | { m(): string };
let a: U = { m() { return 1; } };          // the first arm
let b: U = { m() { return 's'; } };        // the second arm
// let c: U = { m() { return true; } };    // TypeError: the result of m is not the result any arm declares

type V = { m(x: int32): int32 } | { m(x: string): string };
let d: V = { m(x) { return x; } };         // x is int32 in one try and string in the other; either fits

type W = { m(): int32, n: int32 } | { m(): string, n: string };
let e: W = { m() { return this.n; }, n: 1 };   // the first arm: this.n is int32 there
// let f: W = { m() { return 1; }, n: 's' };   // TypeError: no one arm has both
```

In a try, a method, an arrow or a function expression takes the arm's signature for what it leaves unannotated, and its body is checked as that function's body: a body that returns what an arm asks and misuses a parameter under that arm does not satisfy it. A member that annotates its own result is judged by the annotation. The rule is the same for a field, an arrow and a method.

| A literal's method where the arms disagree | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Refused; the reader writes its signature | Explicit | Rust: a closure with no single expected type needs annotations | One check | Sound, but an arrow in the same position would have to be refused too, or the two follow different rules | Rejected |
| Typed from its own body, then compared with each arm | No annotation for a method with no parameter | TypeScript: ```{ m() { return 1 } }``` is accepted there, and ```{ m(x) { return x } }``` is refused because ```x``` implicitly has an ```any``` type | One check | A parameter has nothing to take a type from, though an arm would have typed it | Rejected |
| Tried against each arm that declares the member; the literal satisfies one complete arm | No annotation in either case; a refusal names the member | The specification's own rule for a range in metadata. C++ and Swift choose among overloads by trying each | A body's result is inferred once per arm that declares the member | One rule for a field, an arrow and a method; independent of the order of the arms | **Chosen** |
| The method adopts no signature and is left unchecked | | | | ```{ m() { return true } }``` passes and is a value of no arm | Rejected |

A numeric literal at a union takes the member it fits, read from its digits as it is at that member alone, so ```let d: decimal64 | null = 0.1``` holds the decimal one tenth, ```let n: uint64 | null = 9007199254740993``` that integer, and ```let q: rational64 | null = 0.1``` one tenth. A member that holds the value exactly comes first, an integer one for an integer, then the narrower, and a literal no member takes doesn't compile: ```let r: rational64 | string = 1e30``` is a TypeError rather than the string "1e+30". The member is the type's, whichever order the union is written in. An array literal at a union is typed against the array or tuple member it fits, as it is at that member alone, so ```let a: [].<uint8> | null = [3]``` holds a ```[].<uint8>```.


### Target-Typed Construction

Identically to how types propagate to literals they also propagate to arrays. The array type is propagated to the right side, and each element is a typed position:
```js
const a: [].<bigint> = [999999999999999999999999999999999999999999];
const b: [].<float32> = [0.1, 0.2, 0.3];
```

Where the element type is a class, a bare element converts through the class's constructor:
```js
class MyType {
  constructor(a: uint32) {
  }
  constructor(a: uint32, b: uint32) {
  }
}
let a: [].<MyType> = [1, 2, 3, 4, 5];
```
A one-parameter constructor is a converting constructor, so the element is constructed from its value. See [conversions](#conversions).

That covers a single argument. To construct compactly with several, the type of the position is already known, so the construction does not need to name it:

```js
let a: [].<MyType> = [new.(10, 20), new.(30, 40), 10];
```
This is equivalent to:
```js
let a: [].<MyType> = [new MyType(10, 20), new MyType(30, 40), 10];
```

```new.(``` is *target-typed construction*: it constructs the type the position requires. It is not an array feature — a position whose type is known is a position whose type is known, so the same form serves a binding, an argument, and a return:

```js
const a: MyType = new.(10, 20);
function f(x: MyType) { }
f(new.(10, 20));
function g(): MyType { return new.(10, 20); }
```

Where there is no contextual type there is nothing to construct, and ```new.(1)``` standing alone is a Syntax Error rather than a type the compiler guesses at.

The spelling reuses ```new.```, which ECMAScript already uses for something meta about construction in ```new.target```; the token after the dot tells the two apart. It does not collide with the [placement new](#placement-new) forms, which name their type after the parentheses:
```js
let p = new(buffer, byteOffset) MyType(0);   // placement: allocates into buffer
let q: MyType = new.(0);                     // target-typed: type from the annotation
```

Since this works for any type the following works as well. The typed array is propagated to the argument:
```js
let a: [].<float32x4> = [
  new.(1, 2, 3, 4), new.(1, 2, 3, 4), new.(1, 2, 3, 4),
  new.(1, 2, 3, 4), new.(1, 2, 3, 4), new.(1, 2, 3, 4)
];

function f(a: [].<float32x4>) {
}
f([new.(1, 2, 3, 4)]);
```

### 64-bit Integer Types and Number Interop

```typeof``` reports ```"number"``` for ```int64``` and ```uint64```, but their values can exceed Number's safe integer range. The following rules keep that from silently losing precision:

```js
let a: uint64 = 2**53 + 1;
let b = a; // b is typed any and holds the uint64 value with no precision loss
// let c: number = a; // TypeError: uint64 is not assignable to number
let d: number = number(a); // Explicit conversion rounds to the nearest float64
JSON.stringify({ a }); // '{"a":9007199254740993}' - always serialized with exact decimal digits
// let e = a + 1n; // TypeError: Cannot mix uint64 and bigint
let f = bigint(a) + 1n; // Explicit casts convert between the integer families
bigint(5.5); // 5n: a cast drops the fraction, as it does into every integer type
// bigint(NaN); // RangeError: NaN has no integer to keep
// BigInt(5.5); // RangeError: JavaScript's constructor, unchanged, refuses a fraction too
```

Assigning to an untyped variable keeps the underlying 64-bit value since the variable is dynamically typed rather than converted. Passing a ```uint64``` where a ```number``` is expected is a TypeError by the conversion rule, whatever the value, so the precision loss is never silent and never depends on the data. An explicit cast of a finite value always succeeds, truncating, wrapping or rounding as the target requires. ```int128``` and ```uint128``` behave identically, as does every other pair of value types. The exception is a value with no counterpart in the target: NaN and the infinities have none in ```bigint``` or ```rational```: ```bigint``` has no width to wrap to, and ```rational``` refuses whatever it cannot represent rather than wrapping or rounding, so a cast of one to either is a RangeError. A fixed-width integer type gives them 0 instead, because its conversion reduces modulo the width and must send every input somewhere.

### Calling a union of function types

A call must satisfy every reachable known function alternative. Each alternative performs its own argument mapping, `ref` checks, generic inference and overload selection; a union of functions is not a single overloaded function. The result is the union of the independently selected returns. Narrow the function first when an argument works for only one alternative. Unknown arguments and spread suffixes retain runtime checks without concealing a known bad prefix.

```js
type A = (x: uint8) => void;
type B = (x: float32) => void;
function use(f: A | B) {
  f(1); // The literal is valid in each alternative's context.
  // f(true); // Early TypeError: neither alternative accepts boolean.
}
```

Contextual checks do not stamp one alternative's conversions or inferred generic bindings onto whichever function is actually called. Existing overload and intersection rules remain separate.

### Destructuring Assignment Casting

A member annotation in a formal pattern remains a caller-side binding obligation even without a whole-parameter annotation: `function f({ (x: uint8) }) {}` rejects an established string contribution to `x`. The obligation retains the declaration's alias environment and generic bindings, follows the ordinary argument mapper, and recurses through nested patterns, defaults and collected rests. A written whole-pattern default is checked independently. This does not close the object shape or infer an iterator from mutable indexed storage; getters, missing-property fallback, iterator positions and rest-copy facts need their own proofs. Unknown inputs retain runtime checking and existing reference rules.


An object binding or assignment pattern rejects a participating source known to be exclusively `null` or `undefined`, including an empty `{}` pattern. The judgment applies to the selected source at each nested pattern, after an enclosing default or fallback; a property's own default cannot repair a nullish container. A nullable union with a viable source remains dynamic. Non-nullish primitives retain ordinary boxing, and object-literal `{ ...null }` remains a no-op. Borrowing requirements and runtime reference-liveness checks are unchanged.

A pattern retains the contribution of a known declared property, including a symbol-keyed property. If every member of a union source declares that key, its read types are joined, preserving optional `undefined`. An element annotation is checked against that contribution; typed parameter patterns and participating `const` patterns preserve it too. This does not add inference to an otherwise untyped `let` pattern or infer a contribution from an unknown key or overwriting spread.

```js
function unused(o: { [Symbol.dispose]: uint8 }) {
  // let { [Symbol.dispose]: n: boolean } = o; // Early TypeError
  const { [Symbol.dispose]: n } = o; // n is uint8
}
```

In `{ n: value: boolean }`, `value` is the renamed binding and `boolean` is its annotation. `{ n: boolean }` alone is a rename into a binding named `boolean`.

Array destructuring with default values:

```js
const [a: uint32 = 1, b: float32 = 2] = [];
```

Object destructuring with default values:

```js
const { (a: uint8) = 1, (b: uint8) = 2 } = { a: 2 };
```

Object destructuring with default value and new name:

```js
let { (a: uint8): b = 1 } = { a: 2 }; // b is 2
```

Assigning to an already declared variable:

```js
let b: uint8;
({ a: b = 1 } = { a: 2 }); // b is 2
```

Destructuring with functions:

```js
(({ (a: uint8): b = 0, (b: uint8): a = 0}, [c: uint8]) =>
{
    // a = 2, b = 1, c = 0
})({a: 1, b: 2}, [0]);
```

Nested/deep object destructuring:

```js
const { a: { (a2: uint32): b, a3: [, c: uint8] } } = { a: { a2: 1, a3: [2, 3] } }; // b is 1, c is 3
```

Destructuring objects with arrays:

```js
const { (a: [].<uint8>) } = { a: [1, 2, 3] }; // a is [1, 2, 3] with type [].<uint8>
```

Object-pattern reads preserve known typed-array and tuple property contributions, including established count contracts and known position keys, at annotated destinations and existing typed-parameter or participating-`const` inference sites. Literal and equivalent known computed property keys agree. Unknown keys/alternatives remain dynamic, and an ordinary mutable destructured binding does not acquire a permanent storage annotation from this rule. Object patterns read properties; they do not consume or infer from an overridden iterator. Defaults, bounds, storage and reference-liveness rules are unchanged.

An optional annotated object-pattern member uses `undefined` as its sentinel, including an explicitly present `undefined`. Apply its default first; if the result is still `undefined`, bind it without enforcing the optional annotation. Thus `{ (x?: T) }` and `{ (x?: T): y }` introduce read types of `T | undefined`. A checked default that cannot produce `undefined` removes that alternative. Guards narrow normally, incompatible present values and defaults are early errors, and optional `ref` remains invalid.

Array-pattern annotations, existing assignment targets and rest destinations all consume the same conservative iteration contribution. For example, assigning an `Iterable.<string>` into a `uint8` target is an early error even in an unused body. Fresh literal positions and proven immutable sequences retain their precision. A mutable array or tuple gives its elements the types that it holds, without proof and without a yield count ([Spreads and array patterns](spreads-and-patterns.md)). Exhaustion, defaults, iterator closing, reference write permissions and liveness keep their existing rules.

### Array Rest Destructuring

An explicit array rest annotation describes the collected container and must resolve to an array or tuple type, just as a formal rest annotation does. This declaration check applies to nested patterns and does not depend on knowing the source iterator's element type or count: `let [...r: uint8] = source` is an early type error even when `source` is `any`. Aliases follow what they denote; a type parameter needs an array/tuple constraint. Write `[].<any>` for a container of arbitrary elements or omit the annotation for an untyped rest; `any` and `object` themselves are not array/tuple rest annotations. Object rest retains its separate object-container rule. Element and extent checks remain at runtime wherever source facts are unknown.

```js
let [a: uint8, ...[b: uint8]] = [1, 2];
b; // 2
```

A recursive spread version that is identical, but shown for example:

```js
let [a: uint8, ...[...[b: uint8]]] = [1, 2];
b; // 2
```

Typing arrays:

```js
let [a: uint8, ...b: [].<uint8>] = [1, 2];
b; // [2]
```

A rest parameter with a pattern target, such as `...{0: x}: [uint8]`, uses its written collected-container type in preference to context. At runtime, distribute the arguments, decay references and convert/check the collected array or tuple before destructuring. Object-pattern names inherit the corresponding property contract; array patterns still need an iteration contribution rather than assuming that indexed storage constrains a replaceable iterator.

### Object Rest Destructuring

Object rest always collects a fresh ordinary, non-callable Object. Even when the source is `any`, it is an early type error for a rest annotation or assignment target to be provably incompatible with that result category. `any`, Object-compatible unions and possible structural views remain valid; accepted annotation conversions and unknown types retain their existing treatment. This is not a whitelist of annotation syntax. A structural source type does not prove which properties are enumerable own properties: only independently established copy facts may supply a collected shape. Source boxing/nullish checks, computed exclusions, getter effects, copying and reference decay remain runtime operations.

https://github.com/tc39/proposal-object-rest-spread

```js
let { (x: uint8), ...y: { a: uint8, b: uint8 } } = { x: 1, a: uint8(2), b: uint8(3) };
x; // 1
y; // { a: 2, b: 3 }
```

Renaming:

```js
let { (x: uint8): a, ...rest: { a: uint8, b: uint8 } } = { x: 1, a: uint8(2), b: uint8(3) };
const { a: x, b: y } = rest;
a; // 1
[x, y]; // [2, 3]
```

### Typed return values for destructuring

Basic array destructuring:
```js
function f(): [uint8, uint32] {
  return [1, 2];
}
const [a, b] = f();
```

Array defaults
```js
function f(): [uint8, uint32 = 10] {
  return [1];
}
const [a, b] = f(); // a is 1 and b is 10
```

Basic object destructuring:
```js
function f(): { a: uint8; b: float32; } {
  return { a: 1, b: 2 };
}
const { a, b } = f();
```

Object defaults:
```js
function f():{ a: uint8; b?: float32 = 10; } {
  return { a: 1 };
}
const { a, b } = f(); // { a: 1, b: 10 }
```

A destructuring pattern can read part of a larger value. A single binding could read either tuple below, so the pattern alone cannot select an overload. Give the result a destination type and destructure the selected value.

<!-- run -->
```js
function f(): [int32] { return [1]; }
function f(): [int32, int32] { return [2, 3]; }
function f(): { a: uint8; b: float32; } { return { a: 1, b: 2 }; }

const one: [int32] = f();
const [a] = one; // 1
const two: [int32, int32] = f();
const [b, ...c] = two; // 2 and [3]
const record: { a: uint8; b: float32; } = f();
const { a: d, b: e } = record; // 1 and 2
if ([a, b, ...c, d, e].join() !== "1,2,3,1,2") throw new Error();
```

<!-- run: static -->
```js
function f(): [int32] { return [1]; }
function f(): [int32, int32] { return [2, 3]; }
const [a] = f(); // Both results have a first element.
```

See the section on overloading return types for more information: https://github.com/sirisian/ecmascript-types#overloading-on-return-type

Explicitly selecting an overload:
```js
function f(): [int32] {
  return [1];
}
function f(): [float32] {
  return [2.0];
}
const [a: int32] = f();
const [a: float32] = f();
```

TypeError example:

```js
function f(): [int32, float32] {
  // return [1]; // TypeError, expected [int32, float32]
}
```

A typed `super` member participates in `const` inference, including an established computed key. `const x = super.value` retains the inherited readable contract without running the getter during checking. An extracted method keeps its receiver requirement; extraction does not bind `this`. Unknown members, `any` and ordinary unannotated `let` bindings keep their existing treatment.

### Interfaces

Interfaces can be used to type objects, arrays, and functions. This allows users to remove redundant type information that is used in multiple places such as in destructuring calls. In addition, interfaces can be used to define contracts for classes and their required properties.

#### Object Interfaces

```js
interface IExample {
  a: string;
  b: (uint32) => uint32;
  c?: any; // Optional property. A default value can be assigned like:
  // d?: uint8 = 0;
}

function f(): IExample {
  return { a: 'a', b: x => x };
}
```

A default requires the ```?```: an initializer on a required member is an error, since a required member is never absent for the default to fill. A default is a constant of the type, interned with it and shared by every value built at it, so its value must copy: a value type, a string, or an enumerator. ```c?: any = []``` is an error, since one array would be shared by every such object; build the array where the value is built instead. A default is written wherever a value is *built* - an object literal taking the type, a ```:=``` fill, a typed parse, a typed [composite](composites.md) creation - and never by a check of a value that already exists. A check reads: an object lacking an optional member satisfies the type with the member absent, and reads ```undefined``` for it. The distinction is invisible for a fresh literal, which is built at the position it is checked against, and load-bearing for a frozen or shared object, which cannot receive a member at all.

Interface and type-literal members may be separated by ```;``` or ```,```, as in an object literal; both appear in this document and mean the same thing.

An interface may also declare operator members, as in ```interface Ordered<T: type> { operator<(other: T): boolean; }```. A type satisfies such an interface by defining those operators, which is how a generic constrains its parameter to carry an operation - the [operator overloading](operatoroverloading.md) and [ranges](ranges.md) extensions use this for scalar multiplication, as ```Scalable.<T>```, and ordering, as ```Ordered.<T>```.

Similar to other types an object interface can be made nullable and also made into an array with ```[]```.

```js
function f(a: [].<IExample> | null) {
}
```

An object that implements an interface cannot be modified in a way that removes that implementation.

```js
interface IExample {
  a: string;
}
function f(a: IExample) {
  // delete a.a; // TypeError: Property 'a' in interface IExample cannot be deleted
}
f({ a: 'a' });
```
In this example the object argument is cast to an IExample since it matches the shape.

A more complex example:

```js
interface A { a: uint32; }
interface B { a: string; }
function g(item: A | B) {
  if (item is A) item.a = 10;
  else item.a = '10';
}
g({ a: 'a' });
```

#### Index Signatures

An index signature whose key depends on a generic argument retains the key-domain obligation. Once substitution closes that domain, it must be `string`, `symbol`, `uint32`, or a union of those types, including in nested aliases and interfaces. Accepting the argument under `K: type` does not validate every use of `K` in the resulting type.

A computed read with a statically established finite set of keys joins the ordinary exact-key read contracts. Named properties take precedence over index signatures, including named exceptions with different types. A finite read governed by signatures includes `undefined` unless independent evidence establishes presence, as for a definitely supplied data property of a directly annotated `const` literal. A missing read does not widen the write or reference contract. Unknown alternatives and general non-finite key domains remain dynamic. The judgment executes no key or getter.

An established current key fact counts here: after `let k: string = "n"`, `o[k]` selects the known `n` contract until the fact is invalidated. The declared `string` storage contract remains unchanged. [Comparison participation and current flow facts](comparison-participation.md) also explains why an initialized union differs from a broad parameter and why a `String(...)` wrapper does not exempt a disjoint strict comparison.

Established String-constant evidence survives an unannotated immutable alias and remains available from a successfully initialized binding in a preceding Script. Keep that value evidence separate from the binding's declared/inferred contract and from the source forms that name a literal type. Publication follows binding, realm and activation identity; rejected checking, an unreached initializer, a shadow or a runtime getter supplies no substitute evidence. See [constant publication](constant-publication.md) for the decisions, eval environments and limits.

[String primitive-block dispatch](string-primitive-dispatch.md) covers receiver lookup, plain-pair protection, raw String metadata, and the retained source-boundary/result-admission audit.

[Raw operator result admission](raw-operator-results.md) separates checked base results from metadata attachment, including implicit casts and failure timing.

[Registered operator signatures](registered-operator-signatures.md) covers cross-source checking, captured declaration context, dependent results and selection before result evaluation.

A required named property needs evidence that the source has that property. An index signature alone supplies no such evidence: `{ [k: string]: uint8 }` cannot satisfy `{ x: uint8 }`. An optional target `x?: uint8` still permits absence. String and Symbol keys follow the same rule, and `readonly` changes value variance without creating a presence guarantee.

For a fresh literal, known primitive spreads keep their exact contribution: nullish and non-String primitives supply no enumerable own members, and a known String supplies its UTF-16 index properties. Apply final-property replacement order. Unknown Strings or Object spreads do not establish a complete member set, and an empty spread does not hide a missing required property.

Required Symbol members use Symbol identity. Reject absence only when final literal contributions and the relevant prototype lookup prove it: `Object.prototype[Symbol.toStringTag]` may supply an inherited member. Optional members still permit absence. Unknown computed keys and effects stay dynamic, and diagnostics must display Symbol keys without ordinary String coercion.

[Fresh object member contracts](literal-member-contracts.md) explains which definition supplies a String or Symbol key after replacement, how a computed method adopts generic parameters and when an accessor can satisfy a writable view. A named member takes precedence. At a structural boundary, every matching index signature checks the same observed value of each remaining own enumerable key.

An interface or object type can constrain arbitrary keys with an index signature. The key type must be ```string```, ```symbol```, ```uint32```, or a union of these. The signature governs the properties the type does not declare by name; a declared property is typed by its own annotation and is not constrained by the signature, so ```{ name: string, [key: string]: uint32 }``` is a type whose ```name``` is a string and whose every other string key holds a ```uint32```. (TypeScript requires the declared property to satisfy the signature too, to give ```o[k]``` for a computed ```k``` a sound static type; here a general non-finite read is checked at the boundary rather than typed as the signature's value, so the constraint buys nothing and is not imposed.)

```js
interface StringMap {
  [key: string]: uint32;
}
let scores: StringMap = {};
scores['a'] = 1;
// scores['b'] = 'x'; // TypeError: string is not assignable to uint32

interface Sparse {
  [index: uint32]: float32;
}
```

A `uint32` signature covers the canonical decimal String keys `"0"` through `"4294967295"`. Numeric `-0` selects `"0"`. The Strings `"-0"`, `"01"` and `"4294967296"` remain separate keys. A named member takes precedence within its shape. Every other matching signature contributes to the same value contract.

An ordinary object keeps the signatures it acquires at a successful typed boundary, even when it starts empty. A matching property must satisfy them when it first becomes own and enumerable, including through a dynamic alias. A membership query alone leaves storage unchanged. See [Index signatures and property definitions](index-domains.md).

The inline form appears throughout the extended documents as ```{ [key: string]: any }``` for JSON-shaped data. An index signature types possible properties; it does not make an object array-like or iterable on its own.

A type whose properties all fit a signature is a subtype of it, even when the source declares no signature of its own, so a value that has a type reaches such a position and not only one written in place:

```js
function f(data: { [key: string]: any }) { }
let point: { x: uint8, y: uint8 } = { x: 1, y: 2 };
f(point);        // fine: every property of point fits `any`
f({ x: 1 });     // fine, as before

let ints: { [key: string]: uint32 } = {};
let mixed: { a: uint32, b: string } = { a: 1, b: 'x' };
// ints = mixed; // TypeError: b is string, which the signature does not admit
```

The value type is covariant here, unlike a writable named member, which is invariant. A signature does not name a slot a program can be relied on to write through - a property it admits is admitted by its key, not declared - so the layout argument that makes a named member invariant does not reach it. A property the target declares by name is judged as a named member and is not compared against the signature.

#### Named tuples

Use a type alias for a positional contract. A trailing default supplies an omitted value.

<!-- run -->
```js
type IExample = [string, uint32, string = 'c'];

function f(): IExample {
  return ['a', 1];
}
if (f()[2] !== 'c') throw new Error();
```

#### Function Interfaces

With function overloading an interface can place multiple function constraints. Unlike parameter lists in function declarations the name is optional, so a bare type is a parameter type rather than a parameter name, as it is in a function type. A call signature is bounded by the interface's braces, so its return type never needs parentheses to be told apart from a surrounding union.

```js
interface IExample {
  (string, uint32); // void is the default return type
  (uint32);
}
```

```js
function f(a: IExample) {
  a('a', 1);
  // a('a'); // TypeError: No matching signature for (string).
}
```

Signature equality checks ignore renaming:

```js
interface IExample {
  ({ a: uint32 }): uint32
}
function f(a: IExample) {
  a({ a: 1 }); // 1
}
f(({(a:uint32):b}) => b); // This works since the signature check ignores any renaming
```

An example of taking a typed object:
```js
interface IExample {
  ({ a: uint32; }): uint32;
}
function f(a: IExample) {
  a({ a: 1 }); // 1
}
f(a => a.a);
```

A function expression, arrow, or object-literal method written where a function type is expected takes that type's signature for every position it leaves unannotated: parameter types, the return type, the ```this``` type, and the type-parameter list. What it declares, it keeps. The adopted signature is the type of the function value the expression creates, not only what the checker assumes of it, so ```{ map(x) { return x; } }``` written against ```interface J { map<T>(x: T): T; }``` creates a generic function, and ```o.map.<uint8>(x)``` through a ```J```-typed binding is a specialization of it. Otherwise a value could pass the check as generic and be refused as non-generic at its first specialization.

Argument names in function interfaces are optional; where present, they are what a named argument refers to. A call through a value of the interface type binds against the interface's signature: a named argument fills the parameter of that name, a parameter left unfilled takes the signature's default, and the function receives the full positional list. So the passed-in function may name its parameters differently, or not at all. For example:

```js
interface IExample {
  (string = '5', named: uint32);
}
function f(a: IExample) {
  a(named: 10); // 10
}
f((a, b) => b);
```

The interface defines the mapping for `named` to the second parameter and supplies `'5'` for the first, so `(a, b) => b` receives `('5', 10)`. A default on a parameter is written as on a tuple element, `[uint8, uint32 = 10]`, and is evaluated once for the type.

A *type* argument may be named the same way, with the same ```:``` separator — ```Grid.<Cols: 8>``` says what differs and lets the skipped parameters take their defaults. The full rules live in [generics](generics.md#named-generic-arguments): positional arguments first, free order among names, the three refusals (unknown name, supplied twice, positional after named), how a name opens a variadic pack's run, and the standard library's own parameter names.

It might not be obvious at first glance, but there are two separate syntaxes for defining function type constraints. One without an interface, for single non-overloaded function signatures, and with interface, for either constraining the parameter names or to define overloaded function type constraints.

```js
function (a: (uint32, uint32) => void) {} // Using non-overloaded function signature
function (a: { (uint32, uint32); }) {} // Identical to the above using Interface syntax
```

The interface form omits the arrow, since its braces already say where the signature ends. Outside braces the arrow is required, which is what keeps ```(uint32)``` a grouped type rather than a function type. Either form may declare type parameters — ```<T: type>(x: T) => T```, ```{ <T: type>(x: T): T }``` — making it the type of a *generic* function; [generics](generics.md#generic-function-types-and-signatures) states their identity, assignability, and what a call through one costs.
Most of the time users will use the first syntax, but the latter can be used if a function is overloaded:
```js
function (a: { (uint32); (string); }) {
  a(1);
  a('a');
}
```

#### Nested Interfaces

```js
interface IA {
  a: uint32;
}
interface IB {
  (IA);
}
/*
interface IB {
    ({ a: uint32; });
}
*/
```

#### Extending Interfaces

Extending object interfaces:

```js
interface A {
  a: string;
}
interface B extends A {
  b: (uint32) => uint32;
}
function f(c: B) {
  c.a = 'a';
  c.b = b => b;
}
```

Extending function interfaces:

```js
interface A {
  (string);
}
interface B extends A {
  (string, string);
}
function f(a: B) {
  a('a');
  a('a', 'b');
}
```

An interface has the members of every type it extends, and it is a subtype of each. Where the base is an interface the relation is declared, so a class that implements ```B``` is an ```A``` without naming it:

```js
interface A { a: string; }
interface B extends A { b: uint8; }
value class C implements B { a: string = 'x'; b: uint8 = 1; }
function f(x: A) { return x.a; }
f(new C());                    // fine: C implements B, and B extends A
Reflect.isAssignable(B, A);    // true
Reflect.isAssignable(A, B);    // false
```

A base is an interface, or any type with a structural form: an object type, an array type, a tuple type or a function type, written directly, through an alias, or as an intersection of these. A function base contributes call signatures alongside other members. An interface that extends an array or tuple type is that type with named members, the same as the intersection spelling:

```js
type ClassReflection = { name: string | undefined; abstract: boolean; };
interface Class<T: type> extends ClassReflection { build(): T; }      // an alias of an object type
interface TemplateStringsArray extends [].<string | undefined> { raw: [].<string>; }
// the same type as [].<string | undefined> & { raw: [].<string> }
```

A class, a primitive, an enum, a union, a type parameter and a type with a ```where``` clause are not bases, and each is a TypeError that names what was found. A class has no structural form: it states a construction and an identity as well as a shape.

| What a base may be | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Interfaces only | The reflection interfaces of [decorators](decorators.md), which extend aliases of object types, and ```TemplateStringsArray``` are refused | Java, C#, Kotlin and Swift let an interface extend only interfaces, and Rust's supertraits are traits. None has a structural type to extend, so they say nothing about this case | None | Sound | Rejected |
| Interfaces and array types | A reader may extend ```[].<string>``` and not the object type written beside it | None | None | Sound, and no principle separates an array type from an object type | Rejected |
| Interfaces and any type with a structural form | One rule: a base is something whose members are known where ```extends``` is written | TypeScript lets an interface extend an object type or an intersection of object types with statically known members | A structural base contributes its members once, at the declaration | For a structural base nothing is declared: the interface is a subtype of it by structure, the only relation such a type has | **Chosen** |
| The same, and classes | The widest | TypeScript allows it | The same | A class has no structural form, so there are no members to take, and a value of the interface was not constructed by the class | Rejected |

A member the interface redeclares must be usable wherever the base's is, by the rules a class member satisfies an interface member: a read-only property may narrow, a writable one keeps its type, a method may take more and return less, and a required member does not become optional.

```js
interface R { readonly n: uint8 | string; m(x: uint8): uint8 | string; w: uint8; }
interface R1 extends R { readonly n: uint8; }            // fine
interface R2 extends R { m(x: uint8 | string): uint8; }  // fine
interface R3 extends R { w: uint16; }                    // TypeError: a writable member keeps its type
```

Where two bases supply one member, the interface has the one that satisfies the other, so the order of the bases never matters. Where neither satisfies the other, the interface declares the member itself, satisfying both:

```js
interface X1 { m(): uint8; }
interface X3 { m(): string; }
interface X4 { m(): uint8 | string; }
interface Y4 extends X1, X4 {}               // m(): uint8, which satisfies X4's
interface Y2 extends X1, X3 {}               // TypeError: neither m satisfies the other
interface Y3 extends X1, X3 { m(): never; }  // fine

interface Top { v: uint8; t(): uint8 | string; }
interface Left extends Top { t(): uint8; }
interface Right extends Top {}
interface Bottom extends Left, Right {}      // v arrives twice from one declaration; t is Left's
```

| Two bases, one member | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| The two must be the same member | The diamond above is refused, and the fix repeats what ```Left``` already says | TypeScript requires identical types, and Eiffel joins two inherited features only where their signatures are identical | One comparison per shared key, at the declaration | Sound | Rejected |
| The member that satisfies the other is taken | The diamond works; two unrelated members are still refused, and the reader writes the member that reconciles them | Java inherits several override-equivalent methods where one is return-type-substitutable for the rest. Rust does not merge: two supertraits' same-named methods stay apart and a call names one, so there is no analogy to draw | The same | The member taken satisfies both bases by construction, and every member's type is written somewhere a reader can find it | **Chosen** |
| The first base listed wins | Nothing is refused | None | None | The interface may not be usable as its second base, and its meaning depends on the order written | Rejected |
| The member is computed as the greatest lower bound | ```m(): uint8``` and ```m(): string``` silently become ```m(): never``` | TypeScript does this for an intersection type and not for an interface | A type is computed per shared key | Sound, and the member's type is written nowhere | Rejected |

A cycle of bases and a base listed twice are TypeErrors. A reference back to the interface from a base's arguments or from one of a base's members is not a cycle, and a base may be declared later than the interface that extends it:

```js
interface Container<T: type> { items: [].<T>; }
interface Node extends Container.<Node> { label: string; }   // fine: a recursive edge
interface A2 extends B2 {}
interface B2 extends A2 {}                                   // TypeError: A2 and B2 extend each other
```

Only the primary declaration states what an interface extends. A ```partial interface``` adds members, and a member added to a base reaches every interface that extends it.

A member may apply its own interface to an argument that never comes round again. Each such application is a type, a declaration and its arguments, so the interface is formed without opening them all:

```js
interface Query<T: type> {
  first(): T | undefined;
  chunk(size: uint32): Query.<[].<T>>;   // then Query.<[].<[].<T>>>, and so on
}
function f(q: Query.<uint8>) {
  return q.chunk(2).chunk(3).first();    // [].<[].<uint8>> | undefined
}
```

Formation opens the applications of one declaration four deep, so a member that is not a type for the deeper argument is still reported, and one further in is checked where a program writes that application. Two interfaces that grow alike are not shown to be one another by comparing members, which would never finish; ```interface B<T: type> extends A.<T>``` says it. A type alias that grows this way is expanded, being structural, and stays the evaluation-limit TypeError it was. A generic class may grow the same way: ```class Q<T: type> { chunk(): Q.<[].<T>> { ... } }``` is built for ```uint8``` with the four applications its bodies name, and a deeper one is built when the program constructs it.

### Implementing Interfaces

Resolve an `implements` target exactly as a type annotation: transparent aliases retain the interface's declaration identity, lexical shadowing matters, and generic arguments use the common binder for names, packs, defaults, constraints and family cases. Retain that resolved identity and its arguments for later nominal checks. An established non-interface target is an error. An unresolved generic obligation waits for specialization.

Index signatures also participate in declaration checking. Own enumerable instance fields, including inherited fields, must satisfy every applicable signature unless the interface explicitly names that key with its own contract. Prototype methods and accessors are not instance fields; the signature does not require every possible key to exist. String and Symbol keys keep their actual identities, and unknown dynamic additions remain runtime checks.

An `implements` clause checks the effective property capability as well as its value type. Readonly fields and getter-only properties do not satisfy writable interface properties. Preserve readonly covariance, writable-property invariance, optionality, method signature compatibility and inherited members.

A completed generic application verifies dependent interface targets against actual declared and inherited members before publishing its contract. A claimed interface cannot supply its own missing member. Methods use ordinary callable-signature compatibility, while writable function-valued fields retain storage invariance. See [dependent implements admission](dependent-implements-admission.md) for target ordering, recursive contracts, alternatives and failure handling.


```js
interface A {
  a: uint32;
  b(uint32): uint32;
}
class B {
}
class C extends B implements A {
  a: uint32;
  b(a) {
    return a;
  }
}
const a = new C();
a.a = a.b(5);
```

A class satisfies an interface with the members it declares, on itself or on a class it extends. The built-in iteration protocols are interfaces like any other, so a class can declare its protocol relationship with ```implements```. Implementing an interface implements each interface it extends, with the members it inherits, and a class is not an array, so it cannot implement an interface that extends an array or tuple type. `C` inherits nothing named `a`, so it declares `a` itself; assigning `a.a` after construction would not have made `C` implement `A`.

Note that since ```b``` isn't overloaded, defining the type of the member function ```b``` in the class ```C``` isn't necessary.

Once a class implements an interface it cannot remove that contract. Attempting to delete the member ```a``` or the method ```b``` is a type error: it is reported before evaluation when the receiver type and key establish the violation, and throws a TypeError otherwise.

Declaring `implements` establishes a nominal relationship between the class and that interface application. A binding, parameter or return that receives a value by value can also admit a class instance through its effective public members. The receiver checks the required members, including their types and writability.

```js
interface Small { m(): uint8; }
class Rich { m(): uint8 { return (0 := uint8); } }
let s: Small = new Rich();
new Rich() is Small;                                 // true
Reflect.isAssignable(type Rich, type Small);         // false
```

The initializer above establishes the obligations of the receiving binding. The membership query tests the value. The type-to-type query asks about a declared relationship. What a function takes and gives is received by value too, so `users.map((x: Named) => x.name)` can be called for a class `User` that only has the `name`, and a function that returns a `User` is a `() => Named`. For example, a class that implements the empty `Marker.<uint8>` can also pass through a by-value `Marker.<string>` binding. Its declared application remains `Marker.<uint8>`. Generic subtype bounds and mutable references keep their own subtype and location requirements.

### Typed Assignment

For inferred storage, each literal alternative of a conditional widens independently. In `const names := [ready ? 'yes' : 'no']`, the element type is `string`. An explicit `[].<'yes' | 'no'>` keeps the restriction.

A variable by default is typed ```any``` meaning it's dynamic and its type changes depending on the last assigned value. As an example one can write:

```js
let a = new MyType();
a = 5; // a is type any and is 5
```
If one wants to constrain the variable type they can write:
```js
let a: MyType = new MyType();
// a = 5; // Equivalent to using implicit casting: a = MyType(5);
```

This redundancy in declaring types for the variable can be removed with a typed assignment:

```js
let a := new MyType(); // a is type MyType
// a = 5; // Equivalent to using implicit casting: a = MyType(5);
```

```expression := Type``` is also an expression. It evaluates its left side and converts it to ```Type``` by the same rules a typed binding uses, validating metadata and any ```where``` clauses. When the left side is an *object literal* and no class in the target class's chain declares a field a literal cannot name - a private, a ```protected``` or an ```accessor``` one - the conversion fills the class's layout directly: each field the literal names takes its value, converted to the field's type as each member of a structural target is, and every other field is initialized as ```new``` initializes it, by its initializer or its type's default. Where no class in the chain declares a constructor, the literal makes the instance ```new``` would make, with the fields it names holding its values and their initializers not run. A ```value class``` is filled whether or not it declares a constructor, and none runs: its default and each copy are already made without one, so its constructor is not what every instance was made by. Such a literal names only fields any code may write, not a ```readonly``` one whose class declares a constructor, which is that constructor's to write, and it names each field that has no initializer and whose type has no default. The literal names fields and only fields: a misspelled name, a spread or a method in it is a TypeError, before the program runs where the class is known. A source that isn't such a literal converts as a typed binding would, through any user-defined cast. It's usable in any expression position, which is what makes constructing and returning a typed value in one step read well:

```js
function makeNode(op: TokenType, left: Node, right: Node): BinaryNode {
  return { position: 0, op, left, right } := BinaryNode;
}
f({ x: 0, y: 0 } := Vertex);
const a = [1, 2, 3] := [3].<uint8>;
```

The cast call form ```BinaryNode({ ... })``` is the same conversion, as ```uint8(v)``` is ```v := uint8```. A literal passes to its target's element at every depth, as Go elides an element's type in a composite literal: ```[{ x: 0, y: 0 }, { x: 1, y: 1 }] := [].<Vertex>``` makes two ```Vertex``` instances, so does a field ```points: [].<Vertex>``` written ```{ points: [{ x: 0, y: 0 }] }```, and the one class of a union with ```null``` fills, so ```{ x: 0, y: 0 } := (Vertex | null)``` is a ```Vertex```. A union of two classes names no one class a literal fills and is a TypeError; the literal names its class with ```:=```. A class held by reference that defines a constructor is not filled from a literal: each of its instances is made by that constructor, and a literal that went around it would go around whatever it checks, the hazard Java's deserialization is known for. Such a class is built by ```new``` or by a conversion it declares, as a C++ class with a user-provided constructor is no aggregate; rebuilding an instance from parsed data is [serialization](serialization.md)'s ```JSON.parse.<T>```. A value class's constructor makes no such promise, so a literal fills one as C# sets a struct's settable members beside its constructors: the [operator overloading](operatoroverloading.md) extension's ```Vector4``` declares ```constructor(x, y, z, w)``` and its operators return ```{ v: this.v + rhs.v } := Vector4```. An annotation does not convert: ```let v: Vertex = { x: 0, y: 0 };``` is a TypeError whose message says to write ```{ x: 0, y: 0 } := Vertex```. A conversion the class declares from an object is the exception, as any declared conversion is: with ```operator Vertex(o: { x: float32, y: float32 })```, the same line runs it. Both forms are kept, since ```:=``` reads better trailing a large literal. As an operator it binds as ```is``` does and as TypeScript's ```as``` does, at the precedence of ```<``` and from the left: ```a + b := uint8``` converts the sum, and for two ```float32x4``` vectors ```a < b := boolean32x4``` converts the comparison while ```a == b := boolean32x4``` converts ```b```, so an equality, bitwise or logical expression to be converted whole is parenthesized.

This new form of assignment is useful with both ```var``` and ```let``` declarations. With ```const``` it has no uses:

```js
const a = new MyType(); // a is type MyType
const b: MyType = new MyType(); // Redundant, b is type MyType even without explicitly specifying the type
const c := new MyType(); // Redundant, c is type MyType even without explicitly specifying the type
const d: MyType = 1; // Calls a matching constructor
const e: uint8 = 1; // Without the type this would have been typed Number
class A {}
class B extends A {}
const f: A = new B(); // This might not even be useful to allow
```

A destructuring declaration uses `=` and places any required contracts on its bindings.

<!-- run -->
```js
let { (a: uint8), (b: uint32) } = { a: 1, b: 2 };
if (Reflect.typeOf(a) !== uint8 || Reflect.typeOf(b) !== uint32) throw new Error();
```

### Counters

A ```let``` or ```var``` initialized with a numeric literal in checked code takes the type of the typed values it is compared with, so the most common loop in the language needs no annotation:

```js
let a: [].<uint8> = [1, 2, 3];
for (let i = 0; i < a.length; ++i) { } // i is a number, the type of a.length
const n: uint32 = 10;
let j = 0;
while (j < n) { ++j; } // j is uint32
```

The counter's type is decided by its tests, ```<```, ```<=```, ```>```, ```>=```, ```===```, ```!==```, ```==``` and ```!=```, against a value of one numeric type, and it is then fixed: ```j = 0.5``` or ```j = someNumber``` is a type error, as for an annotated binding, and so is ```i = 'x'```. A test against a ```bigint```, a literal, a constant, a union or a type parameter decides nothing, and tests meeting two types are an error that asks for an annotation. A value parameter decides as its domain does, so ```while (i !== N) ++i;``` makes ```i``` a ```uint32``` for ```N: uint32```. Arithmetic does not decide, so ```let sum = 0; sum += a[i];``` still needs ```let sum: uint32 = 0```: an accumulator's width is a choice the program states. A binding initialized with a typed value is typed by ```:=```, as in ```let left := n```; written with ```=```, it stays dynamic. [Counts](counts.md#which-type-does-a-counter-take) compares other rules.

The counter then has its type's arithmetic: with the ```uint32``` above, ```j / 2``` truncates and ```j - 1``` below zero wraps, as for every unsigned counter. ```for (let j := n - 1; j >= 0; --j)``` is refused because ```j >= 0``` can never fail; counting down is written ```for (let j := n; j > 0; --j) { a[j - 1]; }```. A counter over lengths is a ```number```, so ```for (let i = a.length - 1; i >= 0; --i)``` ends.
### Function Overloading

A reached optional call checks spread eligibility just as a direct call does. For example, `f?.(...x)` is an early error when `f` may be called and `x: uint8`; a definitely nullish callee skips the argument operation. Named object spreads, `any` and uncertain iteration counts follow the existing argument-binding rules.

All function can be overloaded if the signature is non-ambiguous. A signature is defined by the parameter types and return type. (Return type overloading is covered in a subsection below as this is rare).

```js
function f(x: [].<int32>): string { return 'int32'; }
function f(s: [].<string>): string { return 'string'; }
f(['test']); // "string"
```

An overloaded name evaluates to a single function object that performs overload resolution at the call site. Its ```name``` is the shared name and its ```length``` is the smallest parameter count among the signatures. ```call```, ```apply```, and ```bind``` go through the same resolution. Individual signatures aren't addressable through property keys like ```F['(int32[])']```; they're exposed through reflection, as the ```signatures``` list on the function reflection the [decorators](decorators.md) extension defines.

Signatures must match for a typed function:
```js
function f(a: uint8, b: string) {}
// f(1); // TypeError: Function f has no matching signature
```

Adding a normal untyped function acts like a catch all for any arguments:

```js
function f() {} // untyped function
function f(a: uint8) {}
f(1, 2); // Calls the untyped function
```

If the intention is to create a typed function with no arguments then setting the return type is sufficient:

```js
function f(): void {}
// f(1); // TypeError: Function f has no matching signature
```

Duplicate signatures are not allowed:
```js
function f(a: uint8) {}
// function f(a: uint8, b: string = 'b') {} // TypeError: A function declaration with that signature already exists
f(8);
```

A fixed signature can accompany a rest fallback. When argument type ranks tie, a fixed position is more specific than a position collected by a rest:
```js
function f(a: float32): void {}
function f(...a: [].<float32>): void {}
f(1); // Selects the fixed signature
f(1, 2); // Selects the rest signature
```
Default and rest parameters expand the accepted arities. A declaration pair is invalid when a common argument list leaves it tied after type ranking, specificity, and declared return discrimination.

See the [decorators](decorators.md) extension's function reflection for how a name's signatures are exposed at runtime.

#### Overload Resolution

A literal parameter can select a signature by its value. In the example below an argument held as `any` selects the same way once its value is known. A tuple can supply its stored position types and a built-in instance can supply its ordinary prototype chain. Ranking does not read an accessor, trap or iterator merely to try a signature. Argument binding checks the winner.

<!-- run -->
```js
function open(mode: 'r'): string { return 'reading'; }
function open(mode: 'w'): string { return 'writing'; }
open('w'); // 'writing'
```

A parameter for a particular value can coexist with a parameter for its base type. When both match exactly, the singleton is more specific. This also holds after erasure once the value is known. An exact match still requires the same domain. Conflicting preferences at different positions do not break a tie.

<!-- run -->
```js
function describe(mode: 'r'): string { return 'reading'; }
function describe(mode: string): string { return 'other'; }
const mode: any = 'r';
if (describe(mode) !== 'reading' || describe('x') !== 'other') throw Error();
```

An overload can supply the type of an argument written directly in a call. Check the whole literal at each possible parameter type, keeping the results of those checks separate. An existing exact match wins over a literal that needs a context. A fitting literal wins over `any`. Changing the order of the declarations changes neither result.

<!-- run -->
```js
function send(data: [].<uint8>): string { return 'bytes'; }
function send(data: string): string { return 'text'; }
if (send([1, 2, 3]) !== 'bytes') throw Error();
```

For two array parameters `[].<uint8>` and `[].<uint16>`, `[300]` fits only the second. Both `[1]` and `[]` leave the call ambiguous. Write `[1] := [].<uint8>` to choose. The ranking for a single numeric argument doesn't choose the storage width of an entire array. Reading a saved array still gives its own type.

<!-- run: static -->
```js
function put(values: [].<uint8>): void {}
function put(values: [].<uint16>): void {}
put([1]);
```

This also works for tuples, data properties of fresh objects, ordinary function and arrow expressions, and direct constructions of the intrinsic keyed collections. A union with one non-nullish member gives that member as the context. For example, `[].<uint8> | null` gives `[1]` the same context as `[].<uint8>`. A method and a constructor follow the same rule as a function. An implementation and its abstract declaration can agree on a single positional context. The caller evaluates each argument once. Dispatch keeps the selected context for this occurrence and the parameter still checks the value. A call to unrelated code can make the identity of `Map` uncertain. For a fixed argument position with one agreed `Map` destination, check the constructor when it is evaluated. Only the actual intrinsic receives that context. A replacement that returns an existing map cannot change its type this way. An accessor, a spread of unknown length or an erased input cannot supply missing evidence. A `ref` argument must still name a live location of the required type.

When an [argument has type `any`](erased-overload-arguments.md), check the names, argument count, other inputs, reference requirements and declared result context that are already known. If an unknown argument still matters, select the overload when the values are available. In `pick(k)` with String and Boolean overloads and `k: any`, a String selects the String overload. An extra argument in `pick(k, 1)` can still be a type error before evaluation. [Copying a value of type `any`](gradual-overload-inputs.md) into `const x = k` keeps this check and the possible results of a stable group.

A [replacement through the global object](replaced-global-overloads.md) can change the whole function. After `globalThis.pick = k => 1` in a Script, the old overloads alone cannot rule out `const n: number = pick(x)`. Check the function actually read and admit its result at the Number binding. An earlier `const saved = pick` keeps the old group. A separately annotated callable keeps its own signature.

A [fresh Composite argument](contextual-composite-creation.md#which-overload-can-supply-the-shape) can receive a shape when independent information leaves one possible declaration and determines the argument's destination. For example, a string tag can rule out a Boolean overload before a key is built. A better rank alone supplies no construction context. Check the complete call against the whole group.

A [generic overload with dependent inputs](dependent-overload-inputs.md) can use the type of another argument to determine that shape. In `f<T: type>(key: Composite.<{ x: T }>, tag: T)`, an established `uint8` tag supplies `T` before checking the key. An explicit `f.<uint8>` supplies it directly. Use the same binding to check the selected result and run the body.

An [independent result type](dependent-overload-inputs.md#using-the-result-to-type-a-key) can also fix a field width. For `read<T: type extends uint8>(key: Composite.<{ x: T }>, label: string): T`, the annotation in `const y: uint8 = read(Composite({ x: 300 }), "ok")` fixes `T` to `uint8`. If the label leaves only this declaration, the field becomes 44. The bound by itself supplies no destination.

An unconstrained [numeric result](numeric-generic-overloads.md#when-the-result-fixes-the-numeric-type) also works with a direct input. With `read<T: type>(key: Composite.<{ x: T }>, tag: T): T`, the annotation in `const y: uint8 = read(Composite({ x: 300 }), 2)` fixes `T` before the tag defaults to Number. The tag must fit. The field converts to 44. Using 300 for the tag or reading an annotated Number in its place fails the argument check. Overload ranking still uses the written parameters for specificity.

A [nested declared result](dependent-overload-inputs.md#matching-a-nested-declared-result) can establish the same width. For a result `{ v: T }` and an expected `{ v: uint8 }`, substituting `uint8` reproduces the complete result. For `{ a: T, b: T }` with different expected widths, neither width works for both fields. This match gives a candidate no preference over other declarations.

A call selects its signature as follows:

1. Collect every declared signature for the name.
2. Keep the viable signatures where the argument list satisfies the parameter list's arity, accounting for default values, optional parameters, and rest parameters, and each argument is admissible at its receiving parameter. This includes ordinary assignability and, at a by-value class parameter, a directly applicable declared conversion. Use the owning class's actual arguments for a closed application. A declared interface implementation can satisfy a conversion parameter, including through inheritance. The selected parameter binding performs the conversion. [Declared conversions in overload selection](declared-conversion-overloads.md) | [Applied classes and interface parameters](applied-conversion-overloads.md) | [Self types in class cases](class-case-self.md)

An interface named directly in a parameter can use a class's compatible public fields or accessors. Overload comparison reads their declarations. Parameter binding checks a structural value when its turn comes. A constructor that happens to take that interface needs declared implementation evidence to give its destination a conversion rank. [Structural evidence in overload selection](structural-overload-evidence.md)
3. Rank the supplied arguments of each viable signature against their instantiated receiving types. Compare their ranks from worst to best, retaining repetitions. The first difference favors the better match. An ordinary generic parameter still unbound after independent result and invariant location checks receives the join of its direct by-value contributions, in which a written number is of the type of the [values beside it](numbers-beside-values.md) where that can hold it. The contextual result uses that candidate’s own binding. A written numeric target can construct an eligible source literal. An already evaluated value contributes its established numeric domain. [Inference and overload ranking](inferred-overload-ranking.md) · [Numeric arguments in inferred overloads](numeric-generic-overloads.md)
4. Where more than one signature ranks best, break the tie on **specificity**, compared pointwise across the type arguments of each parameter's type: a concrete type argument is more specific than a type parameter that would bind to it, and one signature is more specific than another when it is at least as specific in every position and strictly more specific in at least one. The comparison also covers where each actual argument lands: a fixed parameter is more specific than an element collected by an ordinary rest or a rest typed by a generic pack. A rest elsewhere in a signature does not penalize its fixed positions. Remove each signature dominated by another; call the single survivor, if there is one. Incomparable survivors remain ambiguous, independent of declaration order.
5. Among the remaining signatures, prefer a declared contract to a fully unannotated catch-all. If any remaining signature fits without relying on an omitted plain parameter, keep those signatures.
6. Call the unique best signature. No viable signature means no match. Several equally best signatures mean ambiguity. Report a statically established failure before evaluation. A deferred call throws a TypeError if either failure occurs at dispatch. An explicit conversion or a declared result context can disambiguate some calls.

A positional call can exhaust its arguments before a plain by-value parameter whose type admits `undefined`. For example, adding `f(a: Dog)` beside `f(a: any)` still lets `f()` enter the latter with `a === undefined` and `arguments.length === 0`. An explicit `f(undefined)` supplies one argument and ranks its type. The same rules apply to functions, constructors and inherited methods.

First try the ordinary argument distribution, including any values a rest gives back to later parameters. If it fails, try binding the exhausted tail to `undefined` where the declared value types admit it. This retry preserves the receiving positions of supplied arguments in an ordinary fixed list. A reference still needs a location. A contribution with a parameter name still requires all plain named slots to be filled. Defaults run on entry to the selected body.

For an ordinary positional call, every fixed parameter before a sole trailing rest takes the next supplied argument. This includes optional and defaulted parameters. Given a broad `f(label: string, ...xs: [].<Animal>)` and a narrower `f(first?: string, second?: string, ...xs: [].<Dog>)`, the call `f("s", dog)` takes the broad body. The second slot of the narrow arm would have to receive the Dog as a string. Writing `f("s", undefined, dog)` or naming the rest lets the narrow body receive the Dog. Overload comparison uses the same placement as parameter initialization. A non-final rest or explicit reference forwarding still uses the distribution required by that syntax.

For example, `f(): string` still wins over `f(a: any): string` at `f()`. Given an unannotated `f(a)` and a declared `f(a?: string): string`, the same call selects the optional arm. With two declared arms that both rely on an omitted plain parameter, the absence supplies no type to distinguish them. The usual declaration and contextual-return rules apply.

Pointwise is what makes a multi-parameter generic resolvable, and what makes an incomparable pair an error rather than a coin flip. A range (see [ranges](ranges.md)) carries one type parameter per endpoint, so ```f<E: Bound>(r: Range.<uint8, Bound.Closed, E>)``` and ```f<S: Bound>(r: Range.<uint8, S, Bound.Open>)``` are each more specific than the fully generic ```f<S: Bound, E: Bound>(r: Range.<uint8, S, E>)``` and neither is more specific than the other. A call with ```0..<10``` matches all three; the generic one loses, the other two are incomparable, and the call is ambiguous until a signature naming both bounds is declared. That is the intended answer rather than a gap: two overloads that partition a type's parameters along different axes genuinely disagree where the axes cross, and resolving it by declaration order would make the result depend on which file was read first.

Return types don't participate in ranking. Selecting between signatures that differ only by return type is covered below.

#### Overloading on Return Type

```js
function f(): uint32 {
  return 10;
}
function f(): string {
  return "10";
}
// f(); // TypeError: Ambiguous signature for f. Requires explicit left-hand side type or cast.
const a: string = f(); // "10"
const b: uint32 = f(); // 10

function g(a: uint32): uint32 {
  return a;
}
g(f()); // 10

function h(a: uint32) {}
function h(a: string) {}
// h(f()); // TypeError: Ambiguous signature for f. Requires explicit left-hand side type or cast.
h(uint32(f())); // The cast selects a result of f, and with it the h that takes one
```

Overloading return types is especially useful on operators. Take SIMD operators, represented here by their intrinsic, that can return both a vector register or mask:

```
__m128i _mm_cmpeq_epi32 (__m128i a, __m128i b)
__mmask8 _mm_cmpeq_epi32_mask (__m128i a, __m128i b)
```
Notice Intel differentiates signatures by adding ```_mask```. When translated to real types with operators they are identical however:

```js
//const something = int32x4(0, 1, 2, 3) == int32x4(0, 1, 3, 2); // TypeError: Ambiguous return type. Requires explicit cast to int32x4 or boolean4
```
With overloaded return types we can support both signatures:
```js
const a: int32x4 = int32x4(0, 1, 2, 3) == int32x4(0, 1, 3, 2);
const b: boolean4 = int32x4(0, 1, 2, 3) == int32x4(0, 1, 3, 2);
```
For reference, the operators look like:
```js
operator<(v: int32x4): int32x4 {}
operator<(v: int32x4): boolean4 {}
```
These are two of the forms a comparison overloads to; the wide ```boolean32x4``` mask is a third, and the one a reduction takes: ```(a == b).all()``` needs no type written, since every form answers it alike (see the [SIMD](simd.md) extension).

### Named Parameters

Named parameters are a compact way to skip default parameters.

A spread can leave the overload undecided while every possible declaration still receives a written argument as `uint64`. In that case the literal keeps its exact digits. See [numeric arguments beside a spread](argument-spread-routing.md#numeric-arguments-beside-a-spread) for positional arguments that can move, whole-expression checks and replacement by getters or iterators.

Object-spread arguments choose their protocol from the evaluated value, including when that value comes from a variable. A callable iterator supplies positional arguments; otherwise a nullish iterator hook on an object selects its own enumerable String-keyed properties as names. See [argument spread routing](argument-spread-routing.md) for once-only lookup, mutation order, failure precedence, and the retained design alternatives.

```js
function f(a: uint8, b: string = '', ...args: [].<string>) {}
f(8, args: 'a', 'b');

function g(option1: string, option2: string) {}
g(option2: 'a'); // TypeError: no signature for g matches (option2: string)
```

Spread operator on an object will implement an iterable:
```js
function f(a: uint32, b: string) {}
f(...{ a: 10, b: 'b' });
```

This holds where the call, the called function or the type it is called through is [checked code](#checked-code). A plain call of a plain function or of a built-in keeps JavaScript's rule, so ```Math.max(...{})``` stays a TypeError there. See [arguments by name from plain code](plain-code.md#can-plain-code-pass-arguments-by-name).

TODO: Syntax for adding parameters using spread?

```js
interface Config {
  name: string,
  min: uint32,
  max: uint32
}

function f(...{ ...Config }) {
  console.log(name, min, max);
}
```

TODO: Does this work with intersection and union types?

```js
type FloatType = { type: 'float', min: float32, max: float32 };
type IntType = { type: 'int', min: int32, max: int32 };
type Shared = { label: string };
type Mixed = (FloatType & Shared) | (IntType & Shared);
function f(...mixed: [].<Mixed>) {
  for (const item of mixed) {
    match (item.type) {
      when 'float': { /* float handling */ }
      when 'int': { /* integer handling */ }
    }
  }
}
```

### Rest Parameters

For an owned `[].<T>`, signature help can show `...items: [].<T>` for `push`, `unshift` and the items after `splice`'s first two parameters. These intrinsics use the same item conversions as a declared parameter once their [destination types are established](array-numeric-arguments.md#when-are-insertion-arguments-checked). They need no observable rest binding. Show the individual position types for a known tuple insertion and flag a dependent ordered pattern as checked at the write. Keep the ordinary omission and coercion rules for indices and counts.

An annotated rest denotes its collected array or tuple in a function type, interface call or method signature, and abstract method, just as in a concrete function. Aliases and unnamed parameters follow the same rule. A generic rest parameter needs an array-or-tuple bound; declaring a signature without an implementation does not exempt it. Reference-rest escape restrictions remain unchanged.

An unannotated rest parameter adopts the type of the argument sequence it collects from its contextual signature. It retains an array element type or a tuple's positional types and extent, so `(...xs: [].<uint8>) => void` gives the body an array of `uint8`, and a fixed `(x: uint8, y: string) => void` context gives `(...xs)` a corresponding tuple. The checker and the function value use the same effective argument contracts. This is parameter collection; it needs no assumption about an array's replaceable iterator and does not relax reference-rest restrictions.

```js
function f(a: string, ...args: [].<uint32>) {}
f('a', 0, 1, 2, 3);
```
Rest parameters are valid for signatures. An unnamed parameter is written as its type, so an unnamed rest parameter is ```...``` followed by its type:
```js
let a: (...[].<uint8>) => void = (...xs: [].<uint8>) => {};
let b: (...args: [].<uint8>) => void = a;
```
Multiple rest parameters can be used:
```js
function f(a: string, ...args: [].<uint32>, ...args2: [].<string>, callback: () => void) {}
f('a', 0, 1, 2, 'a', 'b', () => {});
```
An untyped rest needs no precedence rule of its own; it collects anything, and the typed parameters around it are what bound it:
```js
function f(...args1, callback1: () => void, ...args2, callback2: () => void) {}
f('a', 1, 1.0, () => {}, 'b', 2, 2.0, () => {});
```
Adjacent rests must both have annotations resolving to array or tuple types. A missing annotation in an adjacent pair is a Syntax Error; an element type that resolves to `any` on either side is a type error, including through an alias or a substituted type parameter. Equal constrained element types are allowed and use the greedy assignment described below. Reference arguments keep their locations and reference markers throughout this assignment.

Variadic *generic* parameters collect their arguments by these same rules — the element type ends a run, assignment is greedy with give-back, names override — stated in [generics](generics.md#variadic-generic-parameters).
Rest array destructuring:
```js
function f(...[a: uint8, b: uint8, c: uint8]) {
  return a + b + c;
}
```

A parameter list is a pattern over the arguments - a plain parameter is one argument of its type, an optional one is one or none, a rest is any number of them - and a call is bound by matching left to right, each parameter taking as many arguments as it can and giving them back one at a time until the parameters after it can be satisfied. That is the whole rule, and the type of each parameter is what decides where one run ends and the next begins. The match is greedy from the left, so the binding is determined rather than a choice among several.
```js
function f(...a: [].<uint32>, ...b: [].<uint32>, c: uint32): void {}
f(0, 1, 2); // a: [0, 1], b: [], c: 2 - a took all three, gave back for c, then b gave back too
f(a: 0, 1, 2, b: 3, 4, 5, 6); // a: [0, 1, 2], b: [3, 4, 5], c: 6 - a name starts a run
```
The behavior can create confusing signatures. While these are allowed, they aren't recommended: two rests of the same element type read as one, and it is the parameter after them that says where they split.

### Typed Promises

A proved intrinsic typed Promise construction checks executor callability independently of inline-function recognition. A known scalar executor is an early error when construction participates through its type arguments or the executor's annotation. An unknown executor stays dynamic; an untyped `new Promise(1)` retains its ordinary runtime exception. Constructor shadows and replacements use their own contracts.

For an established intrinsic `Promise.<R, E>` construction, the executor's parameters receive the resolving and rejecting function contracts. Known incompatible direct values and explicit executor parameter types are early errors, including in unused bodies. The resolver accepts direct `R` values and Promise/thenable assimilation; `void` admits resolution without a value. An unknown assimilation result remains checked at runtime. Constructor shadowing and replacement preserve the selected constructor's own contract; checking never invokes the executor or a thenable.

An explicitly typed intrinsic construction records its types before its executor runs. After assimilation, the fulfillment value crosses the `R` boundary; an application rejection crosses the `E` boundary. A failed boundary rejects with its exception, without recursively converting that exception to `E`. Existing intrinsic Promise failures retain ordinary rejection behavior. Single settlement, scheduling and reference liveness are unchanged. Reflection retains the completed constructor type arguments.

Omitted type arguments are completed before any type judgment: `Promise.<T>` is `Promise.<T, any>`, and bare `Promise` is `Promise.<any, any>`. Await inference, callback checking, identity and assignability all use that completed type.

Typed promises use a generic syntax where the resolve and reject type default to any.

```js
// Intrinsic declaration signature: Promise<R: type = any, E: type = any>
```

```js
const a = new Promise.<uint8, Error>((resolve, reject) => {
  resolve(0); // or throw new Error();
});
```
To keep things consistent, the async version has the same return type.
```js
async function f(): Promise.<uint8, Error> {
  return 0;
}
```
If a Promise never throws anything then the following can be used:

```js
async function f(): Promise.<uint8, undefined> {
  return 0;
}
```

The annotation on an `async` function must BE a promise type. Unlike a generator's, it is not shorthand: `function* f(): int32` fills the rest with `void`, which says truly that the generator yields and does not return, and there is no equally supportable filler for a reject type &mdash; a promise that never rejects is a claim no body can support. So `async function f(): uint8` is a Syntax Error, and the message names `Promise.<uint8, E>`.

`await` unwraps the fulfillment type. Awaiting `Promise.<uint8, Error>` yields a `uint8`, and the rejection type feeds the typed catch clauses described in [error handling](errorhandling.md). The [Promise combinators](standardlibrary.md#promise-statics) accept plain values alongside promises. For a tuple, `all` preserves the fulfillment types in order and `allSettled` preserves each position's fulfillment and rejection types in a result record. The single winners of `race` and `any` use the union of possible fulfillments. By convention an `undefined` rejection type describes no application rejection and a `void` fulfillment type describes completion without a value. Exceptions from iteration or a type boundary may still reject the result.

At an explicit `await`, or at a value's implicit assimilation by an async function return (including a concise async arrow), an async-generator return, or a plain async-generator yield, a participating operand whose selected callable `then` cannot accept the two resolving callbacks is an early type error. The callbacks are ordinary function values, passed by value; a required reference parameter, an incompatible scalar parameter, or an unsatisfied required slot can prove failure. Rest, optional and default parameters use the actual two-argument mapping. Every possible selected signature must fail: an unknown callback contract, generic or viable alternative prevents rejection. A non-callable `then` is a valid ordinary value to await, and a called method's normal result is ignored rather than treated as the awaited result. The intrinsic Promise path is preserved. Promise-returning `then` and `catch` handlers contribute their assimilated fulfillment type to the next handler; see [promise-handler-results.md](promise-handler-results.md). Apply the query only to the value entering that consumer: a synchronous return/yield does not assimilate it, and an async `yield*` does not assimilate its raw iterable as a yielded value. Nested bodies use their own async context. This query neither executes the method nor infers arbitrary thenable results, and changes no promise scheduling, reference decay or liveness rule.

Right now there's no check except the runtime check when a function actually throws to validate the exception types. It is feasible however that the immediate async function scope could be checked to match the type and generate a TypeError if one is found even for codepaths that can't resolve. This is stuff one's IDE might flag.

#### Overloading Async Functions and Typed Promises

While ```async``` functions and synchronous functions can overload the same name, they must have unique signatures.

```js
async function f(): Promise.<any, Error> {}
/* function f(): Promise.<any, Error> { // TypeError: A function with that signature already exists
    return new Promise.<any, Error>((resolve, reject) => {});
} */
await f();
```

Refer to the [error handling](errorhandling.md) extension on how different exception types are explicitly captured.

For primitive strings, a reached write to `length`, or deletion of `length`, is an early type error. An established in-range character property has the same protection, using UTF-16 extent. A skipped logical-assignment store is preserved. This rule follows fixed own descriptors; it does not ban every primitive property write, inherited setter, boxed lookalike or configurable member.

### Typed Iteration and Generators

A `for...of` binding and its uses in the body retain the declared yielded type of a structural iterable. The static iteration contribution supplies this type; indexed storage supplies it without proof, since an iterator can be replaced. Incompatible annotated bindings are early errors without executing iterator hooks. So is iterating an instance of a typed class that declares no ```[Symbol.iterator]```, since [its instances are sealed](absent-protocol-hooks.md) and cannot be given one.

Structural `yield*` carries two distinct contributions: values of non-completed steps reach the yield contract, while terminal values type the delegation expression. A done-only iterator contributes no yield. Real async iteration awaits the step result, and the typed async generator separately assimilates its outgoing yielded value; async-from-sync adaptation assimilates both yielded and terminal values. A terminal string is an error when the delegation result reaches a `uint8` destination, not merely when the result is discarded. Unknown selections, overloads or result properties stay conservative, and this projection does not infer arbitrary later resume/throw/return behavior.

Synchronous `yield*` has a bounded resume-forwarding check in addition to its yield and return checks. When direct local, parameterless generators have an immediate delegated literal yield, a fresh top-level immutable generator local resumed twice can establish the later forwarding boundary. With proven intrinsic iterator/next identities and no unknown effects or escapes, the enclosing input contract must be assignable to the delegated input contract. Whole-generator invariance is not the comparison. Uncalled bodies cannot assume the protocol will remain intrinsic; immediate completion, replacement, unknown completion or inputs, and `any` retain runtime handling. No callback or getter is executed by this proof, which does not cover async or throw/return forwarding and removes no suspension or reference-liveness checks.


A direct `yield` used as a condition is checked using its normal resumption type, and `yield*` using the selected protocol's established terminal result. Naming the result in a temporary does not change that judgment. Yielded element types are not terminal result types. Throws and external return requests remain separate completion paths, and suspension carries no arbitrary place fact or reference-liveness guarantee.

A generator annotates its yield type directly; the full generic form names the yield, return, and next types.

```js
function* f(): int32 { // shorthand for Generator.<int32, void, void>
  yield 1;
  yield 2;
  // return 1;  // TypeError: the shorthand's R is void, so this generator
  //            // returns nothing. Write Generator.<int32, R, N> to type a return.
}

function* g(): Generator.<int32, string, boolean> {
  const again: boolean = yield 0; // a yield expression evaluates to the next() argument type
  return 'done';
}
const it = g();
it.next(true); // { value, done } with value: int32 until done, then string | undefined
```

The shorthand reads an annotation. A generator that writes none and sits where an iteration protocol is asked for takes that protocol's element, completion and input:

```js
function sum(x: Iterable.<uint8>): uint8 { let t: uint8 = 0; for (const v of x) t += v; return t; }
sum({ *[Symbol.iterator]() { yield 1; yield 2; } });      // a generator of uint8: 3
// sum({ *[Symbol.iterator]() { yield 's'; } });          // TypeError: 's' is not a uint8
function* g(): Iterator.<uint8> { /* ... */ }             // by the shorthand: a generator whose elements are iterators
```

A generator that writes none anywhere else has the types that its body shows. What it yields and returns is inferred where the body says it. What a caller sends is an input, which is never inferred, so any value can be sent:

```js
function* echo() { const x = yield; return x; }
const it = echo();
it.next();
it.next(5);                               // { value: 5, done: true }

function* count(n: uint8) { yield n; }
const h: Generator.<uint8> = count(1);    // the known part fits, and the unknown ones fit everything
// const s: Generator.<string> = count(1); // TypeError: it yields a uint8
// const n: number = echo();               // TypeError: a generator is no number
```

A generator supplies an iterable element view. Its operation results also include ordinary exhaustion: `Generator.<Y,R,N>` keeps its body R and reads completed values as `IteratorCompletionValue(R) | undefined`. Structural iterator conformance follows those method signatures; a string body completion needs an exhaustion-aware `Iterator<Y,string|undefined,N>` view. See [generator-lifecycle.md](generator-lifecycle.md). Synchronous external return requests admit optional R before resumption and preserve completion provenance through cleanup; see [generator-return-admission.md](generator-return-admission.md). Async requests admit resolved values at native queue/await stages; their raw input also accepts Promises and callable thenables. See [async-generator-return-admission.md](async-generator-return-admission.md).

```next``` takes the generator's next type and returns an iterator result:

```js
// Specification notation, not additional source-level type operators:
// GeneratorResult<Y,R> = {done:false,value:Y}
//                    | {done:true,value:GeneratorCompletionValue(R)}
// next(value?: N), return(value?: R), and throw(exception?: any)
// all return this result. The self-iteration hook returns Generator<Y,R,N>.
```

Testing ```done``` narrows ```value```: it's ```Y``` where ```done``` is false and ```R``` where it's true. This narrowing is a rule about the built-in iterator result, not a general facility for discriminating a record by one of its fields. When ```R``` is ```void``` there's no union to narrow and ```value``` is simply ```Y```, which is why a generator used as a token stream reads cleanly:

```js
function* tokenize(source: string): Token {} // Generator.<Token, void, void>
const tokens = tokenize(source);
const current: Token = tokens.next().value; // No narrowing needed

const it = g(); // Generator.<int32, string, boolean>
const result = it.next(true);
if (result.done) {
  result.value; // string
} else {
  result.value; // int32
}
```

```for...of``` binds only ```Y```, since it stops when ```done``` is true.

The loop variable of ```for...of``` infers from the ```Iterable.<T>``` the subject satisfies, and can be annotated to assert it:

```js
for (const a: int32 of f()) {}
```

#### The Iteration Operator

A class can define synchronous iteration with `*operator...()`. An object literal uses the generator method `*[Symbol.iterator]()`.

<!-- run -->
```js
const source = {
  *[Symbol.iterator]() { yield 1; yield 2; },
  async *[Symbol.asyncIterator]() { yield 3; }
};
if ([...source].join() !== "1,2") throw new Error();
const stream = source[Symbol.asyncIterator]();
if (stream[Symbol.asyncIterator]() !== stream) throw new Error();
```

An array spread with a known element type can request a yield type. A synchronous `for...of` declaration can do the same with an explicit annotation or a fixed list of individually annotated names.

<!-- run -->
```js
class Grid {
  *operator...(): int32 {
    yield* [1, 2, 3];
  }
  *operator...(): [int32, int32] {
    yield* [[0, 1], [1, 2], [2, 3]];
  }
}
const g = new Grid();
const values: [].<int32> = [...g];
const pairs: [].<[int32, int32]> = [...g];
let sum = 0;
for (const [x: int32, y: int32] of g) {
  sum += Number(x) + Number(y);
}
if (values.join() !== "1,2,3" || pairs.length !== 3 || sum !== 9) throw new Error();
```

The expected type filters the declared yields before any generator runs. An overloaded family with zero matches or multiple equally good matches throws `TypeError`. No element is sampled to choose a body. An untyped use such as `[...g]`, an `any` destination and a manual `g[Symbol.iterator]()` call all use the first declaration.

Iteration still reads `Symbol.iterator` once. Replacing that property with an ordinary method replaces the whole family. A single operator needs no selection. Each yielded value crosses its declared yield boundary, and each consumer still checks what it receives. A `ref` loop requires actual array or SoA storage.

Value spreads in calls and array literals follow the selected iteration protocol. Their static element type comes from the iterator's declared yield contract, where that contract is known. A yield type does not promise a count. Exact argument positions and arity are available only when the protocol also guarantees an ordered sequence, as iteration of an immutable tuple `Composite` does.

A built-in iterable is taken to give what it holds. `[...ids]` is a `[].<uint32>` for a `Set.<uint32>`, and so are the names of a pattern typed, as in `for (const [key, value] of map)`. That proves nothing, and it doesn't count in a file that replaces an iterator ([Spreads and array patterns](spreads-and-patterns.md)). Replacing the iterator can change the yielded types and count while leaving every stored element alone:

```js
let xs: [string] = ["stored"];
xs[Symbol.iterator] = function*(): uint8 { yield 1; yield 2; };
let ys: [uint8, uint8] = [...xs];
```

A single trailing positional spread can prove a fixed parameter list impossible without promising a count. For a required value parameter that no other argument can fill, reject the call when both omission (`undefined`) and every possible yielded value fail its boundary. Apply the ordinary implicit-conversion rules. A default, optional parameter, admitted `undefined`, viable overload or unknown contribution prevents this proof; rest layouts, named arguments and multiple unresolved spreads keep their separate mapping rules. This includes constructors and `super`.

Calls, tuple targets, array targets, and array-literal inference use the same iteration contribution. Unknown iterator behavior or count leaves the affected checks to runtime; it does not erase facts about elements before the spread. This preserves custom iterators and their effects. Reference iteration remains the explicitly index-based operation described in [references and borrowing](references.md).

For the built-in typed arrays, ```for...of``` with the default iterator is specified to be observably equivalent to an index loop: the ```{ value, done }``` result object exists only where a program can see it, in a manual ```next()``` call or through a patched protocol, so ordinary iteration over a ```[].<float32>``` allocates nothing. A user-defined ```*operator...()``` yields values, not references - Rust's ```iter_mut``` has no counterpart here, because a reference cannot be stored in the iterator result it would pass through - so mutating in place across one array uses ```ref``` iteration and across several uses the ```ref``` callback idiom, both in the [references and borrowing](references.md) extension.

#### Async Iteration

Use an async generator with an `AsyncGenerator.<Y, R, N>` result. An async iterable defines an `[Symbol.asyncIterator]` method.

```js
async function* f(): AsyncGenerator.<uint8, void, void> {
  yield 0;
}
for await (const a: uint8 of f()) {}
```

The async protocols mirror the synchronous ones, with the result wrapped:

```js
interface AsyncIterator<T: type, R: type = void, N: type = void> {
  next(value?: N): Promise.<IteratorResult.<T, R>, any>;
}
interface AsyncIterable<T: type> {
  [Symbol.asyncIterator](): AsyncIterator.<T>;
}
interface AsyncIterableIterator<T: type, R: type = void, N: type = void> extends AsyncIterable.<T>, AsyncIterator.<T, R, N> {}
```

An `AsyncGenerator.<Y,R,N>` uses the same exhaustion-aware operation result, wrapped in a Promise, and preserves Y/R/N through its self-iteration hook. Its structural conformance follows those signatures. ```AsyncIterator``` becomes a class when the async iterator helpers proposal advances, and needs no change here when it does.

#### The Iteration Types

An effective declared iterator hook can establish an early error even when the containing function is never called. For example, `function f(o: { [Symbol.iterator]: uint8 }) { for (const x of o) {} }` is rejected because the selected hook cannot be called. The same rule applies to array spreads, array patterns and `yield*`, and to asynchronous consumers using their selected protocol. Inherited and specialized member types contribute, using the actual well-known symbol identity.

Async selection preserves fallback: a nullish `Symbol.asyncIterator` selects the synchronous protocol, while a present numeric async hook fails without trying it. Optional and union hooks are rejected only when every possible selected path is known invalid. An undeclared hook on an open object, an unrelated symbol or a symbol index signature alone does not prove failure. An open object-shaped hook might itself be callable. No getter or iterator is run during checking. Named argument spreading and index-based reference iteration keep their separate rules.

A synchronous iterator result is excluded as terminal only when `done` is required and established truthy. `done?: true` can be absent, so its `value` remains a possible yielded value. Preserve that contribution in loops, spreads and array patterns; the same presence distinction governs async and delegated iteration.

The proof can follow callable contracts through acquisition and stepping. A known non-object hook result fails acquisition. A consumer that requests a step also fails when `next` is known non-callable or its result is known non-object. `const [] = source` still acquires an iterator but never calls `next`; a nonempty pattern, elision or rest does request a step. A step result of `{}` is an Object and remains valid; the early check does not require a complete `IteratorResult` interface or boolean `done`.

For a real async iterator the step result is awaited before the Object check. The entry-hook result is never awaited. Synchronous fallback checks the raw synchronous step result as an Object and awaits its yielded value, not the step object. Unknown returns, open members and unresolved overload results do not prove failure; a union is rejected only when every selected path fails a reached stage. The check evaluates no getters or protocol methods and changes no closing or liveness obligations.

The bounded `then` argument proof also applies at those actual await stages: a real async `next` result (including initial async `yield*` forwarding), a reached real async `return` result under the closing rule below, and the synchronous step's effective `value` during async-from-sync adaptation, even when `done` is true. Combine argument, assimilation and Object-result failures within each selected alternative before requiring every alternative to fail. A real async iterator's step `value` is not separately awaited by `for await`, and neither the entry-hook result nor the raw synchronous step is assimilated. Non-callable `then`, intrinsic Promise paths, unknown contracts and viable alternatives retain their existing treatment; arbitrary later delegation requests remain dynamic.

A typed async generator additionally awaits an Object value entering its enforced yielded-value boundary before checking `Y`, including a value forwarded by `yield*`. This boundary exists when the runtime resolves a declared, contextual or published return contract to a generator yield type; an unresolved return parameter supplies no such contract. For a concrete known boundary, a real async iterator's valid first step with `done: false` reaches this check. An effective `value` whose selected `then` contracts all reject the resolving callbacks is therefore an early type error. Unknown `done`, a possible completed step, unknown value contracts or a viable assimilation path prevent that bounded proof. This does not add an await to untyped delegation or to a real async `for await` step's value, nor change later delegation requests, scheduling or reference liveness.

Closing has its own negative proof, applied only when the consumer is known to reach a close whose failure is not suppressed by an incoming throw completion. An empty array binding or assignment pattern acquires and closes without calling `next`; a known non-nullish non-callable `return`, or a close method whose result is known non-Object, is an early error there. A definitely-yielding first step followed immediately by `break` supplies another bounded close edge. A possibly exhausted iterator, unresolved control flow, or an existing throw that wins over the close failure does not. Nullish `return` remains a no-op. Synchronous close checks the raw result (a Promise is an Object); actual async close checks the awaited result. Unresolved async-from-sync adapter paths remain dynamic. No cleanup method runs during checking, and accepted programs retain cleanup effects, exception precedence and reference liveness.

Each reached iterator call also checks its actual argument boundary. Entry hooks, ordinary consumer steps and iterator closing receive no arguments; initial `yield*` forwarding supplies one `undefined`. A method requiring `number` cannot accept either, even if its declared result is a valid Object. Defaults, optional parameters, implicit conversions, reference markers and rest distribution follow the ordinary parameter-boundary rules; this is not a requirement to spell one canonical iterator signature. Empty patterns skip `next`, exhaustion skips closing, and a throw that takes precedence still masks a closing failure. Use the established async/sync forwarding path and defer unknown later resume arguments. Named argument spread and index-based reference iteration are unaffected.

Implicit protocol calls also check the actual receiver against a signature's explicit `thisType`. Disposal uses the resource, iterator entry uses the iterable, stepping and closing use the iterator, primitive conversion uses the original object, and promise assimilation uses the thenable. Combine receiver, argument and result failures within each candidate signature. A viable or unknown alternative prevents an all-invalid proof. Ordinary method receiver markers, optional paths, closing precedence and reference liveness retain their existing meaning; checking invokes no hook.

For `for await`, a real async iterator contributes the `value` of its awaited `next()` result without separately awaiting that value. The async-from-sync fallback awaits the synchronous contribution. This distinction types both explicit loop heads and inferred body bindings: `AsyncIterable.<string>` cannot feed a `uint8` binding, while a real async iterator returning a Promise-valued `value` leaves that value a Promise. Optional hooks and unions combine the reachable contributions conservatively; done-only paths yield nothing and unknown paths remain unknown. No exact iteration count follows from mutable indexed storage.


The protocols are interfaces, so a value satisfies them by having the members. This is not a stylistic choice: ```for...of``` asks whether ```[Symbol.iterator]``` is callable and never asks what a value declared, so a type that refused a hand-written iterator would describe a language this is not.

```js
// Built-in result shape, using specification notation for the completed value:
// IteratorResult<T,R> = { value:T; done:false } | { value:IteratorCompletionValue(R); done:true }

interface Iterator<T: type, R: type = void, N: type = void> {
  next(value?: N): IteratorResult.<T, R>;
  return?(value?: R): IteratorResult.<T, R>;
  throw?(e?: any): IteratorResult.<T, R>;
}
interface Iterable<T: type, R: type = void, N: type = void> {
  [Symbol.iterator](): Iterator.<T, R, N>;
}
interface IterableIterator<T: type, R: type = void, N: type = void> extends Iterable.<T, R, N>, Iterator.<T, R, N> {
  [Symbol.iterator](): Iterator.<T, R, N>;
}
```

A bare argument is the element type, as it is for a generator: `Iterator.<uint8>` is `Iterator.<uint8,void,void>`. Both families default R and N to void. A generator's more precise operation result includes ordinary exhaustion; equal defaults do not imply that every explicit R supplies the same structural result in both families.

```Iterator``` is also a class - the one iterator helpers put ```map```, ```filter```, and ```take``` on - and it declares that it implements ```IterableIterator```. A class that declares an interface is checked once at its declaration and by brand afterwards, so the common path costs a prototype check and only a hand-written object pays a member walk.

An argument of ```any``` asks nothing of its position, so ```Iterable.<any>``` - which is what the bare name ```Iterable``` means in an annotation - is every iterable, whatever its element.

A built-in declares its protocols too, and that is what ranks it: called with a ```Set```, an overload on ```Iterable.<T>``` is chosen over one on an interface that merely has the same members. An array, a tuple and a string are not classes; each is an ```Iterable``` of its element by rule, a string's element being a ```string```. A built-in is still compared with a protocol application through its members and not by its arguments, because what its operations return can be more precise than any one application says: a generator's ```next``` also returns the result of running off the end, so a ```Generator.<uint8, string, void>``` is an ```Iterator.<uint8, string | undefined, void>``` and is not an ```Iterator.<uint8, string, void>```.

```js
class Cursor implements Iterator.<uint8> {   // checked here, by brand at every use
  next(): IteratorResult.<uint8, void> { … }
}
function drain(it: Iterator.<uint8>): void {}
drain(new Cursor());
drain({ next: () => ({ value: 1, done: false }) });   // also fine: it has the members
```

Both are an ```Iterator``` by one rule. ```next``` is declared as a method, and a method member is satisfied by a method or by a function that declares no receiver. A method is only ever reached through an object that has it, so a receiver is always supplied, and a function that declares none does not read it. What stays refused is the other direction: a method taken off its object and called without one.

```js
function f(it: Iterator.<uint8>) {
  const n = it.next;
  n();              // TypeError: next is a method, and no receiver is supplied
  it.next();        // fine
}
interface Bus { on(name: string): void; }
const a: Bus = { on(name: string): void {} };          // a method
const b: Bus = { on: (name: string): void => {} };     // a function that declares no receiver: also the member
const g: (this: Bus) => void = () => {};               // TypeError: an explicit this type is met only by a signature that declares one
```

| What may be a method member | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| The protocols' members are plain functions, and a class cannot implement a protocol | ```class Cursor implements Iterator.<uint8>``` is refused | None: every language below lets a class implement its iteration protocol | None | Sound only because the class is forbidden | Rejected |
| The protocols' members are plain functions, and a class method may be one by a rule for protocols alone | Both examples work; an interface the reader declares cannot behave the same | None | None | ```const n = it.next; n()``` type-checks and throws inside a class's method | Rejected |
| Only a method is a method member | ```{ next: () => … }``` must be written ```{ next() { … } }``` | Rust satisfies a trait method only by an ```impl```, and a closure reaches ```Iterator``` through ```std::iter::from_fn```. Go has ```http.HandlerFunc```. Close, and it shows the cost: an adapter for each protocol | None | Sound | Rejected: it refuses a value that has the member and can be called through it |
| A method member is a method or a function that declares no receiver | Both examples work, for the protocols and for any interface; the detached call is refused | Java and Kotlin: a lambda implements the one method of a functional interface, and its ```this``` is lexical as an arrow's is. TypeScript accepts a function wherever a method is declared | None at a call | Sound: a receiver is always supplied to a method, and a function that declares none does not read it | **Chosen** |
| The same, and such a function also meets an explicit ```this``` type | The widest | TypeScript | The same | Sound, and it stops reporting an arrow written where a ```this``` was promised to its body, which is almost always a mistake | Rejected |

```IteratorResult``` is a discriminated union over a boolean literal, so reading one is an ordinary exhaustive ```match``` and the two ```value``` types are separate:

```js
match (it.next()) {
  when { done: false, let value }: use(value);      // value: uint8
  when { done: true, let value }: finish(value);    // value: any for discarded R=void
}
```

The completed arm uses `IteratorCompletionValue(R)`: `any` for a discarded `void` completion, otherwise the established R. Explicit `undefined` stays precise; a direct read can be gradual when R is `void`, while narrowing to `done === false` recovers T. Input contracts and the generator body's written return obligation remain separate. See [iterator-completion.md](iterator-completion.md) for the rule, generic substitution and rejected alternatives.

There are no per-collection iterator types. TypeScript has ```ArrayIterator```, ```MapIterator```, and ```SetIterator``` because it needs somewhere to put a narrower return type; the shorthand carries that here, so the family stays at three.

An iterator gives out its elements and its completion, and takes in what `next` is given. The types say so: `Y` and `R` are covariant and `N` is contravariant, for the protocols and for `Generator` alike, and the element of an `Iterable` is covariant:

```js
class Shape { }
class Circle extends Shape { }
function draw(xs: Iterable.<Shape>): void { }

const circles: [].<Circle> = [new Circle()];
draw(circles);                      // an array, a Set, a Span and a Generator of circles
draw(new Set.<Circle>(circles));
// const shapes: [].<Shape> = circles;   // TypeError: an array is written through, so it stays invariant
```

C# and Kotlin declare the same for these types. Rust has no subclasses, so an `Iterator<Item = T>` matches exactly there. A completion of `void` is one that nobody uses, so a generator that returns something fits where nothing is asked of its completion.

#### Iterator Helpers

The helper methods flow element types through their callbacks, so fully typed chains need no annotations and can be fused by the engine:

```js
function* f(): int32 { yield* [1, 2, 3]; }
const a: [].<int32> = f().map(x => x * 2).filter(x => x > 2).toArray();
```

Each step names a type now that the family exists: ```f()``` is a ```Generator.<int32, void, void>```, which satisfies ```IterableIterator<int32>```; ```map``` gives an ```Iterator.<int32>``` with ```x``` inferred as ```int32```; ```filter``` keeps it; and ```toArray``` leaves the family for ```[].<int32>```.

### Explicit Resource Management

```using``` and ```await using``` declarations accept the same annotations as ```const```, and so does the head of a loop over resources. The well-known disposal symbols have typed signatures, and a typed class participates by declaring them:

```js
interface Disposable {
  [Symbol.dispose](): void;
}
interface AsyncDisposable {
  [Symbol.asyncDispose](): Promise.<void, any>;
}

class File {
  [Symbol.dispose](): void {
    // close the handle
  }
}

{
  using f: File = open();
} // f[Symbol.dispose]() ran here

await using c: Connection = await connect();

for (using f: File of openAll()) {
  // each file is closed where its step ends
}
```

A ```using``` declaration is a compile-time TypeError when its resource type proves that acquiring a disposable resource cannot succeed. This includes a non-nullish primitive type and an object or class with a declared non-callable ```[Symbol.dispose]``` member, such as ```{ [Symbol.dispose]: uint8 }```. The check includes inherited members at their actual generic specialization and uses a getter's declared result without executing it. A typed class that neither declares nor inherits the member is refused too, its instances being sealed without it.

The synchronous disposal call supplies no arguments. A known callable member is also rejected when every signature rejects that empty argument list, including a required parameter that cannot accept `undefined`. Defaults, optional parameters, admitted `undefined`, empty-compatible rests and a viable overload prevent that proof. The normal return value is ignored. This rule concerns the disposal call as well as acquisition, and applies before an unused body runs.

An explicit annotation supplies that resource type after the initializer crosses its boundary. Without an annotation, a participating initializer's known type supplies the same acquisition and disposal-call proof: `function f(r: { [Symbol.dispose]: uint8 }) { using held = r; }` is rejected without repeating the annotation on `held`. This query installs no declared storage type on the binding. Explicit `any` and broad annotations retain their boundaries, and plain untyped initializers remain dynamic. Each initializer is checked in declaration order; cleanup order, suppressed errors and reference liveness are unchanged.

An open object type, ```any```, or an unknown disposal member retains runtime protocol discovery; a type need not list every capability of its values. ```null``` and ```undefined``` remain valid no-op resources. A union is rejected by this check only when every alternative is known to fail, so a nullish alternative, a callable alternative not proved to reject the empty argument list, or an unknown alternative retains the runtime check. A statically callable member permits devirtualization only where the usual method-stability conditions also hold; the annotation does not remove disposal, mutable lookup, or reference-liveness obligations.

For ```await using``` the same check follows the member that the language selects. It reads ```[Symbol.asyncDispose]``` first, and ```[Symbol.dispose]``` where that member is absent, ```null``` or ```undefined```. So a class that declares only ```[Symbol.dispose]()``` can be used with both, one that declares only ```async [Symbol.asyncDispose]()``` needs ```await using```, and ```{ [Symbol.asyncDispose]: uint8 }``` is refused whatever its ```[Symbol.dispose]``` is. An annotation is no reason to leave out the initializer: ```using f: File | null;``` is a Syntax Error, since there would be nothing to dispose.

Disposal can run any code. So after the block that holds a ```using```, and after each step of such a loop, what a test showed about a variable that other code can store to is checked again, as after a call of a function that isn't known.

### Object Typing

A function type is a subtype of the empty object type `{}`: every callable value is an Object, and the empty contract asks for no members. This does not make `{}` callable or establish any named property or index signature from a function signature. Function and object types remain distinct for identity and reflection. For example, `const value: {} = (x: uint8): uint8 => x;` is valid, while calling `value` still requires an established callable contract or a dynamic boundary such as `any`.

`readonly` applies to named properties. A `readonly` index signature is unsupported syntax and is rejected rather than silently becoming writable. A property actually named `readonly` remains legal.

Computed names of object methods/accessors and class methods/fields are checked as expressions in their enclosing evaluation scope, before entering the member's parameters, body, or instance/static `this` scope. This includes generator and async methods. Class self-name and generic scopes still apply. Existing call, property-key conversion, assignment and reference rules apply inside each name, even in an unused body. Checking does not evaluate the key or change its runtime evaluation count.

An explicitly typed own property checks its initializer at that definition: `{ (x: uint8): "s" }` is an early type error, even in an unused function or a discarded literal. A later overwrite does not erase the earlier boundary. The member annotation supplies contextual literal and metadata processing independently of the outer object's type, including inside `Composite(...)`. Correct decimal and rational literals retain their representation-sensitive context. Unknown values are checked at runtime; computed keys and initializers execute once in their ordinary order.

When an expected object type has several index signatures admitting one fresh property's known key, that property must satisfy their conjunction with one produced representation. `{ [a: string]: uint8; [b: string]: string }` accepts `{}` but rejects `{ x: 1 }`. Compatible overlaps remain useful; named properties keep their own contracts. Checking also applies to established shorthand, method and final spread contributions. It does not convert one property separately into conflicting numeric representations, and unknown contributions retain runtime checks.

A read through a known symbol key retains the declared member's type, including optionality, inherited members and generic substitutions. For example, `function f(o: { [Symbol.dispose]: uint8 }) { o[Symbol.dispose](); }` is an early type error even if `f` is never called. A callable symbol member instead supplies its parameter and return types. Symbol identities are resolved in their lexical scope; unknown keys and undeclared members stay dynamic, and an array's symbol property is not its element type.

Syntax:

```js
let o = { (a: uint8): 1 };
```
This syntax is used because like destructuring the grammar cannot differentiate the multiple cases where types are included or excluded resulting in an ambiguous grammar. The parenthesis cleanly solves this.

<!-- run -->
```js
const a = [1, 2];
const existing = { (a: [].<uint8>): a };
const fresh = { (a: [].<uint8>): [] };
if (existing.a.join() !== "1,2" || fresh.a.length !== 0) throw new Error();
if (Reflect.typeOf(existing.a[0]) !== uint8) throw new Error();
```

This syntax works with any arrays:

```js
let o = { a: [] }; // Normal array syntax works as expected
let o = { (a: []): [] }; // With typing this is identical to the above
```

```Object.defineProperty``` and ```Object.defineProperties``` have a ```type``` key in the descriptor that accepts a type or string representing a type:

```js
Object.defineProperty(o, 'a', { type: uint8 }); // using the type
Object.defineProperty(o, 'b', { type: 'uint8' }); // using a string representing the type
```

```js
Object.defineProperties(o, {
  'a': {
    type: uint8,
    value: 0,
    writable: true
  },
  'b': {
    type: string,
    value: 'a',
    writable: true
  }
});
```

The type information is also available in the property descriptor accessed with ```Object.getOwnPropertyDescriptor``` or ```Object.getOwnPropertyDescriptors```:

```js
const o = { (a: uint8): 0 };
const descriptor = Object.getOwnPropertyDescriptor(o, 'a');
descriptor.type; // uint8

const descriptors = Object.getOwnPropertyDescriptors(o);
descriptors.a.type; // uint8
```

Note that the ```type``` key in the descriptor is the actual type and not a string.

This is the own property's declared storage type, including an explicitly declared any; it is not inferred from the current value. Reflect.getOwnPropertyDescriptor preserves the same metadata. The returned descriptor is a fresh ordinary object: editing its value or type field does not alter the source property, while referenced field values retain their identity. Passing the descriptor to another definition applies that definition's existing admission and conversion rules. Descriptor observation does not invoke the described getter or grant reference authority. See [descriptor observation and typed metadata](descriptor-observation-effects.md).

The key ```value``` for a property with a numeric type defined in this spec defaults to 0. This modifies the behavior that currently says that ```value``` is defaulted to undefined. It will still be undefined if no ```type``` is set in the descriptor. The SIMD types also default to 0 and string defaults to an empty string.

### Class: Value Type and Reference Type Behavior

Any class where at least one public or private field is typed is automatically sealed. (As if Object.seal was called on it, so ```Object.isSealed``` of an instance is true and no field can be deleted or redefined, though each can be written.) A frozen Object prototype is used as well preventing any modification except writing to fields.

A store to a member such a class does not declare is an error where it is written, whatever the receiver is. The receiver's static type decides, so a member that only a subclass declares is stored to through a receiver narrowed to that subclass:

```js
class Counter { count: uint32 = 0; }
class Tally extends Counter { label: string = ''; }

function reset(c: Counter) {
  c.count = 0;
  // c.cnt = 0;        // TypeError: "cnt" is not a member of "Counter"
  // c.label = 'x';    // TypeError: "label" is not a member of "Counter"
  if (c is Tally) {
    c.label = 'x';     // c is a Tally here
  }
}
```

Without the rule the misspelled store reaches a sealed object, which refuses it. Reading a member that is not declared is unaffected: it yields ```undefined```, and a program may be testing for exactly that. A class over a built-in such as ```Error```, ```Map``` or ```Date``` has the built-in's members as well as its own, and the rule applies to it: ```e.code = 1``` stores to a declared field, ```e.toString()``` calls ```Error```'s, and ```e.extra = 1``` is a TypeError. A member only some instances hold as their own, as ```message``` is held only where the constructor was given one, and one held on the prototype, as ```name``` is, can be read and not stored to, since the store would add a property to a sealed instance; a class that stores to one declares it, ```name = 'ParseError'```. The rule is not applied where a member may exist that no declaration names: a ```dynamic``` class, a class over a built-in whose members the language does not list, such as ```Array``` or a host's ```HTMLElement```, over a call such as a mixin, or over an untyped class with a constructor. The seal refuses those stores when they run, with a TypeError in every mode, as a store to a frozen typed instance is refused, so a store from untyped sloppy code is not lost silently:

```js
class Counter { count: uint32 = 0; }
function tag(o) { o.extra = 1; } // sloppy, untyped
tag(new Counter());              // TypeError: Cannot set property "extra" on [object Object]
```

A call is judged as a store is. The read of a member that is not declared yields ```undefined```, and a call of that cannot succeed, so the misspelled method is an error where it is written and not a TypeError when the line runs:

```js
abstract class Shape {
  name: string = '';
  abstract area(): float64;      // declared here, given a body by each subclass
  describe() {
    return this.name + ' ' + this.area();
    // return this.aera();       // TypeError: "aera" is not a member of "Shape", so it cannot be called
  }
}
class Circle extends Shape {
  r: float64 = 1;
  area(): float64 { return Math.PI * this.r * this.r; }
  grow() { this.r *= 2; }
}

function use(s: Shape) {
  s.describe();
  // s.grow();                   // TypeError: "grow" is not a member of "Shape", so it cannot be called
  if (s is Circle) {
    s.grow();                    // s is a Circle here
  }
  s.dispose?.();                 // the read with its test: nothing is called where there is no such member
}
```

A method that a subclass supplies is declared in the base, as an abstract method where the base has no body for it. A member that every object has, such as ```toString``` and ```hasOwnProperty```, is a member of every class. ```new s.Thing()``` and a tagged template ```s.tag`...` ``` are calls in the same sense, and so is ```super.name()``` in an instance member, judged against the class the body extends.

A member the language calls for the program is judged the same way. A loop, a spread and an array pattern call ```[Symbol.iterator]```, and ```using``` calls ```[Symbol.dispose]```, so each is an error over a class that declares no such member:

```js
value class Vec { x: float32 = 0; y: float32 = 0; }
function f(v: Vec) {
  const { x, y } = v;            // members are read by name
  // const [x, y] = v;           // TypeError: a value of "Vec" is not iterable
  // for (const c of v) {}       // TypeError
  // using held = v;             // TypeError: "Vec" declares no [Symbol.dispose] method
}
```

An array pattern also reads a class that converts to a tuple, by ```operator [float32, float32]()```. The receivers left alone are the ones left alone for a call. See [hooks a class never declares](absent-protocol-hooks.md).

A typed class that declares no constructor takes no arguments. The constructor the language supplies for it accepts anything and uses nothing, so the arguments of ```new Point(1, 2)``` were dropped and the point was the default one. They are refused where the construction is written, by ```new```, by ```new.(...)``` and by ```super(...)```:

```js
value class Point {
  x: float32 = 0;
  y: float32 = 0;
}
const origin = new Point();
// const p = new Point(1, 2);    // TypeError: "Point" declares no constructor, so it takes no arguments, and "2" were supplied

value class Placed {
  x: float32 = 0;
  y: float32 = 0;
  constructor(x: float32, y: float32) { this.x = x; this.y = y; }
}
const q = new Placed(1, 2);      // a constructor is how a class takes values
value class Labelled extends Placed { label: string = ''; }
const r = new Labelled(3, 4);    // no constructor of its own, so its base's
```

A constructor the class writes is judged as it is written: with no annotation it is an untyped function, which takes any arguments and may read ```arguments```. A base that is a built-in, a function or a mixin call has a constructor that is not read, and a construction over one is left alone, as is one of a ```dynamic``` class, one whose arguments hold a spread, and one whose class is reached through ```any```.

A class declared ```value``` is a value type class: an instance is copied when it is bound, assigned, stored, passed or returned, and two are ```===``` when their fields are. Every field of one has a type, and the type is a value type. A class that is not declared ```value``` is held by reference, as a class in JavaScript is, whatever its fields hold.

```js
value class Point { // a value: copied, and compared by its fields
  x: float32;
  y: float32;
}
class Counter { // typed and sealed, and one object under every name
  count: uint32 = 0;
  increment() { this.count += 1; }
}

const p = new Point();
let q = p;       // a copy
q.x = 1;
p.x;             // 0
p === new Point(); // true: the same fields

const c = new Counter();
const d = c;     // the same counter
d.increment();
c.count;         // 1
c === new Counter(); // false: two counters
```

The declaration decides, and it is checked against what it promises. A field of a value class with no type, or with a type that is not a value type, is a TypeError; so is a base that is not a value class; and a class that extends a value class is one and is written ```value class```, so the head of a class says what kind it is. ```value``` does not combine with ```sealed```, ```abstract``` or ```dynamic```, each of which is held by reference.

```js
value class A {
  a: uint8;
  #b: uint8;
}
value class B extends A { // a value class extends nothing or a value class
  b: uint16;
}
// value class C { a: uint8; b; }          // TypeError: the field b has no type
// value class D { xs: [].<uint8>; }       // TypeError: a growable array is not a value type
// class E extends A { }                   // TypeError: a class that extends a value class is written `value class`
// value class F extends Counter { }       // TypeError: Counter is not a value class
value class Box<T: type> { v: T; }         // T is bounded by `value`, since a field holds one
// new Box.<Counter>(new Counter());       // TypeError: "Counter" is not assignable to "value", the constraint of "T"
value class Handle<T: type> { index: uint32; } // T is unbounded: nothing here holds one
new Handle.<Counter>();
```

A type parameter that a field's type mentions, or that the class passes to its base, can only be bound to a value type, so it is bounded by ```value``` without the bound being written. ```value class Box<T: type extends value>``` says the same thing and may be written. A parameter that no field mentions, a phantom one that only names what the value is about, is left unbounded. Writing a bound replaces the implied one, so ```T: type extends any``` keeps unbounded a parameter that a field only passes on to another class.

The implied bound is the type itself. A written ```extends value``` is a name, and a name is looked up where it is written: where a binding named ```value``` is in scope of the class, it names that binding and bounds nothing, which is a TypeError that says so.

If every field also has a layout, the class has one, and its instances can be treated like a value type in arrays and are backed by contiguous memory. When allocated as ```shared``` the backing storage is a SharedArrayBuffer, allowing instances or arrays of them to be shared among web workers. ```shared``` applies to any value type, not only an aggregate: a ```shared uint32``` or ```shared float64``` binding or field is placed in shared storage directly, which is what lets ```Atomics``` operate on it by reference.

Whether ```const b = a; b.x = 1``` changes ```a``` is part of what a program means, so it is written at the class. It was derived from the fields: a typed class every field of which had a value type was a value type class. Then the last annotation added to a class changed what every use of it meant, and so did a field added later, a base, and a type argument, each without a diagnostic. These all ran, and each gives the other answer now:

```js
class User { id: number = 0; name: string = ''; }
function rename(u, n) { u.name = n; }     // an untyped function
const u = new User();
rename(u, 'Ada');
u.name;                                   // 'Ada'. It was '' once both fields were typed: rename was handed a copy

class Model { count: number = 0; }
class View { model: Model; constructor(m: Model) { this.model = m; } }
const m = new Model();
const v = new View(m);
m.count = 3;
v.model.count;                            // 3. It was 0: the view held a copy

class Lock { held: boolean = false; }
new Set([new Lock(), new Lock()]).size;   // 2. It was 1: two locks were one member

class Node { value: uint32; next: Node | null; } // a list node. It was a TypeError: a value cannot contain itself
```

| How a class becomes a value | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Inferred: every field has a value type | Nothing to write. The kind changes with an annotation, a field, a base or a type argument, and a reader needs all of them | None found for a property that changes what code means. Rust infers ```Copy``` for an array and a tuple, which have no declaration | Inline storage unasked, and a copy nobody chose: a class of thirty strings is copied at every call | The kind can be unknown until the program runs, as for ```class K extends pick(c)```, and a generic class is two kinds | Rejected |
| Inferred, with ```value class``` as an assertion | Protects the author who writes the word. A class without it is as above | Swift asks for an explicit ```Sendable``` on a public type for this reason | As above | As above for every class without the word | Rejected |
| Inferred, and a class of value-typed fields must say ```value``` or ```reference``` | No silent change, but ```class Counter { count: number = 0; }``` no longer compiles | Swift, C# and Kotlin have no unmarked form; there the word was never an existing keyword | The copy is chosen | Sound | Rejected: it taxes the ordinary class of the base language |
| Declared: ```value class```, fields restricted to value types | One word on a class meant as a value and none on any other. JavaScript keeps its meaning as types are added | Java and Kotlin ```value class```, C# and Swift ```struct```, Rust ```derive(Copy)```, Julia ```struct``` | The author chooses the copy. A forgotten word is an error at a default or at ```byteLength```, and otherwise JavaScript's behaviour | The kind is in the head: known for a generic class and under a computed base | **Chosen** |
| Declared, and conditional on type arguments | One line of a generic function stores to the caller's object or to a copy, by its argument | Rust's ```derive(Copy)``` on a generic struct, where using a moved value is a compile error | None | Here both run | Rejected |
| Declared, and a value class may hold references | A generic class needs no bound, and a store through a copy's array reaches the original | Swift, C#, Go and Java | None | A copy shares what it refers to | Not now: it can be allowed later without breaking a program |
| Declared by immutability: a class of ```readonly``` fields is the value | No store to a copy can be lost | Java, Kotlin, Julia; C#'s "do not define mutable value types" | An engine may share where it would copy | Sound, but ```particles[i].x += 1``` is the store memory layout exists for | Rejected |
| Declared at each use, ```T``` beside ```ref T``` | The kind shows at every use | Go, C++, Rust | None | A collector owns lifetime, so there is one kind of reference and the question is the class's | Rejected |

The word is ```value``` and not ```struct```: the ECMAScript structs proposal gives ```struct``` to a sealed object that has identity. A fixed-length array and a tuple have no declaration to carry a word, and are values where their elements are, as below.

A class whose base is not a value class cannot be declared one. The base may be a class that is not declared ```value```, a ```dynamic``` class, a function, or a built-in such as ```Error```, ```Map``` or ```HTMLElement```. An instance holds what that base's constructor made, which no field declares, and a copy runs no constructor, so a copy could carry only the typed fields. A class over such a base is an ordinary reference type: held and compared by reference, with no layout and no default. It is still typed, so it is sealed and its fields are checked.

```js
class ProtocolError extends Error {
  status: uint16;
  constructor(message: string, status: uint16) { super(message); this.status = status; }
}
function describe(e: ProtocolError): string { return `${e.status}: ${e.message}`; }

const e = new ProtocolError('not found', 404);
const same = e;                 // the same error, not a copy
describe(e);                    // '404: not found' - the message Error made is still there
e === new ProtocolError('not found', 404); // false: two errors
// ProtocolError.byteLength;    // TypeError: no layout
// let p: ProtocolError;        // TypeError: no default, so a declaration needs an initializer
```

| What a typed class over an untyped base is | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| A value type class, copied by its typed fields | None: the copy is not the object | None. Rust, Swift, C#, Go and C++ have no value type that extends a reference type; a C# ```struct``` cannot inherit a class, and a Swift ```struct``` inherits nothing | A copy at every bind | A copied error has no ```message```, a copied ```Map``` subclass no entries, and two errors with different messages are equal | Rejected |
| A type error to declare at all | Certain, but refuses ```class E extends Error { status: uint16; }```, the commonest typed subclass there is | None | None | Sound | Rejected |
| A reference type, typed and sealed, and a type error to declare ```value``` | An error is an error and a custom element is an element. A class meant as a value does not extend an untyped class | C# and Swift: a ```class``` that inherits is a reference type. TypeScript: every class | None | The object is whole under every name | **Chosen** |

A layout is not part of the condition. A ```string```, a ```bigint```, a symbol, a literal type and a union of value types are value types whose size belongs to the value, so they have no layout, and a class holding one has none either. It may be declared a value class all the same:

```js
value class Person {
  name: string;
  age: uint8;
}

const a = new Person();
a.name = 'Ada';
let b = a;                  // a copy, as for a class of numbers
b.name = 'Grace';
a.name;                     // 'Ada'
b.name = 'Ada';
a === b;                    // true: the same fields
new Map([[a, 1]]).get(b);   // 1: one key
Person.hasLayout;           // false
// Person.byteLength;       // TypeError: a string has no layout, so Person has none
const people: [100].<Person>;   // a hundred values, each its own, and not one buffer
```

What such a class lacks is what a layout gives: ```byteLength```, a place in a buffer, a view, an ```SoA```, and ```shared``` storage. A copy of it copies each field, and a ```string``` field's text is shared between the copies, which cannot be observed since a string never changes. A record that must sit in a buffer holds its text as bytes, as the [fixed-length string](examples/fixedstring.md) example does.

Whether a type's size is fixed is a fact about storage. Whether ```b = a``` copies is something a program observes. So the second does not hang on the first: a generic ```value class Box<T: type extends value> { v: T; }``` is one kind of class at every argument, and ```[string, uint8]```, ```[2].<string>``` and a class with those two fields are copied and compared alike.

| What a class with a field of no layout is | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| A value, copied and compared by its fields | One rule: a value class is copied and compared by its fields, whatever value types they have. A key made of a name and an id is one ```Map``` key. A store to a copy that someone took for the original is lost, as it is for a class of numbers, and is an early error where it is certain | Rust, Swift, C#, Go and Java's value objects: an aggregate holding a string stays the kind it was. C#'s ```struct``` and ```unmanaged``` constraints are ```value``` and ```plain``` | One slot copied for each field; the text is shared. No inline storage, so a copy that cannot be elided is an allocation. ```===``` reads the strings | ```value``` admits only what is copied, a generic class is one kind, and a weak reference is refused for the reason given | **Chosen** |
| The same, with a pointer-wide slot for the string, so the class has a layout | ```byteLength``` answers | C# and Go lay such a struct out so | ```[N].<K>``` has a stride | ```byteLength``` becomes the engine's pointer width and says nothing of the text; a serializer that trusts it writes a pointer | Rejected |
| A value only where it has a layout; shared otherwise | A class with a name in it behaves as a JavaScript object. Which classes those are is read off representation: a literal union, a string enum and a ```bigint``` each change how the class is held | None found | None: a reference is passed | ```Box.<T>``` is two kinds of class, ```value``` admits a class that is not copied, and a tuple and a class of the same fields disagree | Rejected |
| A type error to declare ```value``` | Nothing is silent, and no record with a name is a value | None found | None | ```Box.<string>``` cannot be written | Rejected |

The value type behavior is used when creating sequential data in typed arrays.

A subclass appends its own fields after the base layout; re-declaring an inherited typed field is a TypeError, since two slots of the same name would have no defined offset and would break the array views and ```byteLength``` that depend on the layout.

```js
const a: [10].<A>; // creates an array of 10 items with sequential data
a[0].a = 10;
let b: [10].<A>|null; // null
b = a;
b[0].a; // 10
```
This is identical to allocating an array of 20 bytes that looks like ```a, #b, a, #b, ...```.

An array view can be created over this sequential memory to view as something else. Since this applies to all typed arrays, value type class array views can also be applied over contiguous bytes to create more readable code when parsing binary formats.

```js
// A wire header is packed, so its members sit at the byte offsets the format specifies rather than the ones natural alignment would choose.
@packed
value class HeaderSection {
  a: uint8;
  b: uint32;
}
@packed
value class Header {
  a: uint8;
  b: uint16;
  c: HeaderSection;
}
const buffer: [100].<uint8>; // Pretend this has data
const ref header = Span.<Header>(buffer)[0]; // A window over the bytes, and a reference to the first element
header.c.a = 10;
buffer[3]; // 10, since c starts at byte 3
```

Without ```@packed``` the same declarations align ```b``` to byte 2 and ```c``` to byte 4, and ```header.c.a``` would be ```buffer[4]```.

When using value type classes in typed arrays it's beneficial to be able to reference individual elements. The example above uses this syntax. Refer to the references section on the syntax for this. Attempting to assign a value type to a variable would copy it creating a new instance.

```js
const header = Span.<Header>(buffer)[0];
header.c.a = 10;
buffer[3]; // 0
```

To create an array whose elements may be absent, union with null. A nullable union of a value type class is inline - a discriminant and the payload, per [memory layout](memorylayout.md#optional-values) - so the array stays contiguous and no element is separately allocated. An array of *references* is an array of a class that is not a value class, which is the form that allocates. The same spelling works through a generic parameter.

```js
const a: [10].<A|null>; // [null, ...], contiguous, 10 * (A.byteLength + 1) rounded to A's alignment
a[0] = new A();

class R { x: uint8; }
const b: [10].<R|null>; // [null, ...], 10 references

value class Container<T: type> {
  a: [10].<T>;
}
new Container.<A>(); // a is 10 inline instances
new Container.<A|null>(); // a is 10 inline optional instances
// new Container.<R|null>(); // TypeError: a value class holds values, and R|null is a reference

class Holder<T: type> {
  a: [10].<T>;
}
new Holder.<R|null>(); // a is 10 references, in a class that is held by reference itself
```

To change a class to be unsealed when its fields are typed use the ```dynamic``` keyword. This stops the class from being used for sequential data as well, so it cannot become a value type in typed arrays.
```js
dynamic class A {
  a: uint8;
  #b: uint8;
}
const a: [10].<A>; // [A, ...]
const b: [10].<A|null>; // [null, ...]
```

**Copy cost and construction.** Assigning, passing, or returning a value type copies its ```byteLength``` bytes, or one field at a time where it has no layout; there is no move that would leave the source invalid, so a large value type - a class with an inline ```[1024].<float64>``` field, say - is expensive to pass by value. Pass such a type by ```ref```, which is the borrow: a storage location and an index, with no copy and no allocation. Construction, on the other hand, never copies through a temporary. A constructor call, an object-literal ```:=``` conversion, and a value type ```return``` build their result directly in the destination - a binding, a field, an array element, or the caller's receiving slot - so ```return { ... } := Matrix4``` writes the caller's ```Matrix4``` in place rather than constructing one and copying it. This is the guaranteed copy elision C++17 specifies for prvalues, made part of the semantics here rather than left to the optimizer.

### Class Members

[Reactive consumers](reactivity.md#records-and-classes) follow the actual receiver and storage read by ordinary members. A job can have a `readonly id` and a mutable `accessor rank: uint8`. Reading the ID alone stays independent of rank. A generated getter observes its existing private slot. A bound setter and an old alias perform the same checked store as before.

An instance field or getter can supply the function for an inherited concrete method. The function must cover the effective overload group. A base `any` parameter permits a replacement taking `string`. A string reaches that function, and a `Dog` passed through the base throws at its argument boundary. A separate inherited `Dog` arm must still be supported, even if it was declared by a grandparent or added by a partial. The field can satisfy the call without carrying the method’s receiver marker. The checker reports a known incompatibility at declaration and checks a dependent contract when specialization resolves it. Reading a getter performs ordinary property lookup. An inherited own field still takes precedence over a derived prototype method. [Gradual callable replacement](gradual-callable-replacement.md)

For public instance members on a known class chain, declaring a field over a getter or setter, or an accessor over a field, is a type error when either declaration is checked. This applies even when the declared value types agree. The separate restriction on redeclaring an inherited typed field also applies.

A derived instance method cannot mask an inherited accessor whose established read type contains only primitives. Both `get x(): uint8` and `accessor x: uint8` promise a number, and a setter without a getter reads as `undefined`. Reading a derived method through the base would return the function itself. Its return annotation describes `x()`. Compare a callable getter with the value obtained by reading the method, including the receiver, accepted arguments and result. A getter of type `(x: Animal) => Animal` lets a client save the function and call it without a receiver. A derived method has a receiver even if its body never reads `this`. A getter with a method-valued contract, such as `API["pick"]` for `type API = { pick(x: Animal): Animal }`, can be supplied by a method accepting Animal and returning Dog. A writable accessor also promises a setter. Replacing it with a method can turn an assignment into an own-property write or make it fail on a sealed instance. A derived method cannot supply that write capability. A public `accessor` installs a prototype property and keeps its backing storage private. It contributes a named interface member without adding an enumerable instance key. A computed accessor name is evaluated once. Its decorator and its interface check use that same key. A real instance field takes precedence over prototype members, including one declared later in the same class.

A class parameter can make the same getter sound at one application and unsound at another. Suppose `B<T>` declares `get f(): T` and `D<U> extends B.<U>` supplies `f(x: string): string`. At `D.<uint8>` a base-typed read would expose a function where a number was promised. A standalone function type would also allow a receiver-free call. At `D.<API["f"]>`, with `type API = { f(x: string): string }`, the method supplies the promised value, including its receiver. Keep that obligation on the supplying declaration until its lexical arguments determine the read. Diagnose a known invalid application during checking. Through an erased family, check the selected body after heritage evaluation and before its own static initializers or constructor publication. Retrying a rejected application cannot expose that class. Repeated valid applications keep their identity. A constructor-installed own data property can still shadow both prototype members. Rust's distinction between bounds decidable at a definition and bounds decided at a use provides a precedent for timing a dependent check. [Rust Reference, bounds](https://doc.rust-lang.org/reference/trait-bounds.html)

Repeated own field definitions share one storage contract per property key and per static/instance placement. Conflicting explicit types, metadata, `readonly` or layout controls are type errors, rather than a last declaration replacing the slot's type. Compatible repetitions retain initializer order and the last value, with one physical layout slot. A later unannotated initializer must still satisfy the existing typed slot. Entirely untyped duplicates retain JavaScript behavior; unresolved keys or dependent contracts are checked when established. This does not relax the separate restriction on redeclaring an inherited typed field.

A field declared without an initializer takes its type's default value rather than ```undefined```, following the variable declaration section. A typed slot never holds ```undefined``` unless its type says so.

That includes a field whose initializer has yet to run. An initializer that reads a later field, and a base constructor that calls an overridden method, find the default of the field's type, or a TypeError where the type has none. [What a field holds before its class defines it](derived-constructor-initialization.md#what-does-a-field-hold-before-its-class-defines-it)

```js
class Shape {
  constructor() { this.describe(); }
  describe() {}
}
class Circle extends Shape {
  radius: float32 = 2;
  describe() { this.radius; } // 0 where Shape's constructor calls it, and 2 from then on
}
```

```js
value class A {
  a: uint8; // 0
  b: string; // ''
  c: uint8 | null; // null
  d: [4].<uint8>; // [0, 0, 0, 0]
}
```

A field whose type has no default has nothing to hold until it is assigned: a class that is not a value class, an object or function type, an interface. The constructor of the class that declares the field assigns it, and that is all it needs. No initializer, and no ```| null``` that every later read would have to narrow.

```js
class Connection { id: uint8 = 1; }

class Session {
  connection: Connection;                 // no default: the constructor assigns it
  onClose: () => void;
  constructor(connection: Connection, onClose: () => void) {
    this.connection = connection;
    this.onClose = onClose;
  }
}
new Session(new Connection(), () => {}).connection.id; // 1

class Late {
  connection: Connection;
  constructor(c: Connection | null) {
    // this.connection.id;                // TypeError: read before the constructor has assigned it
    if (c) { this.connection = c; }
  }
}
new Late(new Connection());               // fine
// new Late(null);                        // TypeError: the constructor returned without assigning connection

// class Never { connection: Connection; } // TypeError, early: no constructor can assign it
```

Until the constructor's first store the field is uninitialized. It is not yet a property of the instance, and a read of it throws, so it never answers a value that is not of its type. The constructor returning with the field still unassigned throws too, and the check is made of the class that declares the field: a subclass's constructor runs afterwards and is too late, as it is for a ```readonly``` field. A class with such a field has no default of its own, so no instance of it exists that a constructor did not build. A ```static``` field has no constructor, and still needs an initializer.

| A field whose type has no default, with no initializer | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| A type error at the declaration | A class can keep nothing its constructor is given unless that thing has a zero. The ways out are a nullable type narrowed at every read, or an object built only to be replaced | None found | None | Sound | Rejected |
| Assigned by its constructor; a read before that throws, and so does the constructor returning without it | What a class with a constructor already looks like | Swift, Kotlin and Dart require a non-nullable property to be initialized by the time its initializer returns. TypeScript's ```strictPropertyInitialization``` checks a constructor's direct assignments. JavaScript's own ```let``` throws when read before its declaration | A check on a read while the instance is being built, and one when the constructor returns | The field never holds a value outside its type, whatever path the constructor took | **Chosen** |
| The field holds ```undefined``` until assigned | JavaScript as it is | TypeScript without the strict flag; Java's ```null``` | None | A field of type ```Connection``` holds something that is not one | Rejected |
| A marker on the field, ```late``` or ```!``` | One more word on every such field | Dart's ```late```, Kotlin's ```lateinit```, TypeScript's ```!``` | As the chosen row | As the chosen row where written, and the first row where not | Rejected: the chosen row needs no word |

A field without an annotation has no declared type, like a ```let``` without one, and every value can be stored to it. A read has the type of the initializer until a test or a store says more, so a wrong use of ```count = 0``` as a string is found early. That type proves nothing: ```#cache = null``` can be tested and filled later, and what takes the value takes it as it is. See [fields without an annotation](fields-without-annotations.md).

#### Readonly Fields

A field marked ```readonly``` may be assigned only in its own initializer and in the declaring class's constructors. Every other assignment is a TypeError, at compile time where the type is known and at runtime otherwise, including through a subclass, a reference, or reflection. A ```static readonly``` field belongs to no instance, so no constructor assigns it: its initializer is its only assignment, a static block cannot assign it, and a subclass that inherits it cannot either.

```js
class Invoice {
  readonly id: uint64;
  readonly issued: Temporal.PlainDate;
  status: Status; // Mutable through the workflow
  constructor(id: uint64, issued: Temporal.PlainDate) {
    this.id = id; // Legal here only
    this.issued = issued;
  }
  clear() {
    // this.id = 0; // TypeError: id is readonly
  }
}
```

Interface members can be ```readonly``` as well, which forbids assignment through that view of an object:

```js
interface IConfig {
  readonly port: uint16;
}
function f(config: IConfig) {
  // config.port = 0; // TypeError: port is readonly in IConfig
}
```

```readonly``` fixes a member's own storage, and no more. What that covers depends on what the member stores.

A member of a reference type stores a reference. The reference is fixed, not the object it refers to: a ```readonly``` field holding a growable array can't be replaced, but its elements can be written and it can be appended to, and a ```readonly``` field holding an object of a class held by reference leaves that object writable. This is the shallow rule of TypeScript and Java, where every member is a primitive or a reference.

A member of a value type stores the value itself. A value type class instance, a fixed-length array of value types and a tuple of value types are laid out inside what holds them, so there is no object referred to: a field or position of the value is the member's storage, and ```readonly``` covers it.

```js
value class Size { w: uint16; h: uint16; grow(): void { this.w += 1; } }
class Canvas { pixels: [].<uint8> = []; }
class Window {
  readonly size: Size;                 // a value: stored in the Window
  readonly origin: [2].<int32>;        // a value
  readonly canvas: Canvas = new Canvas();   // a reference
  readonly tags: [].<string> = [];     // a reference
  constructor(w: uint16, h: uint16) {
    this.size.w = w;                   // Legal here only: the constructor builds the value field by field
    this.size.h = h;
  }
}
const win = new Window(640, 480);
// win.size = new Size();       // TypeError: size is readonly
// win.size.w = 800;            // TypeError: size is readonly, and its value is stored in it
// win.origin[0] = 10;          // TypeError: the same, for a position
// win.size.grow();             // TypeError when grow stores to this.w
win.canvas.pixels.push(255);    // fine: canvas fixes which Canvas, not the Canvas
win.tags.push('main');          // fine: tags fixes which array
const s = win.size;             // a copy, and the reader's own
s.w = 800;                      // fine: win is unchanged
```

The walk from a ```readonly``` member stops at the first reference: ```h.m.r.x = 5``` is allowed where ```m``` is a readonly value and ```r``` inside it is a reference, since the store is to the object ```r``` refers to. A program that wants part of a member writable does not mark the member ```readonly```; one that wants a changed value assigns a changed copy where the member may be assigned.

A store the checker cannot see is refused when it runs. A read of a ```readonly``` value member, anywhere but in the declaring constructor, hands out the value read-only, exactly as a ```ReadonlySpan``` hands out an element: a method that stores to ```this``` throws at the store, and so does a declared compound operator such as ```win.size += 1```, which updates its receiver in place, ```sort``` and ```fill``` on a readonly array member throw, a ```Span``` taken over one refuses a store through it, and so does a store through a plain object that holds the instance. A copy is writable and is the copier's own.

It's an access rule, not a layout rule, so it never affects whether a class qualifies as a value type, and a ```readonly``` field of a value type class still participates in the layout.

| What ```readonly``` covers | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| The member's storage: every part of a value stored inline, and only the reference of a reference | One sentence, and the line a ```ReadonlySpan``` already draws | C# refuses a store to a member of a ```readonly``` field of struct type outside a constructor; Swift the same for a ```let``` property of struct type; a ```const``` member in C++ has ```const``` subobjects. Rust and Zig mark no field: an immutable binding is immutable through what it holds inline and not through a reference | None for a store the checker sees. A read-only handle for a read it did not | A value whose fields are all ```readonly``` does not change after construction, and a frozen value does not change | Chosen |
| Shallow everywhere | Familiar from TypeScript and Java | TypeScript and Java, where no member holds an aggregate inline, so there is nothing for a deeper rule to cover | None | ```h.p.a = 3``` changes a value whose every field is ```readonly```, so two equal values stop being equal; a frozen value changes | Rejected |
| Deep everywhere, through references too | Strong, and surprising | D's transitive ```const``` | None | A ```readonly``` list cannot be appended to, and an object shared with a writable name is frozen through one of its names | Rejected |
| ```readonly``` is not allowed on a member of a mutable value type | Forces a second, all-```readonly``` class for each | None exact | None | The constructor can no longer build the member field by field, and freezing still fixes only the fields | Rejected |

A union permits a write only when every reachable known alternative permits it. One readonly alternative is enough to reject the write; narrow to a writable alternative first. This applies to assignments, updates and destructuring or loop targets, separately from whether the value fits the field's type. It preserves the declaring constructor's existing permission and does not freeze objects shared with writable views.

Each reachable known destination must also accept the stored value. This applies to array and tuple elements and to computed properties whose key is a known finite set, such as `k: 'x' | 'y'`. A read may produce `uint8 | string`, but a write selecting between a `uint8` slot and a `string` slot must satisfy both slots independently, with fresh literals contextualized for each. A single slot declared `uint8 | string` still accepts either admitted value. A missing member of a closed typed class rejects the write even through a union; this does not close an ordinary structural object. Narrowing can reduce the alternatives. Unknown keys and `any` retain runtime checks, and key expressions are never executed by static checking.

```js
value class Fixed { readonly x: uint8 = 1; }
value class Mutable { x: uint8 = 2; }
function update(o: Fixed | Mutable) {
  // o.x = 3; // Early type error: Fixed does not permit this write
  if (o is Mutable) o.x = 3;
}
```

Assignment in a method the constructor calls is a TypeError, not an exception, since only constructor bodies are permitted. ```Object.freeze``` on a typed instance is defined as making every field ```readonly``` at runtime. A field that holds a value type is then read-only in every part, as a ```readonly``` one is, so a frozen value does not change:

```js
value class Box { size: Size; }
const box = new Box();
box.size.w = 3;             // fine
Object.freeze(box);
// box.size.w = 4;          // TypeError: box is frozen, and size is stored in it
const mine = box;           // a copy, and a copy is not frozen
mine.size.w = 4;            // fine: box.size.w is still 3
Object.isFrozen(mine);      // false
```

Freezing is an act on one object, not a property of the value: a copy is the copier's own, as it is in Swift and Rust, where immutability belongs to the binding. A field its class declares ```readonly``` is still ```readonly``` in the copy, because that belongs to the class.

A typed array and a tuple freeze the same way, since an array's elements are its storage as an instance's fields are. A store to an element of a frozen one is a TypeError in every mode, and an element stored in the array is read-only in every part, while an element that is a reference still refers to a writable object:

```js
const xs: [2].<Size> = [new Size(), new Size()];
const before = xs;
Object.freeze(xs);
// xs[0] = new Size();      // TypeError
// xs[0].w = 4;             // TypeError: xs is frozen, and its elements are stored in it
xs === before;              // true: a frozen value does not change
const ys = xs;              // a copy, and not frozen
ys[0].w = 4;                // fine
```

```readonly``` belongs to the class in a default as well. A default is built without the constructor or the initializers, so the field holds its zero, and nothing may assign it:

```js
value class Id { readonly n: uint8 = 3; }
new Id().n;                 // 3
let d: Id;                  // a default: no initializer ran
d.n;                        // 0
// d.n = 1;                 // TypeError
```

#### Static Members

Static fields are typed like instance fields and live on the constructor, where they become typed properties of that object. They are not part of an instance's memory layout, so they never affect whether a class qualifies as a value type.

```js
value class A {
  static count: uint32 = 0; // A.count is a typed property of the constructor
  static #instances: uint32 = 0; // Private static
  a: uint8; // the only field of an instance: a static field is no part of the value
}
```

Static blocks run interleaved with static field initializers in source order, with ```this``` bound to the class. A typed static field holds its type's default value until its initializer has run, so a static block that runs before it observes that default, never ```undefined```. A field whose type has no default throws a TypeError there:

```js
class A {
  static {
    A.count; // 0, the uint32 default
  }
  static count: uint32 = 5;
  static {
    A.count; // 5
  }
}
```

The class is a type by the time these run. A static initializer can construct it, test for it, annotate with it, read its layout and hand it to something that takes a ```type```:

```js
const registry: Map.<type, string> = new Map();
value class Point {
  x: float32;
  y: float32;
  static origin = new Point();
  static size = Point.byteLength;                       // 8
  static isOrigin(p: any) { return p is Point && p === Point.origin; }
  static checked = Point.isOrigin(Point.origin);        // true
  static {
    const first: Point = Point.origin;
    registry.set(this, 'point');
  }
}
```

#### Private Members

Private fields participate in the memory layout exactly as public fields do, which is why the value type rule in the previous section counts both. Private methods and static private methods are typed like any other method.

A selected private member access is an early type error when its participating receiver is proved non-Object, including reads, stores, updates and method calls. Optional access first removes its nullish alternatives: `o: null; o?.#x` skips access, while `o: uint8 | null; o?.#x` has an impossible selected receiver. A possible Object remains eligible even when its static type does not name the declaring class; private brands can be stamped onto other Objects. This rule does not prove a brand, admit private borrowing, or change public primitive property access. Unknown and `any` receivers retain runtime brand checks.

```js
value class A {
  #a: uint8;
  #scale(value: uint8): uint16 {
    return uint16(value) * 2;
  }
}
```

The brand check ```#a in value``` narrows the static type of ```value``` to the class in the true branch, joining ```instanceof``` and the structural ```is``` operator as a narrowing form. These forms narrow in any boolean-tested position, not only an ```if```: the condition of a conditional expression narrows its two branches, and the right operand of ```&&``` or ```||``` is narrowed by the left. Facts also flow where control joins: after ```if (a === null || b === null) return;``` both ```a``` and ```b``` are present, after ```while (x !== null) { x = next(); }``` ```x``` is ```null```, and after a ```switch``` whose cases all return, the discriminant has the values no case named. A test those facts settle can never succeed or never fail and is a compile-time TypeError, as is a range pattern whose interval holds no value of its subject, such as ```x is 300..<400``` for a ```uint8```. A comparison the types already settle is a compile-time TypeError where it decides a branch: ```x < 0``` or ```x >= 0``` for an unsigned ```x```, ```x > true``` for a ```boolean```, ```x === NaN``` and ```x < NaN```, ```x === x``` for a type with no NaN, ```Number.isNaN(x)``` for an integer, and ```if ([])```. So are ```Array.isArray(s)``` for a ```string```, ```t.length === 3``` or ```2 in t``` for a pair, ```'x' in c``` for a typed field, ```p < 1``` for an enum whose least value is 1, ```typeof x === typeof y``` for a ```string``` and a ```uint8```, and a template literal with text such as ```if (`x${a}`)```. Patterns and lengths are judged the same way: a ```when /a/``` clause over a ```uint8```, an impossible sub-pattern at a Composite member, and a ```default``` after a clause that covers a lone Composite are refused, as are ```t.length < 2``` or ```if (t.length)``` for a pair and ```s < ''``` for a ```string```. A test is judged by its value whatever its form, so ```if (typeof x)``` and ```while (void x)``` are refused, as are ```x < y``` for a ```uint8``` and a ```y: 0```, ```p < P.Low``` for an enum, ```a === b``` for two values of one literal type, and ```if (x)``` after ```if (x === 0) return;```. So are ```a === []``` and ```o !== {}```, a repeated ```else if (a < b)```, ```x !== x``` after ```Number.isNaN(x)``` has failed, ```s.length === 0``` for ```s: 'abc'```, and ```for (const i of 0..<0)```. Inside narrowing ```boolean``` is read as ```true``` or ```false```, so after ```if (b === true) return;``` the binding is ```false```, and a ```switch``` over ```boolean``` with both cases has a dead ```default```. In a generic body a test is judged against the parameter's bound: ```x === null``` for a ```T``` bounded by ```uint8``` is refused, while ```x is string``` for a ```T``` bounded by ```uint8 | string``` is not. A call whose return type is ```void``` has no value to test or compute with, so ```if (log())``` and ```log() + 1``` are compile-time TypeErrors, while ```log();``` and ```return log();``` from a ```void``` function are fine. On a sealed typed class the check is a tag test:

```js
value class A {
  #a: uint8 = 0;
  static isA(value: any): boolean {
    if (#a in value) {
      value.#a; // value: A in this branch
      return true;
    }
    return false;
  }
}
```

#### Protected Members

A member marked ```protected``` is accessible within its declaring class and its subclasses, and nowhere else. Like ```readonly``` and ```static``` it is a modifier on an ordinary member, in the public layout slot, read as ```this.balance``` rather than through a ```#``` sigil.

This permission follows the effective declaring member through inheritance and specialization. Fields, methods and accessors use the same rule, static and instance, through dot access or known finite String and Symbol keys. Every known selected member of a union must permit access; narrowing may remove an inaccessible alternative. Optional access checks only its live path. Unknown keys and `any` preserve erasure. An inherited member keeps its declaring owner; a public override supplies its own permission.

```js
class Account {
  protected balance: uint64 = 0;
  protected readonly openedAt: Temporal.Instant;
  deposit(amount: uint64) {
    this.balance += amount; // In the declaring class
  }
}
class SavingsAccount extends Account {
  applyInterest(rate: float32) {
    this.balance += uint64(float32(this.balance) * rate); // In a subclass
  }
}
function outside(a: Account) {
  // a.balance; // TypeError: balance is protected
}
```

```protected``` differs from a ```#``` private member in what it guarantees and where. A ```#``` field is a runtime-hard boundary: an access off a non-instance throws, and the field is invisible to bracket access and reflection. ```protected``` is an access rule checked where the static type is known, and it is deliberately not a runtime wall — a protected field occupies the normal layout and stays reachable through reflection or an ```any```-typed reference, the erasure other languages apply to it. So ```#``` is for true encapsulation and ```protected``` for the internal surface a hierarchy shares. It combines with ```readonly```, and being an access rule rather than a layout rule it never affects whether a class qualifies as a value type: a ```protected``` field participates in the layout exactly as a public one does. Interface members cannot be ```protected```, since an interface is an external contract and protected access is meaningful only along a subclass chain, which an interface does not establish.

#### Accessors

An object-literal getter whose result derives from a declared type publishes that result into the object's read shape, just as a class getter does. An unannotated `const` preserves that participating shape. A later-published helper result updates dependent member reads; the checker never executes the getter. Literal-only and `any` results remain dynamic. The setter's parameter supplies the independent write contract.

The accessor-pair compatibility rule also applies to object literals, using their effective descriptors after property replacement. A data property or method replaces preceding accessor halves. Known String/Symbol keys, declaration order, and published getter returns participate; unknown contracts remain dynamic. Neither accessor runs during checking.

The same accessor-pair rule applies to public and private names, on instances and constructors. Resolve the effective descriptor before comparing its halves; static and instance names are separate, and a private name belongs to its declaring class. An unused pair is still checked, while a getter or setter on its own remains valid.

A getter's return type and a setter's parameter type are annotated normally. A pair sharing a name must agree: the setter's parameter type has to accept every value the getter can return. A property with only a getter is read only, and assigning to it is a compile-time TypeError rather than a silent no-op, since typed code is strict.

The setter parameter is bound in the setter body just like an ordinary parameter, including destructuring and lexical shadowing; computed names use the enclosing scope. A setter-only property reads as `undefined`, independently of its write contract. This also applies to object literals. A getter/setter pair uses the getter result for reads in either declaration order. An own setter-only descriptor masks an inherited getter rather than combining with it.

Setter presence is independent of its annotation and of the order of a getter/setter pair. The early check follows the effective member through inheritance and specialization, including static, private and symbol-named getters. It covers stores made by updates, compound assignments, destructuring and iteration targets. The field-initialization exception does not give a getter-only property a setter inside a constructor. A dynamic receiver keeps its runtime checks.

```js
value class Celsius {
  #value: float32 = 0;
  get value(): float32 {
    return this.#value;
  }
  set value(value: float32 | string) { // Accepts everything the getter returns, and more
    this.#value = value is string ? float32.parse(value) : value; // parse the string case explicitly
  }
  get frozen(): boolean {
    return this.#value <= 0;
  }
}
const c = new Celsius();
c.value = '10'; // The setter's union type accepts a string, which it parses
// c.frozen = true; // TypeError: frozen has no setter
```

An ```accessor``` field declares a typed field together with a getter and setter over it. It desugars to a private typed field and the matching pair, so the backing field participates in the memory layout, and an undecorated accessor is inlined to a direct field access. This is the form the [decorators](decorators.md) extension operates on.

```js
value class A {
  accessor a: uint32 = 5;
  static accessor count: uint32 = 0;
}
```

Accessors override rather than overload, since a property has at most one getter and one setter. A derived getter may refine its type covariantly under the same conversion free rule that governs method returns. A derived setter is contravariant: it must accept every value the base setter accepts, and may accept more. The within-class rule still applies to the resulting pair, so the derived setter must also accept everything the derived getter can return.

```js
class Shelter {
  get resident(): Animal {}
  set resident(value: Animal) {}
}
class Kennel extends Shelter {
  get resident(): Dog {} // Covariant: every caller still receives an Animal
  set resident(value: Animal | string) {} // Contravariant: still accepts every Animal
  // set resident(value: Dog) {} // TypeError: the base setter accepts any Animal
}
```

An override replaces both halves at once. A derived property with only a getter has no setter, whatever the base declares, so code that stores through the base would throw. An override therefore supplies each half the inherited accessor has, and forwards the one it doesn't change:

```js
class Foster extends Shelter {
  get resident(): Dog {}
  set resident(value: Animal) { super.resident = value; } // Without this line, TypeError: Foster drops the setter
}
```

A lost getter is allowed in one case, where the base's getter may return ```undefined``` already, since that is what the property then reads as. See [accessor overrides that drop a half](accessor-override-halves.md).

Replacing an inherited field with an accessor of the same name, or the reverse, is a TypeError, for every class whose chain the checker sees, where either declaration is checked code. A field is an own property of every instance, so an accessor over it is never reached. A field over an accessor hides what the base declares of the member: a value typed as the base answers a read from the field, so what the getter promises, that it is computed, that it has no setter, that it answers a copy, does not hold of every value typed as the base. In a value class there is a third reason: a field occupies a slot in the base's memory layout and an accessor doesn't, so the substitution would change the layout of a type that already exists. A method is neither kind, so a field over an inherited method is judged by the method's contract instead. This is TypeScript's rule, errors 2610 and 2611.

```js
class Shape { get area(): float64 { return 0; } }
// class Square extends Shape { area: float64 = 4; }        // TypeError: Shape declares area an accessor
class Named { label: string = ''; }
// class Badge extends Named { get label(): string { return 'b'; } }  // TypeError: Named declares label a field
```

#### Methods and Inheritance

Methods overload by signature like functions. A derived class adds its signatures to the set inherited from the base rather than hiding them, so overload resolution on a derived instance considers both, and ```super``` restricts resolution to the base's set.

If the base declares `f(x: uint8 | undefined)`, a caller with `a: Base` can write `a.f(1)`. The checked argument becomes a `uint8` before the runtime chooses a method. A subclass that adds `f(x: string)` still reaches the inherited method. A subclass that adds `f(x: uint8)` can win the exact match. If both the union and the string signature are visible at the call, the literal fits the union and the same call succeeds. Given overloads for `uint8` and `uint16 | null`, `f(1)` selects the byte parameter and `f(300)` takes the union as a `uint16`. Writing `let n: number = 1` gives `n` the ordinary Number domain and passing it to the numeric union requires an explicit conversion.

A method added by an earlier `partial class` also contributes its overloads. If the partial adds `n(s: string)` to `Base` and `Derived` adds `n(i: uint8)` on the same side of the class, a derived call with a string selects the partial's method and a call with a uint8 selects the derived method. This applies to instance methods and static methods when the partial matches the base application and has run before the derived class is defined.

An override preserves the inherited argument-binding contract as well as its return and narrowing contracts. It must accept every admitted argument sequence, including omission and rest calls. The selected derived method uses its own defaults. Replacing `m(x: uint8 = 1)` with `m(x: uint8)` therefore fails: the latter cannot accept the omitted argument admitted through the base view. Parameter types still identify the override; optionality, defaults, rests and reference modes determine whether it is compatible. Recheck dependent contracts when specialization closes them.

```js
class A {
  f(a: uint8): uint8 {
    return a;
  }
}
class B extends A {
  f(a: string): string { // Adds an overload, doesn't hide A's
    return a;
  }
  g(a: uint8): uint8 {
    return super.f(a) + this.f(a); // super.f resolves against A only
  }
}
const b = new B();
b.f(0); // uint8, A's signature
b.f('a'); // string, B's signature
```

The set is the run time's as well as the checker's: ```function g(a: A) { return a.f(0); }``` called with a ```B``` runs ```A```'s ```f```, which ```B``` does not override. A method written with no annotation declares no signature to add, and overrides the whole set as a method in JavaScript does, so a class written in JavaScript that extends a typed one keeps the meaning of its override. A built-in's method is not a declared set: a subclass that declares ```toString``` replaces ```Error.prototype.toString``` as it does today. Nor is a group with a [specialized overload](generics.md#specialized-overloads), which selects through its owner rather than by ranking its arms: a method of the name replaces it, or it replaces one. Static methods follow the same rules. The base's method is read at the call, as ```super``` reads it.

A checked call carries a Number singleton into dynamic overload selection in its existing domain. With a base parameter `x: uint8 | 1` and a subclass adding `x: float32`, `function run(a: A) { return a.f(1); }` reaches the base with an ordinary Number. When the subclass overload is visible to the original call, the literal can take `float32` there. Named arguments and spreads use the value that actually reached the parameter. A custom iterator yielding a sized float selects the float arm, and an argument expression with side effects runs once. This rule requires evidence for that argument occurrence. Existing singleton membership uses ECMAScript's signed-zero-sensitive comparison. [SameValue](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-samevalue)

Through an erased receiver, an ordinary Number can enter an overload parameter of type `uint8 | undefined` when the evaluated Number fits `uint8`. A stored array or named spread contributes its actual values under the same rule. An unrelated object overload leaves this call valid. An exact Number overload still wins, and 256 cannot enter the `uint8` arm. A Number already read as 9007199254740992 has that value at a `uint64 | undefined` boundary. The source literal `9007199254740993` at a known `uint64` construction site retains all its digits. Lookup, iteration and getters each run in their ordinary order, and the winning parameter performs the conversion.

The same-scope overloads `pick(x: Animal): string` and `pick(x: Dog): number`, where `Dog extends Animal`, are a declaration error. A caller can hold a Dog in an Animal binding, and the Dog body could return a number where the wider signature promises a string. For concrete signatures, compare calls supplying the required fixed arguments and calls supplying every fixed argument and one element per dynamic array rest. Each narrower argument must agree with its counterpart or refine it by class inheritance. At least one argument must refine it. If ordinary ranking selects the broader signature for the broader list and the narrower one for the narrower list, the narrower result must fit the broader result. This also covers multiple rest parameters and a rest left empty. For example, appending `...tags: [].<string>` to both signatures still allows the same Dog to select the numeric body. An API that produces both results can declare their union on the wider arm or give the operations separate names. A generic case or a conversion-dependent change in rank needs its own evidence. [Allen et al., Return Type Rule](https://people.mpi-sws.org/~skilpat/papers/multipoly.pdf)

An implicit generic call can make the same result promise. With a fallback `pick<T: type>(x: T): T` and a concrete `pick(x: Dog)`, the result a caller can rely on uses the type inferred at the broader call. Two overloads can also infer the same tag independently while a different class argument changes the winner. The declaration check preserves the result at both calls. [Generic overload result contracts](generic-overload-results.md)

A partially occupied rest list can expose the same problem. Consider a broader arm with an Animal rest followed by a string rest and a narrower arm with two required Dogs followed by a boolean rest. Two Dogs can fill the broad Animal rest while both trailing rests stay empty. Neither sampling zero elements nor sampling one element of every rest describes that call. Align a proper subclass position with its broader position, find the shortest sequences on both sides that determine the argument types, and apply ordinary ranking to the resulting lists. Independent omissions have no ordering significance. A rest can absorb several required arguments. Two optional strings following the Dog rest can both explain the same supplied string. Either placement presents the same arguments to overload resolution. Count this as one typed sequence. When equally short alignments supply different argument types, check each distinct pair of lists with ordinary overload resolution. A single pair of uniquely winning calls establishes the result obligation. [Comparing equally short overload placements](shortest-overload-placements.md) includes an example in which only one argument order changes the selected body.

A borrow can accompany a change in another argument. For example, both arms may take `ref count: uint8`, while their by-value parameter types are Animal and Dog. Both calls pass the same storage location, and the Dog can still select a body with an incompatible written result. Compare the borrow using its invariant storage type. An Animal location holding a Dog cannot thereby bind to `ref Dog`. A homogeneous reference rest supplies a sequence of locations of its declared element type. A fixed tuple reference rest such as `ref ...r: [uint8, string]` keeps the two location types in that order. An empty reference rest contributes none. Declaration checking reads and writes no storage. Calls continue to evaluate the location once and the selected body can write through it. [Rust variance of mutable references](https://doc.rust-lang.org/nomicon/subtyping.html)

An extent such as `ref ...r: [2].<uint8>` requires two borrowed locations. If both the Animal and Dog bodies accept those two locations, changing the by-value argument can select the Dog body. Its result must satisfy the Animal arm's written promise. The same applies if one arm spells the two borrows individually or divides them across fixed rests. A zero extent contributes no location. Different counts or different invariant storage types can keep overloads disjoint. Checking can carry a large extent as one count and still rank every supplied occurrence with its original receiver.

An ordinary `where k > 0` constrains entry into the body chosen by overload resolution. If a Dog selects that body with `k === 0`, the call throws before either body runs. A result clause checks a returned value on exit. Thus neither clause licenses an incompatible written result, even if a particular precondition is always false. A specialized callable case has its own applicability rules. Treating an ordinary clause as a filter would change which body runs and when its effects occur. Rust's match guards illustrate the different behavior of a construct that explicitly continues to another arm when its guard fails. [Rust Reference, match guards](https://doc.rust-lang.org/reference/expressions/match-expr.html#match-guards)

An inherited ordinary contract belongs to the overload that implements it. Suppose an abstract method takes `x: uint8` with `where x > 100`, and the class supplies one `uint8` body and one `string` body. Calling the string body with `"ok"` enters that body. Calling the numeric body with 20 fails before it runs. Changing the order of the declarations makes no difference. The same separation applies to static overrides and implemented interface signatures. If two bodies accept the same inputs and the interface specifies a numeric result with `where return > 100`, a string result context selects the string body with its own contract. A call through the numeric interface still checks the numeric result. An intervening override that omits a clause forwards its inherited contract. One that states a permitted weaker clause gives its own effective contract to further overrides. A single body implementing several contributing signatures keeps their alternative entry and joint result contracts. [Eiffel, contracts and inheritance](https://www.eiffel.org/doc/eiffel/Design_by_Contract_and_Assertions)

A generic factory that returns `new C.<T>()` reads the family currently held by `C`. If an uncalled factory captures a mutable Script-global, a later Script can replace it before the call. Its inferred result cannot promise an instance of the original class merely because that class introduced the name. Capturing `const Family = C` while its origin is known does preserve that promise. A known bad application through this capture fails during checking. A later call through a replaced binding checks the selected family, including its inherited getter obligations. [Constructor origins](class-origin-order.md)

Constructing an instance can leave a later subclass's declared members fully known. With `class E extends Error { code: uint8 = 0; }`, inserting `new E("ready")` before `class F extends E {}` preserves the early error on `new F().extra = 1`. An object message or a getter for `cause` can change a later heritage binding. The same rule follows the original constructor through an immutable alias and accounts for module evaluation order. [Construction effects and native error subclasses](native-construction-effects.md)

Two subclasses can both inherit the `text` overload from a method-only `Parent.<9>` even when `Parent` is a mutable Script binding. If the first application changes the binding, its subclass retains the original superclass and the next subclass reads the replacement. A partial method's computed name can make that change when the specialization is first built. [Superclass selection during initialization](class-origin-order.md#superclass-selection-during-initialization)

A base class selected by a callback can supply overloads a subclass cannot enumerate. If the subclass declares `m(local: uint8): number`, an inherited `m(next: boolean): boolean` can still accept `d.m(next: true)`. A superclass constructor can even install an own `m` on the instance. The receiving type and the method that actually runs each enforce their contracts. [Calling overloads across an unresolved superclass](open-method-overloads.md)

A saved method that already dispatches over inherited overloads reflects the signatures it can use now. If a base method changes from `n(s: string): string` to `n(flag: boolean): boolean`, the next `Reflect.typeOf(saved)` and the next checked assignment of that function see the boolean arm. The Type Object obtained before the change still describes the string arm. The design review also compares registration orders when a partial introduces the first base method of that name. [Saved methods and later base overloads](live-inherited-methods.md)

A plugin can introduce the first base overload after an application saves a derived method. If the new overload is compatible, `saved.call(d, "s")`, a previously bound callback, and a fresh `d.n("s")` reach the same body. The method keeps its identity and source, including its generator prototype. A method that escapes a failed class definition keeps the overloads it had during initialization. [First inherited overloads on saved methods](saved-partial-methods.md)

A partial may add a narrower method with an entry or result contract. The contract runs when that method wins. An explicit application such as `saved.<string>` retains its generic declaration even if a later ordinary call would select a string-specific overload. A declared conversion can establish an incompatible result before registration runs any converter. [Guarded and generic overloads on partial classes](partial-call-contracts.md)

A clause-free override with the same input types keeps the actual base method's predicates, including on a saved function. A partial registered during a call affects the next invocation. A suspended generator finishes under the contract it entered with. [Inherited predicates on equal-input methods](equal-partial-contracts.md)

An override may repeat or weaken an inherited entry condition. An override that adds `where x > 0` above an unrestricted base is rejected when the two methods meet, even if a partial supplies the base method later. Two factories can spell a condition identically and capture different limits. For `uint8`, `x > 0` and `x >= 1` agree. Passing 0.5 distinguishes them for `number`. [Admission of overriding entry predicates](override-entry-predicates.md)

If a base promises a result greater than its argument, a child that widens the entry still owes that result on every accepted call. A result-only override keeps the inherited entry. An explicit guard on a result can limit the promise to a particular domain. [Inherited result obligations](inherited-result-obligations.md)

A receiver declared `d: D` still supplies parameter types and labels for `d.n(2)`. If an ordinary write replaces `D.prototype.n` before lookup, the old function's `where` clause cannot reject that call. A write during argument evaluation comes too late to change the function already read. [Method lookup and entry predicates](method-predicate-lookup.md) covers saved methods, explicit signatures and live references.

A base method can destructure `{v}` and promise `return > v` even when the child names the whole object. A missing fixed property is read before the child body. A child that already binds it under another name supplies its initialized local. [Inherited object-pattern bindings](inherited-pattern-bindings.md)

For an inherited promise over `[, limit]`, a child can bind `[first]` or accept the whole iterable. Both obtain the limit from one traversal. A selected iterator finishes the required prefix before it closes. [Inherited iterator positions](inherited-iterator-positions.md)

A promise over `[[limit]]` reads the inner value while its outer iterator is still open. A child that binds a shorter inner pattern shares the same traversal. [Nested iterator bindings](nested-iterator-bindings.md)

An inherited promise can read a fixed property of an iterator element or an element of a property. The selected binding runs first. Remaining reads follow the effective contracts while each iterator element is available. [Mixed property and iterator bindings](mixed-contract-bindings.md)

If the base promises `return > v` for `{x: v = limit}`, a child can accept the whole object. An absent or undefined `x` reads the base's `limit` before the child body. A supplied value skips the lookup. Two bindings with equal primitive literal defaults can share a live local. [Declaring binding defaults](declaring-binding-defaults.md)

If a base method promises `return > N` and its override uses `m<_>`, the saved functions `m.<4>` and `m.<10>` enforce different promises. The base obtains `N` by matching its own selector against the arguments that selected each function. [Inherited specialization captures](inherited-selector-captures.md)

A plugin can supply that base promise after a child function has been saved. New calls use the published promise. A generator already running finishes under the promise it had on entry. The same specialization arguments must reach each intervening method for its ancestor's promise to apply. [Late publication of selector contracts](late-selector-contracts.md)

A partial can supply a subclass’s first own method for an inherited lookup. Saved base functions retain their bodies, and later lookups use the published descriptor. [Method ownership in partial classes](partial-member-ownership.md)

A partial can add a string overload to a subclass that inherits a numeric method. Both signatures remain available, including their argument labels and results. [Ordinary overloads added by a partial](partial-ordinary-overloads.md)

A narrower class overload keeps the result promised for each call its base previously accepted. A new argument label can admit a different call to the same body. [Result promises on displaced overloads](displaced-overload-contracts.md)

When an overload reorders parameter labels, an inherited result reads the live parameter that received the same supplied argument. A positional call and a named call can therefore use different parameters of the same body. [Argument correspondence in displaced results](overload-argument-correspondence.md)

An inherited result reads the selected method's initialized parameter when a shared call omits it. An explicit value can fail the same promise. [Defaults in displaced overload results](displaced-parameter-defaults.md) A shorter winning method can leave a declaring default with no selected local. Competing cases, receiver-scoped interface claims, and observing a declaring pattern through an iterator are covered in [Inherited method selection and completion](inherited-method-completion.md).

A partial adding a more specific base method must preserve the results already promised by the derived method. If a derived method promises a number for every `Animal`, an inherited overload that would return a string for a `Dog` cannot join it. The same obligation applies to static methods. A partial extending a different constructor or matching a different generic application can proceed. [Late partials and inherited contracts](late-partial-contracts.md)

A partial and a subclass can arrive through different modules in either order. The declaration that combines incompatible arms fails, including a class expression or a newly formed generic application. When several existing applications match a partial, a known conflict in any one rejects the contribution before its first member is installed. [Class families and partial registration](partial-family-contracts.md)

A computed name can run code, form a subclass, or register another partial. The name runs once per matching application. Earlier methods in the same partial become visible only after the entire registration succeeds. If the final name throws, a caller can still use a method installed by a separate registration that completed inside that name. [Publishing a partial class](partial-method-publication.md)

In `const x: Box.<uint16> = new Box.<uint8>(1)`, the receiving annotation can initialize a specialization before the expression reads `Box`. If both applications have established identities and successful construction yields the allocated instance, the mismatch is an early type error. An ordinary constructor permitted to return a different object can instead return a `Box.<uint16>`. The receiving annotation checks that actual object.

Two arms of one set that are ambiguous for some argument list are a TypeError at the class that declares the second, as they are in one scope. And overload resolution runs when the call does, on the arguments' values, so an arm one class adds can take a call that the checker typed against another class's arm. Where the run time may choose one arm over another for arguments both accept, the one it chooses must return a subtype of the other's return, as an override must:

```js
class Animal {}
class Dog extends Animal {}
class A {
  f(a: Animal): string { return 'animal'; }
}
class B extends A {
  // f(a: Animal, b: string = 'b'): string { return b; } // TypeError: ambiguous with A's f for f(animal)
  // f(a: Dog): uint8 { return 1; } // TypeError: a call typed against A may run it, and uint8 is not a string
  f(a: Dog): string { return 'dog'; } // fine: a Dog is an Animal, and either arm returns a string
}
```

This is the condition that Castagna's calculus for overloaded functions with late binding, and Fortress's Return Type Rule, place on a set whose arm is chosen by the run-time type of its argument.

A derived method whose parameter list matches a base signature exactly overrides it. Overloading on return type is allowed between sibling declarations in one class, but a derived class cannot reuse a base's parameter list with an unrelated return type.

```js
class A {
  f(a: uint8): uint8 {}
}
class B extends A {
  f(a: uint8): uint8 {} // Overrides
  // f(a: uint8): string {} // TypeError: cannot change the return type of an inherited signature
}
```

The reason is that return type overloads resolve against the call site's expected type, which is static, while overriding dispatches on the receiver, which is dynamic. If both keyed on the same parameter list, three things would follow. The derived declaration would be a sibling overload rather than an override, so which body runs would depend on what the result is assigned to, for the same receiver and arguments, and the derived body would be unreachable through any base-typed reference. A call through ```any``` or reflection, having no expected type to resolve against, would become ambiguous the moment a subclass was declared elsewhere. And a dispatch slot, which is keyed on a name and parameter types, has no room for a return type. Rename the method or differentiate it by parameters instead.

Fields do not overload. A field is declared once along a class chain, so a subclass redeclaring a typed field it inherits is a TypeError, whether or not the redeclaration changes the type. A typed field has one declared type, which subtyping, ```readonly``` and the typed store all read, and a value type class's layout would otherwise place the field twice. A different value for an inherited field is assigned in the constructor:

```js
value class A {
  x: uint8 = 1;
}
value class B extends A {
  x: uint8 = 5; // TypeError: B redeclares x, a typed field it inherits from A
}
value class C extends A {
  constructor() {
    super();
    this.x = 5;
  }
}
```

#### Covariant Return Types

A derived return type that is a subtype of the base's is a different thing: it refines one signature rather than declaring a second. There is one dispatch slot and one reachable body, and every base-typed caller still receives a value of the base's return type.

```js
class Animal {
  clone(): Animal {}
}
class Dog extends Animal {
  clone(): Dog {} // Covariant: one signature, refined
}

const d: Dog = new Dog().clone(); // Dog, no cast
function breed(a: Animal): Animal {
  return a.clone(); // Animal, and a Dog at runtime
}
```

The same holds inside a union, and of a class that implements an interface or fills in an abstract method. A class extends and implements what it writes while its own members are checked:

```js
interface Chain { next(): Chain | null; }
class Link implements Chain {
  next(): Link | null { return null; }
}

abstract class Shape { abstract scaled(by: float32): Shape; }
class Circle extends Shape {
  radius: float32 = 1;
  scaled(by: float32): Circle {
    const c = new Circle();
    c.radius = this.radius * by;
    return c;
  }
}
new Circle().scaled(2).radius; // 2
```

Covariance is permitted when the derived return type is assignable to the base's **and no conversion is applied at the return**. Between value types that means the same type, since distinct value types are never assignable. Between metadata parameterizations of one type it means every meta type's ```conversionFactor``` yields ```1``` or is absent. Between reference types it means a subclass. A conversion at the return would make the value depend on the static type of the call site, which is the same hazard the rule above avoids.

That admits class subtyping and metadata refinements that don't change representation:

```js
class Sensor {
  read(): float32 {}
}
class Thermometer extends Sensor {
  read(): float32.<{ bounds: 0<.. }> {} // Same representation, refined constraint
}
```

And it rejects two cases. Numeric types are unrelated, so one never covariantly refines another:

```js
class A {
  f(): uint16 {}
}
class B extends A {
  // f(): uint8 {} // TypeError: uint8 is not assignable to uint16
}
```

So does a unit refinement, even though ```Dimensions.subtype``` accepts it, because its ```conversionFactor``` is not ```1```:

```js
class Rangefinder {
  distance(): Meter {}
}
class LaserRangefinder extends Rangefinder {
  // distance(): Kilometer {} // TypeError: Dimensions.conversionFactor is 1000, not conversion free
}
```

Parameters need no variance rule. A derived method with different parameter types declares an overload, per the resolution above, rather than overriding anything.

`new.target` currently has static type `any`. An ordinary call supplies `undefined`. During construction, `Reflect.construct` can supply a constructor unrelated to the class whose body is running. [Constructor operands and mixins](constructor-operands.md)

Override return compatibility uses the declared return where present and the published inferred return otherwise, on both sides. Publication must be established before dependent comparisons are final. Removing a redundant return annotation cannot remove an override error. A genuinely unknown return remains unknown, and a different parameter signature still introduces an overload.

### Constructor Overloading

Constructor declaration ambiguity includes different formal parameter counts when defaults, optional parameters or rests admit a common argument list. Use ordinary specificity: sharing an argument count alone is not ambiguity. A proved conflict is reported at the class even without a construction.

```js
value class MyType {
  x: float32; // Able to define members outside of the constructor
  constructor(x: float32) {
    this.x = x;
  }
  constructor(y: uint32) {
    this.x = float32(y) * 2;
  }
}
```

Implicit casting using the constructors:
```js
let t: MyType = 1; // float32 constructor call, by the literal ranking
let u: MyType = uint32(1); // uint32 constructor called
```

Constructing an array whose elements are all the same value. The argument of an array type's constructor is the source of its elements, so a single value is given with ```fill```, and the literal converts through the constructor as it does at any other store:
```js
let t = new [5].<MyType>().fill(1); // five of MyType(1)
```

### Derived Constructors

The constructor of a derived class has no ```this``` until ```super()``` makes one, and ```super()``` can do that once. JavaScript finds a mistake here when the class is constructed. In typed code a constructor doesn't compile if a path through it uses ```this``` first, ends without the call, or makes the call a second time:

```js
class Shape {
  name: string;
  constructor(name: string) { this.name = name; }
}
class Circle extends Shape {
  radius: float32;
  constructor(radius: float32, name: string | null) {
    // this.radius = radius; // TypeError: this is used before super()
    if (name === null) {
      super('circle');
    } else {
      super(name);
    }
    this.radius = radius;
  }
}
```

Without the ```else``` the constructor could end with no ```this```, so it wouldn't compile. No condition is read, so ```if (c) super(1); if (!c) super(2);``` has to be written with an ```else``` too. Each constructor of an overloaded set makes its own call. A constructor that makes it from an arrow function is left to the run time. See [derived constructors](derived-constructor-initialization.md).

A constructor of a plain class can return an object of its own, which ```new``` then gives. The type of the construction includes that object's type, and leaves the class out if every path returns such an object. A singleton that returns its earlier instance and a class that returns a proxy of ```this``` keep the class as their type. See [what a construction gives](constructor-results.md).

### Implicit SIMD Constructors

Going from a scalar to a vector:

```js
let a: float32x4 = 1; // Equivalent to let a = float32x4(1, 1, 1, 1);
```

```vector.<T, N>``` declares a cast operator from its own lane type ```T```, so the broadcast is one of the user-defined casts the conversions section preserves rather than a conversion between numeric types. It applies to a typed scalar as well as to a literal, and only from the lane type:

```js
let s: float32 = 2;
let b: float32x4 = s; // Broadcast, s is a float32 and so is the lane type
// let c: float64x2 = s; // TypeError: float32 is not the lane type of float64x2
let d: float64x2 = float64(s); // Cast first, then broadcast
```

Inherited contracts follow established constructor origins through parentheses and immutable lexical alias chains, including closed generic specializations. Resolve the lexical declaration and substitute its arguments consistently for members, constructors, overrides, abstract/interface obligations, operators, layout and permissions. Mutable or erased aliases, unknown mixin results and invalidated origins remain dynamic. This does not bypass initialization order, the class self-name's temporal dead zone, or cycle handling.

An `implements` clause includes call-signature obligations. An ordinary class with definitely non-callable construction cannot implement a callable interface; a method named `call` does not change that. Check an established returned function by normal signature compatibility. Unknown heritage, Function-derived construction with an unknown signature and unresolved constructor replacement results remain deferred to a typed boundary. The checker neither executes constructors nor grants callability because a class claims it.

### Classes and Operator Overloading

A compact syntax is proposed with signatures. These can be overloaded to work with various types. Note that the unary operators have no parameters which differentiates them from the binary operators.

See the [operator overloading proposal](https://github.com/tc39/proposal-operator-overloading) for more examples.

The [operator overloading](operatoroverloading.md) extension works these rules through a math library: operand resolution, scalars on the left of a user-defined type, and the SIMD intrinsics that make a matrix multiply compile well. What each operator yields for each built-in family, and of what type, is collected in [operators by type](operators.md).

```js
class A {
  operator+=(rhs) {}
  operator-=(rhs) {}
  operator*=(rhs) {}
  operator/=(rhs) {}
  operator%=(rhs) {}
  operator**=(rhs) {}
  operator<<=(rhs) {}
  operator>>=(rhs) {}
  operator>>>=(rhs) {}
  operator&=(rhs) {}
  operator^=(rhs) {}
  operator|=(rhs) {}
  operator+(rhs) {}
  operator-(rhs) {}
  operator*(rhs) {}
  operator/(rhs) {}
  operator%(rhs) {}
  operator**(rhs) {}
  operator<<(rhs) {}
  operator>>(rhs) {}
  operator>>>(rhs) {}
  operator&(rhs) {}
  operator|(rhs) {}
  operator^(rhs) {}
  operator~() {}
  operator==(rhs) {}
  operator<(rhs) {}
  operator<=(rhs) {}
  operator>(rhs) {}
  operator>=(rhs) {}
  operator!() {}
  operator++() {} // supplies the new value for ++a and a++
  operator--() {} // supplies the new value for --a and a--
  operator-() {}
  operator+() {}
  get operator[]() {}
  set operator[](...args, value) {}
  operator T() {} // Implicit cast operator
}
```

Use `operator==` for loose equality. Inequality derives from it. Short-circuiting logical expressions retain their normal evaluation rules. Prefix and postfix updates use the same declaration and the expression selects the new or old value respectively.

<!-- run -->
```js
class Counter {
  constructor(n) { this.n = n; }
  operator++() { return new Counter(this.n + 1); }
  operator==(rhs: Counter) { return this.n === rhs.n; }
}
let current = new Counter(1);
const before = current++;
const after = ++current;
if (before.n !== 1 || after.n !== 3 || !(before != after)) throw new Error();
if (after != new Counter(3)) throw new Error();
```

The strict equality operators ```===``` and ```!==``` are not overloadable and always retain their identity semantics. What identity means follows from the type. A reference type's identity is the reference, so two distinct objects are never ```===```. A value type's identity is its value, as it already is for ```uint8``` and ```string```, so two value type class instances are ```===``` exactly when their fields are, compared field by field as the keyed collections section describes.

Loose equality checks for absence before looking up an operator. In `p != null`, `undefined == p` and `p == q` with two nullable variables, if either value is nullish the usual JavaScript loose equality rule decides. Even an `operator==` with a nullable parameter is called only when both values are present.

An impossible strict-equality guard requires evidence about the two captured values. In `saved === new Ticket()` an established ordinary constructor returning its new receiver cannot return the object already read. In `new Ticket() === saved`, the constructor could have assigned `this` to `saved`. A value class can compare equal in either order. The [identity and evaluation order rules](fresh-identity.md) also govern switch labels and surviving WeakMap entries.

<!-- run -->
```js
value class Vector2 { // A value type
  x: float32;
  y: float32;
}

const a: [10].<Vector2>; // Inline, contiguous
a[0] = a[1]; // Copies the value
a[0] === a[1]; // true, the fields are equal

const b: [10].<Vector2 | null>; // Nullable elements
b[0] = new Vector2();
b[1] = new Vector2();
b[0] === b[1]; // true, both values have the same fields
```

An element of a value type array is a value, not a location, so ```===``` on two elements never asks where they live. Use ```==``` to invoke a class's own equality operator when it should mean something looser than exact fields.

Compound assignment operators (```+=``` and the rest of the assignment forms) are invoked as method calls on the left-hand side. The binding itself is never reassigned, so they work on ```const``` bindings, and the value of the expression ```a += b``` is whatever the operator returns, allowing operators to return ```this``` for chaining.

Examples:

```js
value class Vector2 {
  x: float32;
  y: float32;
  constructor(x: float32 = 0, y: float32 = 0) {
    this.x = x;
    this.y = y;
  }
  length(): float32 {
    return Math.hypot(this.x, this.y); // uses Math.hypot(...:float32): float32 due to input and return type
  }
  operator+(v: Vector2): Vector2 { // Same as [Symbol.addition](v: Vector2)
    return new Vector2(this.x + v.x, this.y + v.y);
  }
  operator==(v: Vector2): boolean {
    const epsilon = 0.0001;
    return Math.abs(this.x - v.x) < epsilon && Math.abs(this.y - v.y) < epsilon;
  }
}

const a = new Vector2(1, 0);
const b = new Vector2(2, 0);
const c = a + b;
c.x; // 3
```

Again this might not be viable syntax as it dynamically adds an operator and would incur performance issues:
```js
var a = { b: 0 };
a[Symbol.additionAssignment] = function(value) {
  this.b += value;
};
a += 5;
a.b; // 5
```

#### Static Operator Overloading

Classes can also implement static operator overloading.

For `A += 5`, lookup begins on the class `A` itself. A declared static compound operator receives `A` as `this`, even if a base class supplies the method. Its result is the expression result. The binding still holds the class.

```js
class A {
  static x = 0;
  static operator+=(value) {
    this.x += value;
  }
}
A += 5; // A.x is 5. The binding A itself is not reassigned
```

This is kind of niche, but it's consistent with other method definitions, so it's included.

### Class Extension

A partial class names an existing lexical target and introduces no binding. Known non-class targets are early errors across nested scopes and immutable aliases; valid outer classes and class aliases remain usable. Shadowing follows ordinary lexical resolution, and dynamic targets keep runtime checking.

A partial can add a conversion to an existing class. A saved overload uses it on calls after the partial successfully registers. A failed registration publishes none of its conversions. [Conversion operators in partial classes](partial-conversion-publication.md)

A ```partial class``` re-opens an existing class - one declared earlier, in another module, or an intrinsic - to add methods and operators to it. The ```partial``` keyword is required: a bare re-declaration of an already-declared class is a TypeError, not a silent extension, so a program can never fork a class's behavior by accident.

A partial that contains a known member-name collision is rejected as one declaration. Suppose `B` defines `m`, `D` extends `B`, and a later Script tries to add both `fresh` and `m` to `D`. After the resulting `TypeError` is caught, an existing instance still uses `B.m`, and `D.prototype` has neither new property. A later valid partial can add `fresh`. For a generic class the check includes its existing matching applications and protects future applications from the rejected contribution. A computed key does not run merely to check for a different, already established collision.

```js
// In MyClass.js, extending the Vector2 defined above:
partial class Vector2 {
  operator==(v: MyClass) {
    // equality check between this and MyClass
  }
  operator+(v: MyClass) {
    return v + this; // defined in terms of the MyClass operator
  }
}
```

A partial class adds no fields and does not re-open the constructor, so a class's layout is fixed by its primary declaration and array views over it stay well-defined; a field, a static block, or a ```constructor``` in a partial class body is a TypeError, not a member silently left out.

A part may use the private members of its class where it is written in the file that declares the class. The names are the class's own, so a part reads a private field and makes a brand check exactly as the class body would. A part in any other file has no access to them, as no other code has: whoever can edit the declaring file could have written the member into the class body, and nobody else can reach what the class keeps private.

```js
// queue.js
class Queue {
  #items: [].<string> = [];
  push(item: string) { this.#items.push(item); }
}
partial class Queue {
  get length() { return this.#items.length; }   // the same #items
  static isQueue(o) { return #items in o; }     // the same brand
}

// elsewhere.js
// partial class Queue { peek() { return this.#items[0]; } }
// TypeError: a partial class names the private member "#items" of "Queue",
// which it may do only in the source text that declares the class
```
 The metadata shapes the [decorators](decorators.md) extension appends to are extended with ```partial interface```, which may contribute members because an interface declares a shape and adds no instance state.

A partial class takes no type parameter list of its own. A partial of a generic class sees the class's parameters and names them as the class body does, and ```partial class Box<T: type>``` is a SyntaxError.

Adding a method or operator the class already has, whether from its primary declaration or another module's partial, is a TypeError at the second declaration - the same rule the operator table uses - so extension is order-independent and two modules cannot silently shadow each other.

Partial registration and interface admission have distinct timing. A later partial cannot repair a nongeneric primary that already fails its `implements` obligation; registered partials can contribute when a generic application is completed. See [partial registration and interface admission](local-partial-admission.md) for the decision and examples.

### Sealed Classes

A ```sealed``` class restricts ```extends``` to the file that declares it, a module or a script. The set of direct subclasses is therefore fixed, and it is read from the source text: every class there that extends the sealed one counts, whether it is a declaration, a class expression, or a class in a function. So an importer knows the set before anything runs, which lets the compiler treat the class as a closed set of cases:

```js
sealed abstract class Node {
  position: uint32;
}
class NumberNode extends Node { value: float64; }
class UnaryNode extends Node {
  op: string;
  operand: Node;
  constructor(op: string, operand: Node) {
    super();
    this.op = op;
    this.operand = operand;
  }
}
class BinaryNode extends Node {
  op: string;
  left: Node;
  right: Node;
  constructor(op: string, left: Node, right: Node) {
    super();
    this.op = op;
    this.left = left;
    this.right = right;
  }
}

// In another module:
// class Extra extends Node {} // TypeError: Node is sealed
```

A module can export its sealed base and an open child. Another module may extend the child. Extending the base directly is an error, including through a renamed import, a re-export, or a generic application. The module that contains a class expression owns its declaration even when another module calls the enclosing factory. When the superclass comes from a computation, the engine checks the selected constructor after evaluating that expression and before running any subclass elements. A script closes its sealed classes where its text ends, so a later script, a module and any ```eval``` that extend one get a TypeError. [The subclasses of a sealed class](sealed-hierarchies.md) compares the alternatives.


A sealed class is a reference type: its instances are held and passed by reference, which is what lets a ```Node```-typed field, parameter, or return hold any subclass and a ```switch``` dispatch over them. So the child fields are plainly ```Node```, closing the recursive cycle without a modifier or a sigil — as any class that is not a value class closes it. A value class cannot hold itself, per the type aliases and recursion section, since its optional form ```T | null``` is inline and so still infinite.

Only subclassing is restricted. The class extension syntax above, which appends methods to an existing class, remains available on a sealed class from any module, since it adds no cases. Applying a mixin to a sealed class from outside its module creates a subclass and is therefore a TypeError.

A subclass of a sealed class may itself be sealed or left open. Exhaustiveness, described in the control structures section, is always over the *direct* subclasses; an open direct subclass covers all of its own descendants through the ```instanceof``` test that selects it. Of a generic sealed class, only the subclasses of the tested application count: with ```class Num extends Result.<uint8>```, a ```switch``` over a ```Result.<string>``` has no case for ```Num```.

A sealed class is the proposal's closed hierarchy. Combined with type objects being values, it gives a sum type without a new construct: the cases are the subclasses, and their type objects are the case labels.

### Abstract Classes

A bodyless instance getter or setter in an abstract class can spell out `abstract`. Each is a separate obligation. A subclass can implement just the getter when the base declares only a getter.

<!-- run -->
```js
abstract class Shape {
  abstract get area(): number;
}
class Square extends Shape {
  get area(): number { return 9; }
}
if (new Square().area !== 9) throw Error();
```

An implementation must match the obligation's instance property identity and member kind, with a compatible full signature. Each arm of an abstract method is an obligation of its own. An arm with other parameter types that is not compatible is an overload beside it, not an implementation of it, so a concrete class that declares only ```area(scale: number)``` still leaves ```area()``` unimplemented, while an abstract subclass may add such an overload for a class below it to complete. A static method or a field with the same name does not implement an abstract instance method. Getter and setter obligations are distinct, and computed Symbol keys retain their identity. Generator implementations are compared through their `Generator` or `AsyncGenerator` carrier return, and async implementations through their `Promise` return. Compatible inherited implementations count unless masked by a nearer declaration. An abstract redeclaration obeys ordinary signature compatibility and return covariance before becoming the nearest contract for its subclasses; `uint8` is not a covariant replacement for `number`. Determinable failures are early errors even inside an unused function.

A checked call through an abstract method with fixed value parameters uses the names and defaults in the selected declaration. A compatible body may declare fewer parameters and can still inspect every supplied argument.

```js
abstract class Reporter {
  report(ok: boolean, final: boolean): string { return "flags"; }
}
abstract class Sample extends Reporter {
  abstract report(first: uint8, second: uint8): string;
}
class Pair extends Sample {
  report(value: uint8): string {
    return String(value) + "/" + arguments.length + "/" + String(arguments[1]);
  }
}
function describe(sample: Sample) {
  return sample.report(second: 9, first: 3);
}
describe(new Pair()); // "3/2/9"
```

The inherited Boolean overload still handles two Booleans. A later subclass that provides a matching two-argument implementation gets the ordinary call. When ordinary dispatch finds no match, a shorter body can receive the call if it implements this abstract declaration and the supplied values satisfy the full contract. Equally long implementations compete over their declared parameters. An unresolved choice between different lengths is ambiguous. The body receives the original receiver and every argument in parameter order. A concrete default still applies to an explicit `undefined` that the abstract parameter accepts. Starting a `super` lookup above the shorter body cannot reach it.

When an argument forces runtime selection through an abstract API, the checked signatures still refer to the classes of their own lexical activation. Two calls to a factory can create different classes from the same declaration. Passing an instance from the second call cannot change the contract captured by the first. A fresh numeric argument retains its exact digits at its receiving type, including a numeric alternative in a union.

A concrete receiver can use both its implementation's own parameter names and an inherited abstract call shape. When both declarations accept a call, its implementing concrete declaration governs. Through the abstract type, the abstract API governs. A bare optional at the end stays absent whether the call names another argument or passes it by position. A later argument or declared default can require an interior `undefined` placeholder.

```js
abstract class Sink {
  write(sample: uint8, level: uint8 = 9): string;
}
class Log extends Sink {
  write(value: uint8, local: uint8 = 7): string {
    return arguments.length + "/" + String(arguments[1]) + "/" + local;
  }
}
function report(sink: Sink) { return sink.write(sample: 3); }
function explicit(sink: Sink) { return sink.write(3, undefined); }
report(new Log());       // "2/9/9"
explicit(new Log());     // "2/undefined/7"
new Log().write(3);      // "1/undefined/7"
```

For a checked receiver, arguments whose types become known during evaluation can still select the visible method by its names. For example, `sink.write(level: readLevel(), sample: readSample())` evaluates the level first and the sample second, then puts the sample in position zero. A wrong value or a tie fails before body entry. Calls through `any` and reflective calls continue to use the actual function's overloads.

An ```abstract``` class cannot be instantiated: ```new Shape()``` on one is a TypeError. It exists to be extended, carrying shared implementation and declaring the members its subclasses must supply. An ```abstract``` method is a signature with no body; a concrete subclass must implement every inherited abstract method, or itself be declared ```abstract```. An abstract member may be a method, getter or setter signature. Abstract fields are not part of the proposal; an interface can require a property independently of how a class implements it.

```js
abstract class Shape {
  abstract area(): number;
  abstract perimeter(): number;

  // Concrete members are inherited normally.
  describe(): string {
    return `area ${this.area()}, perimeter ${this.perimeter()}`;
  }
}

class Circle extends Shape {
  radius: number;
  constructor(radius: number) {
    super();
    this.radius = radius;
  }
  area(): number { return Math.PI * this.radius * this.radius; }
  perimeter(): number { return 2 * Math.PI * this.radius; }
}

// new Shape(); // TypeError: Shape is abstract
// class Square extends Shape {} // TypeError: Square must implement area and perimeter
```

An abstract class is a reference type. Its purpose is polymorphic dispatch through the hierarchy — a ```Shape```-typed binding holds any subclass and ```this.area()``` resolves at run time — which is reference-type behavior, so an abstract class is never a value type and neither is a subclass reached through it. It may declare a constructor, invoked by a subclass through ```super()```, even though it can never be the target of ```new``` directly. Abstract differs from an interface in carrying implementation: an interface is pure signature, while an abstract class combines abstract members with concrete methods, fields, and constructors, which is the tool for a partial implementation that a family of subclasses completes.

A direct construction is an early type error when its target is proved to be an abstract class, including through a stable constructor alias or a specialization whose declaration is known. For example, `const K = Shape; new K()` has the same restriction as `new Shape()`. This is separate from construction capability: an abstract base remains a valid `extends` target and its constructor may run through `super()` with a concrete `NewTarget`. Reassignment, shadowing, `any`, decorators and other unknown transformations withdraw an origin proof; a factory result is not identified by its return type alone. No constructor or reference is evaluated to establish the identity.

The class modifiers ```abstract```, ```sealed``` and ```dynamic``` may be written in any order. Repeating a modifier is an error, and ```sealed``` together with ```dynamic``` is an error: the closed hierarchy exists to be matched and laid out by shape, which is exactly what ```dynamic``` opts out of. ```value``` combines with none of them, each being a reference type, and a modifier and the word after it are written on one line.

### Reference Types

A typed class that is not declared ```value``` is held and passed by reference. Its instances alias, ```===``` on two of them compares references rather than fields, ```[10].<T>``` is ten references, and a bare field of its type is a non-null reference to any subclass.

```js
class Node {
  value: uint32;
  next: Node | null; // One pointer, and it aliases
}
```

It is an object, so it has none of what belongs to a value. It has no default, so ```let n: Node;``` is an error where it is written. It has no layout, whatever its fields are: ```Node.byteLength``` throws, a placement ```new``` of it is a TypeError, a field of it has no offset to reflect, and neither ```shared Node``` nor ```SoA.<Node>``` is a type. [Memory layout](memorylayout.md#which-types-have-a-layout) has the list.

The distinction is the one C# and Swift draw between ```struct``` and ```class```: made once at the declaration rather than at each use, and the [class section](#class-value-type-and-reference-type-behavior) gives the reasons it is written and not derived. Two things a value cannot be are ordinary classes for that reason. A class that contains itself has no finite inline layout, since ```T | null``` is inline storage per [memory layout](memorylayout.md#optional-values), so a recursive class is not a value class. And a typed class meant to be subclassed and held polymorphically is not one either: a field of a value class's type has no room for a subclass.

There was a modifier for this, ```reference```, when a class of value-typed fields was a value unless it said otherwise. A class now says when it is a value, so the modifier restated the default and is gone.

Unlike a ```dynamic``` class, such a class stays sealed in the ```Object.seal``` sense. What it has and a value class has not is identity, which is what makes aliasing meaningful; what it gives up is inline storage and a layout, not typing: the fields are still typed and still checked.


```abstract``` composes with ```sealed```. A ```sealed abstract class``` can be neither instantiated nor extended outside its module, so its concrete subclasses are a fixed, known set with no base case among them — the algebraic data type in full: a closed union whose members are the subclasses, matched exhaustively by the ```switch``` the control structures section describes.

```js
sealed abstract class Json {
  abstract render(): string;
}
class JsonNull extends Json { render(): string { return 'null'; } }
class JsonBool extends Json { value: boolean; render(): string { return this.value ? 'true' : 'false'; } }
class JsonNumber extends Json { value: float64; render(): string { return `${this.value}`; } }
// A switch over a Json value is exhaustive exactly when every subclass is covered.
```

Reflection reports the ```abstract``` modifier on the class and on each abstract method, so a tool can distinguish a required member from an inherited concrete one.

### Class Expressions and Mixins

Static members and static blocks use the enclosing class's constructor-side type for `this`, including anonymous and named class expressions. The type belongs to the class and its specialization, so an outer declaration name is not needed. Nested arrows retain that receiver; ordinary nested functions have their own receiver context.

A class expression takes the same annotations and type parameters as a declaration. Generic parameters are declared with ```<...>``` and applied with ```.<...>``` as everywhere else:

```js
const Box = value class <T: type extends value> {
  value: T;
  constructor(value: T) {
    this.value = value;
  }
};
const a = new Box.<uint8>(0);
```

The checker doesn't know what such a class extends when the base comes from a call. A test of a value for the class, or of an instance of it for another class, can then go either way, and in the branch the value has the members of both. See [testing a class whose superclass isn't known](unknown-superclasses.md).

A mixin can take a base as a value or as a reified type argument. This value-class mixin uses the type argument directly in `extends`. Its default derived constructor forwards the arguments supplied to the resulting class.

```js
function Serializable<Base: type extends value>() {
  return value class extends Base {
    serialize(): string {
      return JSON.stringify(this);
    }
  };
}

value class Point {
  x: float32;
  y: float32;
}
value class SerializablePoint extends Serializable.<Point>() {}
new SerializablePoint().serialize(); // '{"x":0,"y":0}'
```

The `value` bound admits value types. Class formation then requires a value-class base or a fixed-length array of value elements. For example, `Serializable.<uint8>()` reaches the heritage check and throws. A reference-class mixin can take an ordinary constructor value with `function M(Base) { return class extends Base {}; }`. Each class's layout and inherited members follow from the base selected for that evaluation.

A consumer can require construction with `new (id: uint8) => Text` or `{ new(id: uint8): Text }`. A quoted `"new"(): Text` describes a call to `holder.new()`. A class can expose both with different parameters and results. The migration command quotes ordinary methods written under the earlier grammar. [Constructor operands and mixins](constructor-operands.md) | [Construct signatures and migration](construct-signatures.md)

A mixin can declare a promise on the class it returns with `return class extends Base implements Text {}`. The resulting class verifies the local and inherited declarations against that interface. [Mixin result overloads and interface claims](mixin-result-overloads.md)

### SIMD Operators

Mask method values have callable types: `any()` and `all()` return `boolean`, while `select` accepts two vectors of one type with the mask's lane count and returns that vector type. A scalar input is incompatible before the selected lane type is inferred. Both arguments are still evaluated eagerly.

All SIMD types would have operator overloading added when used with the same type.
```js
let a = uint32x4(1, 2, 3, 4) + uint32x4(5, 6, 7, 8); // uint32x4
let b: boolean32x4 = uint32x4(1, 2, 3, 4) < uint32x4(5, 6, 7, 8); // boolean32x4
```

Lane access, the ```v.xyz``` and ```v.rgba``` component accessors, permutation, and masks are covered in the [SIMD](simd.md) extension.
It's also possible to overload class operators to work with them. Whether such an operator compiles to the SIMD instructions it describes depends on conditions the [operator overloading](operatoroverloading.md) extension sets out: value type storage, natural alignment, lane indices as compile-time value generic arguments, and inlining of the operator itself.

### enum Type

A known non-numeric enum requires an explicit first initializer in every lexical scope, including an unused body. Numeric default starts, empty enums and valid later omissions retain their rules; unresolved generic underlying types defer to specialization.

Enumerations with ```enum``` that support any type including functions and symbols.
```js
enum Count { Zero, One, Two }; // Starts at 0
let c: Count = Count.Zero;

enum Count { One = 1, Two, Three }; // Two is 2 since these are sequential
let c: Count = Count.One;

enum Count: float32 { Zero, One, Two };

enum Counter: (float32) => float32 { Zero = x => 0, One = x => x + 1, Two = x => x + 2 }
```

An ```enum``` declared without a ```: Type``` annotation has underlying type ```int32```, so the enumerators of ```Count``` above are ```int32``` values numbered from 0.

An enum type is a subtype of its underlying type, so no conversion happens at all: a ```Count``` is usable wherever its ```int32``` is, so arithmetic, indexing, and comparison on enum values need no cast. The reverse is explicit — ```Count(n)``` constructs the enumerator whose underlying value is ```n```, a checked conversion that is a ```TypeError``` when ```n``` is not one of the enumeration's values. Where the value of ```n``` is known the answer is too, so ```Count(7)``` and ```Count('One')``` don't compile. This one-way rule, as in C#, Rust, and Swift, is what lets a bitmask index like ```comp / 32``` read directly while ```Component(id)``` stays a deliberate, validated step.

An enumerator is checked where a declared type receives it as any value of its enum is, so ```const b: boolean = Count.Zero``` and ```let s: string = Count.Zero``` don't compile, as they wouldn't for a ```c: Count```, while ```let n: int32 = Count.Zero``` and ```let z: Count.Zero = Count.Zero``` do. The string case is an error even though the boundary would convert the value to ```"0"``` when it runs: the text is written ```String(c)```, and the key ```Count.toString(c)```.

Custom sequential functions for types can be used. (Note these aren't closures):
```js
enum Count: float32 { Zero = (index, name) => index * 100, One, Two }; // 0, 100, 200
enum Count: string { Zero = (index, name) => name, One, Two = (index, name) => name.toLowerCase(), Three }; // "Zero", "One", "two", "three"
enum Flags: uint32 { None = 0, Flag1 = (index, name) => 1 << (index - 1), Flag2, Flag3 } // 0, 1, 2, 4
```
An enumeration that uses a non-numeric type must define a starting value. Each subsequent value without an initializer is computed by applying the prefix increment operator to the previous value. (The previous enumerator itself is not modified). If neither a sequential function nor a prefix increment operator, ```operator++()```, exists for the type then the next value will be equal to the previous value. A sequential function applies to its own enumerator and to every following enumerator without an initializer, until another sequential function replaces it; an initializer that is not a sequential function sets its enumerator's value without disturbing the function for those after it.

```js
// enum Count:string { Zero, One, Two }; // TypeError Zero is undefined, expected string
enum Count:string { Zero = '0', One, Two }; // One and Two are also '0' because string has no prefix increment operator
```

```js
class A {
  constructor(value) {
    this.value = value;
  }
  operator++() { // prefix increment
    return new A(this.value + 1);
  }
}
enum ExampleA: A { Zero = new A(0), One, Two }; // One = ++Zero, Two = ++One using the prefix increment operator.
```

Index operator, by position and by name:
```js
enum Count { Zero, One, Two };
Count[0]; // Count.Zero
Count['Zero']; // Count.Zero

enum Sparse: uint8 { A = 10, B = 20 };
Sparse[0]; // Sparse.A — the first enumerator, not the one whose value is 0
Sparse(10); // Sparse.A — lookup by VALUE is the reverse conversion, and already has a spelling
// Sparse[10]; // TypeError: 10 is not a position of Sparse, and Sparse(10) finds an enumerator by its value
// Count.Zreo; // TypeError: Zreo is not an enumerator of Count
```

The numeric index is the enumerator's **position**, which is the order ```keys()```, ```values()```, and ```entries()``` share. Looking one up by its underlying value is what calling the enum does, so an index that repeated it would leave the enumeration with no way to be read in order.

An enumeration has the members its declaration lists and nothing can add one, so reading one that isn't there doesn't compile, in an expression, an annotation, a ```match``` clause or an object pattern without a default. ```'Zreo' in Count``` asks whether a name exists, and ```Count[key]``` with a key the checker can't establish is looked up when it runs. Updating a ```c: Count``` with ```c++``` doesn't compile either, the result being an ```int32```. See [the closed set of an enum](enum-closed-set.md).

Get ```enum``` value as string:

```js
Count.toString(Count.Zero); // 'Zero'
```

```toString``` maps a value to its key. String interpolation instead sees the underlying value: for a ```string```-underlying enum, ```${c}``` yields that enumerator's underlying string through the conversion above, so getting the key name is what ```toString``` is for.

There's no expression form. Enumerations are static declarations, as they are in C#, Java, Rust, and Swift, which is what lets an engine treat an enum-typed value as its underlying primitive and lets a ```switch``` over one be checked exhaustive. Dynamically built name-to-value mappings are what ```Map``` is for, and reflection exposes a declared enum's entries.

Similar to ```Array```, enumeration objects share a common prototype, written here as %Enum.prototype%, with a number of reserved functions:

```js
%Enum.prototype%.keys() // Array Iterator with the string keys
%Enum.prototype%.values() // Array Iterator with the values
%Enum.prototype%.entries() // Array Iterator with [key, value]
%Enum.prototype%.toString(value) // the enumerator's key, e.g. 'Zero' for Count.Zero
%Enum.prototype%[@@iterator]() // entries
```

```forEach```, ```filter```, and ```map``` are deliberately not here. ```entries()``` composes with the Array methods to give all three — ```[...Count.entries()].forEach(...)``` — and this proposal has declined composable surface before, for the same reason it declines it elsewhere: a surface that can be written in terms of another is one more thing an implementation must get right and a reader must learn.

```toString``` takes the value as an argument rather than being a method on an enumerator, because an enumerator *is* a value of its underlying type — the one-way subtype rule is what lets ```comp / 32``` read directly — so it has no method of its own to override. ```@@iterator``` is ```entries``` rather than ```values```, the choice ```Map``` makes and the opposite of ```Array```'s, for their reason: what an enumeration holds is named values, and yielding a bare value discards the name.

These give the enumerator count at runtime, and reflection gives it wherever a constant is needed, since an enum is a static declaration:

```js
enum Component: uint8 { Transform, Velocity, Health };

[...Component.keys()].length; // 3, at runtime
Reflect.getReflection.<Reflect.Enum, Component>().size; // 3, compile-time evaluable
```

Being compile-time evaluable, the reflected count is usable as an array extent or a value generic argument, per the compile-time type expressions in the [type objects](typeobjects.md) extension. The sentinel idiom that C and C++ use, a final enumerator whose value is the count, works here too, since an enumerator can reference previous values:

```js
enum Component: uint8 {
  Transform, Velocity, Health,
  __COUNT, // 3
  DisabledVelocity = __COUNT, // Continue numbering after the real components
  __TOTAL
};
```

A sentinel is a member of its enumeration and appears in ```keys()``` and in a ```switch```, which exhaustiveness will then require a case for — a ```default``` clause covers the sentinels but forfeits the exhaustiveness check for the whole ```switch```, whereas casing them explicitly, typically to ```throw```, keeps it. The reflected count carries no such obligation, so prefer it unless the sentinel is doing what it does above: naming an offset that later enumerators are defined against.

Iteration would work like this:

```js
enum Count { Zero, One, Two };

for (const [key, value] of Count) {
  // key = 'Zero', value = 0
}
```

Enum values can reference previous values:

```js
enum E { A = 0, B = A + 5 };
```

An enumeration whose underlying type is ordered — the integral types and ```string``` — is itself ordered, everywhere ordering applies, including comparison operators and ```where``` clauses. A numeric underlying type orders by its values; a ```string``` underlying type orders by declaration order, the position of each enumerator, because a sequence of named steps like time units or severities is meant to compare in the order it's written, not alphabetically: Comparing such an enumerator with a plain String compares the Strings, as at run time: ```Unit.Hour < 'minute'``` is by code units, while ```Unit.Hour < Unit.Day``` is by position. A comparison narrows an enum to the enumerators that admit it, one by one, so for ```enum Sparse { A = 0, B = 5, C = 10 }``` the clauses ```where s > Sparse.A where s < Sparse.B``` are refused, no enumerator lying between, and ```where s > 2 where s < 5``` likewise, a constant that is no enumerator comparing by value.

```js
enum Level: uint8 { Low, Medium, High };
Level.Low < Level.High; // true, by underlying value

enum Unit: string { Nanosecond = 'nanosecond', Microsecond = 'microsecond', Second = 'second', Minute = 'minute', Hour = 'hour', Day = 'day' };
Unit.Second < Unit.Hour; // true, by declaration order — not the strings, where 'hour' < 'second'

function total<U: Unit>(unit: U): float64 where U <= Unit.Hour { return 0; } // Fixed time units only
```

An enumeration over an unordered type, such as one of functions or symbols, supports only ```==``` and ```!=```.

### Tagged Templates

A tag function is typed like any other function. The strings parameter is a ```TemplateStringsArray```, and the interpolations are a rest parameter whose type constrains what a call site may interpolate, checked at compile time when the site is fully typed:

```js
interface TemplateStringsArray extends [].<string | undefined> {
  readonly raw: [].<string>;
}

function sql(strings: TemplateStringsArray, ...values: [].<uint32 | string>): string {
  // values may only contain uint32 and string
}

const id: uint32 = 5;
sql`select * from t where id = ${id}`;
// sql`select ${{}}`; // TypeError: object is not assignable to uint32 | string
```

The strings object is an array that also has ```raw```, so it is an argument for ```TemplateStringsArray``` and for the intersection that spells the same type, ```[].<string | undefined> & { readonly raw: [].<string> }```. An ordinary array has no ```raw``` and is not one.

The object is frozen, so ```raw``` is declared ```readonly``` and assigning to it is a TypeError where it is written. A type that declares a writable ```raw``` is not met by a template. The other writes - an element of the strings, an element of ```raw```, ```push```, ```length``` - still type-check and throw when they run. Freezing is not modelled by the type system: it changes an object the checker has already typed, and ```Object.freeze(a)``` must be ```a```.

| What the declaration says about writing | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Everything writable | Nothing to learn; five writes type-check and throw | None of the languages below types a frozen sequence as writable | None | The type says less than the object does | Rejected |
| ```readonly raw``` | One word; refuses ```s.raw = x``` | A subset of TypeScript's declaration | None | Right for ```raw``` itself; the element writes are still unchecked | **Chosen** |
| A frozen array type, for the base and for ```raw``` | All five writes refused through that type | The withdrawn Records and Tuples proposal made such values a separate kind. TypeScript's ```ReadonlyArray``` is a different thing: a view with no run-time form, which is unsound where an array carries its element type | None | Sound for a value born frozen. For ```Object.freeze``` it is incomplete, since a binding made before the freeze stays writable; and it adds a third property to array types, beside extent and ownership, for one built-in object and one function | Rejected for now: freezing stays unmodelled |
| The checker knows a template object is frozen | All five refused, for templates only | None | None | The type would mean something no declaration says | Rejected |

A template's first argument selects among overloads in one order: a signature that names its cooked literals, then an array with ```raw```, then a plain array. Each describes less of the object than the one before.

```js
function t(s: ['select ', ''], id: uint32): string { /* this exact text */ }
function t(s: TemplateStringsArray, ...v: [].<uint32 | string>): string { /* any template */ }
function t(s: [].<string>, ...v: [].<uint32 | string>): string { /* any array of strings */ }
t`select ${id}`;         // the first: its literals match
t`delete ${id}`;         // the second
const parts: [].<string> = ['delete ', ''];
t(parts, id);            // the third: a plain array has no raw
```

| How a template's first argument is ranked | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| In one stated order: its literals, an array with ```raw```, a plain array | A tag can put a signature for particular strings in front of a general one | C#, Java and C++ prefer the signature whose parameter is the more specific type, which gives this order. Rust has no overloading to compare | Three candidates at most | Adding a more descriptive signature never makes an existing call ambiguous | **Chosen** |
| By the general table alone, with the strings typed as an array with ```raw``` | An array with ```raw``` is an exact match and beats a signature that names the literals | None | The same | Loses the existing rule that cooked literals participate | Rejected |
| A general tie-break: the signature whose parameter is a subtype wins | The same order, and it changes every overloaded call in the language | C#, Java, C++ | A subtype test at each tie | A question about overloading, not about templates | Not proposed here |
| Ambiguous whenever two are viable | A tag cannot be overloaded on an array with ```raw``` and a plain array | TypeScript resolves by declaration order instead | None | Refuses a useful overload set | Rejected |

A tag's first argument contains the exact cooked value at each known position: a String for a valid span, or `undefined` for a malformed escape. Its `.raw` entries remain Strings. Call and overload checks use those cooked literals and the actual substitution order; for example, `\x61` supplies the String `"a"`, not its raw spelling. A malformed escape is allowed in a tagged template when the parameter admits `undefined`; invalid untagged templates retain their syntax error. Template objects and `.raw` remain frozen and preserve their ordinary site identity.

Tags overload like other functions, using the cooked positions as well as interpolation types. An untyped tag continues to accept anything.

### Placement New

Arbitrary arrays can be allocated into using the placement new syntax. This works with both a single instance and array of instances.

Single instance syntax:
```js
// new(buffer [, byteOffset]) Type()
let a = new(buffer, byteOffset) Type(0);
```

Array of instances syntax:
```js
// new(buffer [, byteOffset [, byteElementLength]]) [n].<Type>()
let a = new(buffer, byteOffset, byteElementLength) [10].<Type>();
```

By default ```byteElementLength``` is the size of the type. Using a larger value than the size of the type acts as a stride adding padding between allocations in the buffer. Using a smaller length is unusual as it causes allocations to overlap.

```new (``` also begins an ordinary construction whose constructor is a parenthesized expression. Source that continues with a name, ```this```, ```new``` or ```super``` after the closing parenthesis is the placement form; today such source has no parse as a single expression, so the placement reading changes the meaning of no existing program. A bracket is different, since JavaScript reads ```new (a)[0]()``` as constructing ```a[0]```. It begins the array form only where it holds one expression and ```.<``` follows it, which no JavaScript program contains, so ```new(buffer) [10].<Type>()``` places an array and ```new (a)[0]()``` keeps its meaning. A generic class held in an array is constructed as ```new (a[0]).<T>()```.

The array form constructs the array, as ```new [10].<Type>()``` would, and stores its elements at their positions; the result is an array of that type whose elements are the buffer's bytes, as a view's are. A value class over a fixed-length array is placed the same way, and so is a fixed-length array inside something placed: a field of a placed instance, or an element of a view whose element type is a fixed-length array, is an array over its own bytes.

Every placement argument, including nested bodies, participates in the ordinary expression checking pass in its lexical scope. For example, `new (n()) C()` is rejected early when `n` is a known non-callable typed value, just as `n()` is elsewhere. This does not add a static buffer, offset, layout or extent requirement. Argument evaluation remains exactly once in its ordinary order, with runtime placement bounds, detachment and reference-liveness checks.

Placement ```new``` over a resizable buffer records the byte extent of the allocation. While the buffer is smaller than a live allocation's extent, accessing those instances throws TypeError; regrowth covering the extent restores access. Actual buffer detachment is permanent. Nested placed values retain the enclosing extent checks, and growing never invalidates them.

### Inlining

A small method or operator may be inlined at a call site. An implementation can use the receiver shape and the selected signature to make that decision. A function remains callable as a value and recursion remains legal. Inlining does not change argument evaluation, reference lifetimes or observable behaviour.

The separate rule for constructing a value directly in its destination applies even if a call survives optimization.

### Control Structures

#### if else

Nothing about truthiness changes. A typed value in a boolean context follows the existing ToBoolean: numeric zero and ```NaN``` are falsy, as are ```0n```, the empty string, ```null```, and ```undefined```; every other value, including every typed object and every array regardless of length, is truthy. Zero is falsy for the new numeric types on the same rule, so a zero ```rational```, ```decimal```, or ```float128``` is falsy, as is a ```complex``` equal to ```0 + 0i```.


Where a test decides a branch, a type that settles its truthiness makes the branch dead, and that is a compile-time TypeError as any other test that can never succeed or can never fail is. An object is always truthy and ```0 | null``` always falsy, while a ```uint8``` or a ```string``` can be either. The literal idioms keep their meaning: a test written as ```true```, ```false```, ```0``` or ```1``` is exempt.

```js
function f(o: { x: uint8 }, z: 0 | null, count: uint8) {
  if (o) {} else {}     // TypeError: an object is always truthy, so the else branch is dead
  if (z) {}             // TypeError: 0 | null is always falsy
  if (count) {}         // fine
  while (true) { break; } // fine
}
```

An established selected declared operator result is judged in a deciding position after its specified transformations. A `true`-returning `operator+` makes its condition always true; a declared compound operator returns its method result without rebinding the receiver. Derived comparisons use their Boolean conversion and negation, and overloaded `!` uses its own result contract. Ordinary call effects still invalidate captured facts. Unknown dispatch, both-valued results and arbitrary operator bodies supply no constant-answer proof; a value query remains permitted.

The normal Object results of `match all`, `do *` and `async do *` are also always truthy. An empty collection is truthy, and constructing a generator does not run or test its yielded values. Ordinary match/do result transfer remains separate, with laziness and abrupt completions unchanged.

The SIMD types have no implicit cast to ```boolean```, so using one in a boolean context is a TypeError reporting that no implicit cast is available. Comparing SIMD vectors produces a mask, which is what the program almost certainly wanted.

#### Narrowing through control flow

For `e: Error | string | undefined`, the test `typeof e === 'string'` leaves just `string` on success. A function can have the properties of a structural object, so that object can have either the `'object'` or the `'function'` tag. Neither possibility keeps it on the string branch. A tag test groups `number` and `uint16` together. Use `x is uint16` to distinguish them.

The errors this section describes for tests the types already settle apply in [checked code](#checked-code); code using none of the proposal's syntax keeps its behaviour.

Narrowing facts follow the paths that can reach a position. Tests have separate true and false facts. Sequential tests accumulate facts; alternatives join the types they permit. A branch with no fact contributes an unknown possibility, so a fact from just one alternative cannot narrow the other.

```js
function compare(a: uint8 | string, b: uint8 | string) {
  if (a is uint8 && b is uint8) {
    if (b is string) {} // TypeError: b is uint8 here
  }
}
function choose(v: uint8 | string | boolean) {
  if (v is uint8 || v is string) {
    if (v is boolean) {} // TypeError: neither successful alternative admits boolean
  }
}
```

Parentheses preserve facts, built-in `!` exchanges the two results, a comma expression takes its result facts from its last operand, and a conditional expression joins the corresponding results of its arms. The same facts type the arms of a ternary, including one used as a return value. Operands still run in their usual order: an assignment or call can invalidate an earlier operand's fact.

What a test finds of the members of an object, or of the elements of a tuple, is known of the object's value and leaves its type alone. The object can still be passed, returned and assigned wherever its declared type can, and a store to a member takes what the member is declared to hold. A member that is declared with a class stays of that class beside what a nested pattern found of it. What was found of a member ends where any other fact about it would, as [below](#what-ends-a-fact).

```js
type Reading = { state: 'raw' | 'final', value: uint8 };
function publish(r: Reading) {
  r.state = 'final';
}
function f(r: Reading) {
  if (r is { state: 'raw' }) {
    const s: 'raw' = r.state;
    if (r.state === 'final') {} // TypeError: the state is 'raw' here
    publish(r); // r is still a Reading, and publish is seen to store to its state
    if (r.state === 'final') {} // so this can succeed
    r.state = 'raw';
  }
}
```

##### What ends a fact

A store to a place, or to an object on its path, ends what is known of the place. So does a call of a function that is seen to make such a store, directly or through a function that it calls in turn. Anything else that may change the place leaves the fact and takes only its proof.

```js
class Player {
  pos: Point | null = null;
  clear(): void { this.pos = null; }
  move(): void {
    if (this.pos === null) { return; }
    this.pos.x += 1;
    console.log('moved');
    this.pos.y += 1;            // still a Point, checked when this runs
    if (this.pos === null) {}   // allowed: the call may have changed it
    this.clear();
    this.pos.x = 0;             // TypeError: clear stores null
  }
}
```

So a fact has two strengths. It always types its place: a wrong use is an early error, and completion offers the members of the type. Where it is *proved* as well, no value the program can store contradicts it, and only then does it make a later test an error or leave out a check. These facts aren't proved:

- One that other code could have made false: about a member, or about a variable that a function writes, after a call, an accessor, a conversion of an object, an iteration, an ```await``` or a ```yield```.
- One from a test that the program could have replaced, such as ```instanceof``` and ```Array.isArray```. A file that replaces the test itself gets no fact from it.
- One about an accessor, which can answer the next read with another value.
- One from a store whose value is only declared to be of its type, such as the result of ```text.trim()```.

A value that turns out to be something else is stopped by the check of the typed place that takes it. [Two strengths of a fact](narrowing-strengths.md) weighs the alternatives.

**In generic code.** A union that has a type parameter in it is narrowed like any other. A test for a type that is made of the parameter leaves that type, and a test for a class leaves the class with the arguments that it has there:

```js
function flat<T: type>(x: T | Node.<T> | null, other: T): T {
  if (x === null) return other;
  return x is Node.<T> ? x.value : x;      // x is a Node.<T>, and then a T
}
function area<T: type>(s: Shape.<T>): T | null {
  return s is Circle.<T> ? s.r : null;     // for class Circle<T: type> extends Shape.<T>
}
```

Nothing is said about `T` itself, which can be any type: no test of a plain `T` is dead.

**What a callback lets through.** The elements that `filter` keeps, and the one that `find` or `findLast` gives, are known to have passed the test of the callback, as [the methods of typed arrays](array-methods.md#what-is-known-of-the-elements-that-filter-keeps) describe.

**In a function, and in a loop.** The body of a function runs later, so it keeps only the facts that nothing can change once the function is made: those about a ```const```, about a variable whose last store comes before, and about a ```readonly``` field. Everything else has its declared type there, which is what makes a flag that two functions share work. A callback that an array runs during the call, such as that of ```forEach``` or ```map```, is checked like the body of a loop at that place instead. A loop, a ```catch``` and a ```finally``` start with what everything in the loop or in the ```try``` block leaves of the facts before.

```js
let open: boolean = false;
function toggle(): void { open = !open; }
function label(): string { return open ? 'Close' : 'Open'; } // both can happen

class Report {
  log: Logger | null = null;
  print(lines: [].<string>, later: (f: () => void) => void): void {
    if (this.log === null) { return; }
    lines.forEach((line) => this.log.write(line)); // runs now
    later(() => this.log.write('end'));            // TypeError: may be null by then
  }
}
```

Bare-place tests use the representable truthy and falsy parts of the type. `if (b)` narrows a `boolean` to `true` in its body and `false` in its else branch. For `boolean | null`, the false branch is `false | null`, not just `null`. Numeric, String and BigInt members remain in both parts where their precise falsy subset is not represented. Parentheses around operands preserve recognition, so `(typeof x) === "number"` narrows as `typeof x === "number"` does.

Internal scalar evidence can be more precise than the public truthy and falsy parts. A truthy String excludes `""`; a falsy String can retain that literal internally. A truthy numeric value excludes its applicable zero values and NaN. Excluding zero alone does not establish that a floating value is truthy, since NaN remains possible; a nullish member of a union likewise remains possible until excluded. These facts invalidate and join like other narrowing facts and introduce no public complement type.

A call proved to select the original `Boolean` intrinsic carries its first argument's true and false implications. Later arguments still run and can invalidate a captured source relation: `Boolean(x is uint8, x = other)` remembers the first answer without narrowing the replaced `x`. An unknown or shadowed function, `new Boolean`, and unknown argument mapping get no such transfer. Value queries and explicit literal idioms remain legal.

An immutable participating primitive copy preserves established evidence about its value, including scalar exclusions. Existing tests can refine a still-current source and its copy in either direction. Replacing the source breaks that relation but leaves the immutable snapshot's own evidence intact. This requires an identity-preserving copy, not an unknown conversion, equal variable spellings, or arbitrary object aliasing. A saved `typeof` tag carries a separate classification relation while its source identity survives; selecting `"number"` retains every admitted numeric family, and selecting `"object"` retains null when it was possible. No relationship is inferred for an arbitrary String-returning function.

Established original `Number.isNaN`, `Number.isFinite`, `Number.isInteger` and `Number.isSafeInteger` tests refine internal numeric categories: NaN, infinity, finite fractional values, unsafe integers and safe integers. Number, float16/32/64 and sized integer domains use the applicable cells; other families keep their established whole-member rules. Safe integer implies integer, and integer implies finite. A negative finite test still admits both infinity and NaN. BigInt and complex compatibility, numeric-family identity, declared stores, reflected types and arithmetic remain unchanged. Unknown intrinsic identity and alias effects stay conservative.

For proved built-in comparison of the same preserved data value, `x !== x` selects NaN and `x === x` excludes it in the supported floating domains. Existing category evidence can settle either comparison. Two getter reads are not one captured value, and a custom operator supplies no built-in reflexivity proof.

Short-circuit reachability consumes the same internal evidence as a direct condition. After `x !== ""` for a String, `x || fallback` has an unreachable right operand. The corresponding `x && value` selects its right operand and is permitted. A NaN-only value skips the right operand of `&&`; zero exclusion alone still leaves NaN possible.

Successful built-in strict equality can retain a relation between its two captured primitive values. Later type tests and compatible exclusions transfer in either direction while both origins remain current. A write, uncertain alias effect or incoming path without the equality ends that relation. Transfer only evidence preserved by the selected equality: opposite zero signs can be strictly equal, so a sign-specific `Object.is` fact cannot be copied across it. This is bounded propagation over source relations, not a general equality solver.

Comparing two `typeof` results filters each source to members with compatible tags on the equal edge. On the unequal edge, exclude a tag only when the other source has that single possible tag. This also applies to nonliteral `typeof` switch labels, with label effects and fallthrough joins. Equal tags neither equate values nor collapse numeric families or the Object/null distinction.

An established original `Object.is` call can provide compatible primitive-domain and singleton evidence. String equality and exclusion propagate; success against Number NaN selects NaN. Success against negative zero identifies that zero, but failure excludes only its sign and leaves positive zero possible. No Number argument adopts a sized numeric family merely because it is passed to `Object.is`. Keep finer distinctions conservative when they cannot be represented, including decimal cohorts. Intrinsic identity must be proved separately for each producer and consumer. `Object.is(x, null)` and `Object.is(x, undefined)` narrow as `x === null` does.

Immutable object destructuring preserves each participating, identity-preserving primitive data copy's current evidence, including renamed and nested bindings. A later key, getter, default or rest collection can invalidate the source relation without changing an earlier snapshot. Unknown accessors and conversions supply no such relation. Array destructuring follows its iterator and gains no indexed-source relation from this rule.

A successful structural type test or member pattern can refine the corresponding stable data fields, including immutable Composite fields. For example, a successful `{ tag: uint8 }` test of a typed data field rules out String at that field until an effect invalidates the observation. Getters, unknown extractors and iteration do not justify this projection; a failed multi-property pattern does not identify which property failed. Alternatives retain only common success evidence, and later observations must preserve earlier captured fields.

A built-in ordered comparison filters existing source members when a whole member's domain determines the answer. In `x: 1 | 2 | 3`, `x < 2` leaves only `1` on its true edge. Partially overlapping broad members retain their types: this does not infer intervals for `x: uint8`, solve arbitrary arithmetic relations, or add literal-union switch exhaustiveness. Selected operator dispatch, exact values, NaN and the existing numeric-family rules still govern the proof.

An `in` test accepts an established singleton String key, including a constant alias, for the existing typed-storage presence judgment. Broad or multiple-key operands and structural annotations alone stay conservative. Parentheses around an `instanceof` constructor preserve recognition; an immutable constructor alias may carry its proved constructor origin. Unknown constructor selection supplies no nominal implication merely from a callable signature. A class with its own `static [Symbol.hasInstance]` narrows by what the hook declares: `v is P` leaves a `P`, and any other result says nothing. `instanceof` tests the class alone, so a `Map.<string, uint8>` stays in the branch of `x instanceof Map`. A built-in instance test narrows without a proof that nothing replaced it, and then it is no proof either.

A computed object property with an established constant String key participates like its dot spelling: `x["tag"] === "a"` can discriminate a union as `x.tag === "a"` does, including an immutable constant naming the key. This requires no unknown evaluation or coercion. Property identity and invalidation are shared, while `x["a.b"]` remains distinct from `x.a.b`. Dynamic array elements keep their existing path restrictions.

Only normal completion reaches the next statement. A nested block exports facts about outer bindings without exporting its own declarations. If one arm returns, throws, or evaluates a call with an established immediate `never` result, the surviving arm's facts reach the successor. Such a call can still throw into a handler or run a finalizer. A returning or unknown selected alternative defeats the proof; returning `Promise.<never>` or a generator object does not remove the normal edge. Awaiting an established `Promise.<never>` has no normal resumption, but rejection can still reach a catch or finalizer. Unknown assimilation and possible fulfilled alternatives defeat that proof. Breaks and continues retain their actual targets, including labels.

```js
function requireNumber(v: uint8 | string) {
  { if (v is string) return; }
  if (v is string) {} // TypeError: only the uint8 path reaches this test
}
function repeat(v: uint8 | string) {
  for (; v is uint8; v is string ? 1 : 2) {} // TypeError in the update
}
function afterLoop(v: uint8 | string) {
  while (v is uint8) {}
  if (v is uint8) {} // TypeError: normal test exit establishes string
}
```

A `for` update and a `do`-`while` test receive the normal body paths and the continues targeting that loop. A loop's successor joins its false test exit with its breaks; adding a possible break can make the last test above live. Facts about names the repeated code can change are widened before the loop is checked. This is bounded reasoning about paths, without proving that a loop terminates or analyzing arbitrarily many iterations. Iterator loops also include the path on which the body never runs.

A `finally` runs for pending normal and abrupt completions. Its writes and assertions affect the facts carried by those completions; its own return, throw, break, or continue replaces the pending completion. Catch entry conservatively includes implicit exceptions. A typed catch variable retains its annotated store type but starts with the residual input left by earlier stable filters: after `catch (e: uint8)`, a later `catch (e: uint8 | string)` starts as `string`. Reassignment may restore the full annotation. Structural membership effects do not supply an unsupported subtraction proof, and this does not infer all values the try body might throw.

Switches first select a label, then execute bodies with fallthrough. A `default` selection follows every failed label even when it is written first. Body entry joins selection and fallthrough facts, and exits join the paths that reach the successor. `switch (typeof v)` narrows `v` to every type having the selected tag: `"number"` does not distinguish `uint8` from `uint16`. A case declaring an unrelated `let` keeps its narrowing; a declaration shadowing `v` introduces a different binding in the shared case-block scope. A label that reassigns `v` cannot narrow that new value by comparing the old discriminant.

The right operand of `??` or `??=` sees the nullish path; optional-chain keys and arguments see the present path. `&&=` and `||=` use the same reached-operand facts as `&&` and `||`. Stores still use the destination's declared type. If an earlier argument changes the receiver binding, later arguments cannot rely on the receiver value captured before that change.

A declared void assertion establishes its fact when the call returns normally, wherever the call is written. `(assertU8(v))` and a comma operand `assertU8(v), ...` have the same effect as a standalone assertion. If a branch skips the call, the assertion alone cannot narrow code after the join; braces do not change that result.

A `match` subject can be a stable property path or a parenthesized binding. Each selected arm receives the pattern's matching type, including a scalar literal such as `"a"` within `string`. An ordinary match's next clause joins the pattern-miss path with the guard-false path; an irrefutable pattern contributes no miss. Pattern or guard effects can invalidate facts about the current place even though matching continues against the captured subject. `match all` keeps its independent clause-selection rules.

When an ordinary `do` expression supplies a test result, its normal completion values carry separate true and false facts. This includes values carried through labelled breaks and empty statements. A normal `finally` preserves the captured result but its writes invalidate facts about changed places; abrupt completions supply no result to the enclosing test. The producers are deciding positions when that result decides a branch. Generator `do *` forms do not use this rule. A tested `x ?? fallback` separately joins truthy and falsy results from the present-left and nullish-right paths. For example, `if (x ?? false)` excludes `null` from `x` in its body, while `x ?? true` may enter that body with `x` still null.

Switch parentheses preserve dispatch facts, including `switch ((typeof x))` and `switch ((true))`. A constant range case wholly outside the current numeric domain is an early error: `case 300..<400` cannot match a narrowed `uint8`. Partial overlap, unknown bounds, and the existing switch exhaustiveness rules are unchanged.

An assignment may retain an existing fact when the established stored result remains within it. It still checks the destination's declared type and invalidates descendants; replacing a captured property prefix cannot refine the replacement object. An assignment also says what its target holds from there on: the part of its declared type that the stored value is declared to be of. After `if (this.rows === null) { this.rows = load(); }`, and after `this.rows ??= load()`, `this.rows` is no longer `null`, and the value of `a ??= b` holds no `null` of `a`. The default of a parameter counts as such a store. Storing an `any` says nothing. A built-in function returns what its specification says ([the list](standardlibrary.md#results-of-built-in-functions)). Tagged calls use their selected predicate or assertion contract with the cooked strings as the first argument and substitutions in evaluation order. Later substitutions that change the target invalidate the captured argument's fact. Metadata comparisons apply to stable property paths and parenthesized places too, with mirrored operators when the constant is on the left and ordinary write and scope invalidation.


Only feasible answers enter a result join. In `if ((x is uint8) || false)`, the `false` operand cannot supply a true result, so the body retains `x: uint8`. Likewise, the false result of `(x is uint8) && true` excludes `uint8`, and `(x is uint8) ? true : false` preserves both predicate outcomes. A missing fact on a reachable path is still unknown. Literal idioms such as `while (true)` keep their existing exception.

Built-in strict comparisons of Boolean results with an established `true` or `false` preserve or exchange these facts: `(x is uint8) === true` and `(x is uint8) !== false` narrow alike. This requires Boolean value correspondence, not a guess about truthiness or an overloaded comparison. Later operand effects invalidate earlier captured-value facts.

Strict equality of two known primitive domains also shares the alternatives capable of holding an equal value. For `x: string | boolean` and `y: string | uint8`, the true edge of `x === y` narrows both to `string`; the false edge of `x !== y` does the same. The other edge generally excludes no whole domain. Numeric identity, existing operator rules and literal adoption still apply. Capture operands in evaluation order: a later operand that replaces `x` prevents narrowing its new value from the old comparison. A binding or proved data slot can preserve the captured value; an open structural property contract alone cannot rule out a getter returning a different value on the next read. Coercing comparisons and unresolved domains supply no such proof.

An assignment used as a test can carry the true and false environments of its actual returned value, including a non-Boolean value. For example, `if (x = y)` with String inputs excludes the empty String from a preserved `y` in its true branch. The result is captured before store effects; a setter may replace `y` while the assignment still returns the earlier nonempty String. Do not reread the target or source to recover that result. Boolean predicate facts follow the same rule: `if (b = (x is uint8))` narrows `x` after the Boolean store. Logical assignments join the skipped and stored answers separately: the true result of `b &&= (x is uint8)` requires the predicate to succeed, whereas `b ||= (x is uint8)` can be true without evaluating it. Destination evaluation, conversions, setters and writes still occur in order and may invalidate a fact. A mutable destination gains no saved-predicate relation. An immutable Boolean initialized from a recognized test can retain its implications under the captured-value rule below.

A truthy optional-chain result cannot come from a skipped link, whose result is `undefined`. Thus `if (o?.b)` excludes nullish values from a stable, unchanged `o`, and an optional call can carry its selected declared predicate's argument facts. The predicate contract must be known: `let guard := b ? g : null` opts into inference, while an untyped `let guard = b ? g : null` does not acquire that contract. A false result does not prove the receiver nullish: a present receiver can return false. A getter, key or later argument that changes the receiver or target prevents narrowing its new value from the captured one.

Comparisons and switch labels can select an optional result's evaluated alternatives too. `o?.tag === "a"`, `o?.tag !== undefined`, and a matching `case "a"` exclude the skipped `undefined` result and can establish receiver presence. `o?.tag !== "a"` and `o?.tag === undefined` do not generally do so. Keys, getters, later operands and labels may invalidate the captured receiver; repeated accessor results need not identify the same value. Fallthrough still joins with selected case entry.

An ordinary `match` used as a test joins its arms' true and false results separately. If every arm returning true establishes `x: uint8`, the true branch knows that fact. Block arms follow ordinary `do` completion-value rules, including finalizer effects and empty completions. Arm-local bindings do not escape. `match all` returns a collection and does not use this scalar rule.

A tested pipeline takes its result facts from its body. For `if (x |> % is uint8)`, a stable unchanged input `x` receives the topic fact too. The topic holds the value captured once; `x |> (x = y, % is uint8)` does not narrow the replacement `x`. Nested topics remain distinct, no call result gains a source-place identity, and `ref %` stays invalid. These transfers do not extend pattern-binding scopes or reference lifetimes.

Boolean switch dispatch also applies when the captured discriminant is established to be exactly true or false, including a known literal constant or a previously narrowed Boolean. An unknown `boolean` supplies no dispatch sense. Labels still run in order and bodies still join fallthrough.

Constant ranges filter union members individually. In the successful branch of `x is 300..=400`, an `x: uint8 | uint16` cannot be `uint8`; after `x is 0..=255` fails, it cannot be `uint8` either. The same member filtering applies to match and range-switch selection. Partially overlapping domains remain, floating domains retain NaN on the miss path, and unknown bounds or inexact endpoint representations establish no exclusion. No new public interval type is needed.

Pattern verdicts use established generic upper bounds without replacing the parameter's identity. `x is 300..=400` cannot succeed for `T: type extends uint8`, including a corresponding match arm; `0..=255` covers that bound. Partial overlap and unknown bounds remain conservative, and a value-only membership query stays legal.

A switch domain made only of the language-owned closed sets `boolean`, `null` and `undefined` has an unselectable default when its labels cover every member. Pure `null | undefined` needs no Boolean member to use this rule. It does not add switch exhaustiveness requirements or extend coverage to a written union of literal types. Statements under an unselectable label may still execute by fallthrough.

When the selected numeric intrinsic has a proved constant answer for its argument contract, its ordinary call type is the corresponding Boolean literal. Equality, match, switch and explicitly inferred bindings consume the same result. Shadowing, replacement, unknown effects or an unestablished origin prevent borrowing the intrinsic's answer from its spelling; ordinary value queries remain legal.

A range switch label fully covered by preceding proved constant ranges is an early error, including coverage by several intervals. For a `uint8`, `case 0..=255` leaves nothing for a later `case 1..=2` to select. This is a diagnostic about label selection: fallthrough may still execute the statements under that label. Partial overlap stays valid, and numeric-switch exhaustiveness and default requirements are unchanged.

Entering a `for-in` body establishes that the captured enumeration source was present. A stable source place can use that fact while enumeration effects, target assignments, shadowing and repeated iterations preserve its identity. A potentially aliased property or reference source requires a preservation proof; a proxy may otherwise replace its current value during enumeration. Nullish sources take the zero-iteration path, so the successor cannot assume presence. `for-of` and `for-await-of` keep their separate protocol and effect rules.

An immutable saved predicate preserves its relation to the value tested at initialization. For `const byte: boolean = x is uint8`, `if (byte)` can narrow the same captured `x`. A write to `x`, an uncertain alias effect, or a shadowing declaration prevents replay onto a different value. The Boolean is never reevaluated and introduces no reference or lifetime. Testing a mutable Boolean does not replay an old initializer.

A proved initialization or store establishes the domain of the value now held, after conversion, while the declared type continues to govern later stores. Thus `x = uint8(1)` for `x: uint8 | string` makes a following `if (x is string)` an early error, but assigning a String afterward remains valid. Logical assignments join the skipped and stored possibilities. Unknown conversions, accessor destinations and changed receiver origins supply no guessed fact. Callable declarations, predicates and contextual `void` keep their contracts; ordinary untyped bindings do not gain inference.

The present-left path of `b ?? fallback` is partitioned by its own truthy and falsy values before joining the fallback's results. On the false edge of `b ?? true`, a `boolean | null` binding is `false`; on the false edge of `b ?? false`, null remains possible. Optional-result correlation also survives an established `typeof` mapping: `typeof o?.tag === "string"` excludes a skipped receiver, while the `"undefined"` tag can come from either a skipped link or a present undefined property. Receiver and label effects still invalidate stale origins.

Generic branch evidence is separate from parameter identity. A `T` bounded by `boolean` keeps that `T` identity after `if (x)`, while a proof domain records that the value on that edge is true. Returning `x` as `T` and storing another `T` retain their contracts. A replacement ends the earlier value proof; an unknown bound alone settles nothing.

In a union, a test rules out alternatives also where they mention a type parameter, and leaves the others as they are written:

```js
function last<T: type>(node: Node.<T>): T { // class Node<T: type> { value: T; next: Node.<T> | null = null; … }
  while (node.next !== null) {
    node = node.next;                       // a Node.<T>
  }
  return node.value;
}
function valueOr<T: type>(x: T | null, other: T): T {
  if (x === null) { return other; }
  return x;                                 // a T, also where T has null among its values
}
```

Proved library predicates and property-presence tests classify domain members independently. Always-true members survive the true edge, always-false members the false edge, and unknown members both. This uses the proved intrinsic and argument contract, not a method's spelling. For `A | B`, where typed `A` always has field `x`, a false `"x" in value` excludes `A`; a true answer need not exclude `B`, since a subclass or prototype may provide `x`.

A broad scalar domain can retain internal excluded values: after `if (x === "a") return`, another deciding `x === "a"` is impossible even when `x` is declared `string`. Literal match misses use the same preserved-value evidence. Joins keep only common exclusions, and writes or uncertain aliases end them. Actual equality semantics, numeric identity, literal adoption, NaN and the two signs of zero remain significant. This introduces no public complement type or general arithmetic solver.

A successful non-singleton switch label uses the same captured strict-equality domains as `===`. For `x: string | boolean` and `y: string | uint8`, selection of `case y` permits only String in either preserved origin. Incoming fallthrough must still be joined, failed comparison generally excludes no whole domain, and a label that replaces a variable cannot narrow its new value from the old captured one.

An awaited expression uses its effective resumed-value contract in a deciding position. Testing `await p` for `p: Promise.<true>` is always truthy, just as testing a `true` binding would be. This does not carry arbitrary pre-suspension facts through asynchronous effects or change reference liveness.

These rules retain the existing limits on deciding positions and stable type tests. They do not prove arbitrary expressions, infer the truth of user-declared predicates, change runtime storage shapes, or keep references alive. A known-answer membership query used as a value remains legal; reference-liveness and runtime boundary checks keep their existing rules. The specification defines the transfers in [Propagation of Narrowing Facts](https://sirisian.github.io/proposal-runtime-types/#sec-narrowing-flow).

#### switch

A typed switch discriminant may be a numeric type - the integer types ```int8/16/32/64/128``` and ```uint8/16/32/64/128```, the float types, and ```number``` - or ```string``` or ```symbol```. A case label is either a value of the discriminant's type, matched with ```===```, or a range, matched by containment. Containment needs only an ordering, so range labels suit any ordered discriminant. Case ranges are defined in the [ranges](ranges.md) extension; the core grammar reserves the bare-range case syntax and throws a ```TypeError``` on any other use, so the extension defines it without conflict.

A value label on a float discriminant compares exactly, and the label is read at the discriminant's type, so on a typed float both sides round alike: ```case 0.2``` matches a ```float32``` holding ```1 / 5```. On ```number``` the same comparison meets ordinary binary rounding - ```0.1 + 0.2``` is not ```0.3``` - and that is JavaScript's behaviour, which a ```switch``` on a ```number``` keeps. For a computed value, where the exact bits are not the point, a range is the clearer label: it states the interval the value is expected in.

Enumerations can be used dependent on if their type is integral or string.
```js
let a: uint32 = 10;
switch (a) {
  case 10:
    break;
  case 'baz': // TypeError: uint32 and string are disjoint, so this comparison is always false
    break;
  case 5000000000: // TypeError: a uint32 can never hold it, so the case can never be taken
    break;
}
```

A ```switch (true)``` reads each label as a test. The label narrows the clause it enters, the labels after it see its negation, and a label that can never succeed or can never fail is a compile-time TypeError.

```js
function f(a: uint8 | string | boolean) {
  switch (true) {
    case a is uint8:  return a + 1;       // a: uint8
    case a is string: return a.length;    // a: string
    case a is uint8:  break;              // TypeError: an earlier label already took every uint8
  }
}
```

```js
let a: float32 = 1 / 5;   // 0.2, as a float32
switch (a) {
  case 0.2:               // matches: the label is read as a float32 too
    break;
}

let b = 0.1 + 0.2;        // 0.30000000000000004
switch (b) {
  case 0.3:               // does not match - JavaScript's rounding
    break;
  case 0.29..<0.31:       // a range states the interval, not the exact bits
    break;
}
```

An enum switch follows declaration identity through transparent type aliases, typed member reads and typed call results. Each case label resolves in its own scope, and an enumerator in one must belong to that declaration, even if another enum has the same spelling. Names sharing one enum value need coverage of that value only once. A primitive underlying type or `any` does not identify an enum.

When the switch expression is enum-typed, a case label is an enumerator of that enum, written with the enum's name, with a copy like ```const K = Count```, or through a ```const { Zero } = Count```. A label known to be anything else is a compile-time TypeError. One that may hold an enumerator, like ```case limits.top```, is compared when it runs and covers nothing. [Which declaration does an expression stand for?](denoted-declarations.md) has the rule, which classes and aliases follow too. The compiler checks exhaustiveness: a switch over an enum with no ```default``` must list every enumerator or it's a compile-time TypeError. Adding an enumerator later then surfaces every switch that needs updating. ```null``` or ```undefined``` beside the enum is one more case, so a switch over a ```Count | null``` needs a ```case null``` as well ([why](enum-closed-set.md#a-switch-over-a-value-that-may-be-missing)). The converse holds too: a ```default``` after a case for every enumerator can never be taken, so it's a compile-time TypeError, as it is after a case for every subclass of a ```sealed abstract class```. A ```match``` reads it the same way. So is a second case for an enumerator's value, which an earlier case has already taken. The enumerators narrow outside a ```switch``` too: after ```if (a === Count.Zero) return;``` the binding is ```Count.One``` or ```Count.Two```, and a comparison with a value no enumerator has, or a truthiness test every enumerator settles, is a compile-time TypeError. A ```switch``` after that test needs no case for ```Count.Zero```. In the same way ```switch (shape.kind)``` needs a case for each kind that the members of a union have, and no other: with ```type Shape = { kind: Kind.Circle, r: float64 } | { kind: Kind.Square, side: float64 }``` those are the two, whatever else ```Kind``` lists.

```js
enum Count { Zero, One, Two };
let a: Count = Count.Zero;
switch (a) {
  case Count.Zero:
    break;
  case Count.One:
    break;
  // TypeError: switch over Count is missing case Count.Two (or add a default)
}
```

When the value of the switch expression can be an instance of a sealed class, a case label that names a class is an ```instanceof``` test. The labels are tested in source order, the matched case narrows the expression to that type, and a switch with no ```default``` must cover every direct subclass. This makes a sealed hierarchy exhaustive in the same way an enum is: adding a subclass turns every such switch into a compile-time TypeError until it's handled. A test before the switch takes its subclass out, so after ```if (node instanceof NumberNode) return;``` the other two are left to cover. ```null``` or ```undefined``` beside the class is one more case. [Which labels test for a class?](sealed-hierarchies.md#which-labels-test-for-a-class-and-what-do-they-have-to-cover) weighs that rule. A subclass that no label can name, such as the class of ```() => class extends Node {}```, makes the ```default``` necessary. An instance of a subclass that the source text doesn't show, made by a mixin or by ```Object.create(Node.prototype)```, is taken by no case; a switch that covers the class by its labels then throws a TypeError, as a ```match``` does. A case for a class an earlier case already covers, or for a class outside the hierarchy, can never be selected and is a compile-time TypeError, and outside a ```switch``` the direct subclasses of a ```sealed abstract``` class narrow as cases do: past an ```instanceof``` test whose branch returns, the binding is one of the other subclasses.

```js
function evaluate(node: Node): float64 {
  switch (node) {
    case NumberNode:
      return node.value; // node: NumberNode in this case
    case UnaryNode:
      return -evaluate(node.operand);
    case BinaryNode:
      return apply(node.op, evaluate(node.left), evaluate(node.right));
  } // Exhaustive over Node's direct subclasses, so no default and no trailing return
}
```

Over any other class, a label that names one is a compile-time TypeError, since no instance is equal to its class: ```match``` and ```is``` test for any type.

A ```default``` clause disables the check, as with enums. Since the sealed class itself may be instantiable, it's a valid case label for its own instances and must be listed when it is:

```js
sealed class Shape {}
class Circle extends Shape {}
switch (shape) {
  case Circle:
    break;
  case Shape: // Instances of Shape itself
    break;
}
```

A ```switch``` that has outgrown its labels - wanting destructuring, guards, or an expression result - is the [pattern matching](patternmatching.md) extension's ```match```, which keeps this section's exhaustiveness and narrowing and adds the pattern grammar on top; ```switch``` remains the statement-and-equality half of that division.

#### Divergence

A statement *diverges* when no path of control through it completes normally. The analysis composes statement completions and established immediate call-result contracts, without executing code or analyzing arbitrary callee bodies:

- ```return```, ```throw```, and a ```break``` or ```continue``` targeting an enclosing statement diverge.
- An evaluated call with an established selected `never` result has no normal successor, while its possible exception still reaches handlers and finalizers. Unknown or returning alternatives prevent this proof; a Promise or generator containing `never` is still a normally returned object. A function that a script declares can be replaced by code that isn't known, so after such code a call of it proves nothing; it still counts as [the end of its path](replaceable-never.md) wherever a program would otherwise be refused, and the checks that rest on it stay in the program.
- A block diverges when any statement in it diverges.
- An ```if``` diverges when it has an ```else``` and both branches diverge.
- A ```switch``` diverges when it's exhaustive - every enumerator, every direct subclass, or a ```default``` - and every case clause diverges.
- ```while (true)``` and a ```for``` without a test, such as ```for (;;)``` or ```for (let i = 0; ; i++)```, diverge when no ```break``` targets them.

Divergence has two consequences. A case clause whose body diverges needs no ```break``` and is not a fallthrough, and a function whose body diverges satisfies a non-```void``` return type with no trailing ```return```. An empty case label - one with no statements before the next ```case``` - is not a fallthrough either; it shares the following clause's body, which is how several labels group onto one clause.

```js
function transition(status: Status, event: Event): Status {
  switch (status) {
    case Status.Draft:
      switch (event) { // Exhaustive over Event, every case diverges, so this switch diverges
        case Event.Send: return Status.Sent;
        case Event.Cancel: return Status.Void;
        case Event.Pay: throw new TypeError('Cannot pay a draft');
      } // No break needed: control cannot reach the next case
    case Status.Sent:
      switch (event) {
        case Event.Pay: return Status.Paid;
        case Event.Cancel: return Status.Void;
        case Event.Send: return Status.Sent;
      }
    case Status.Paid:
    case Status.Void:
      throw new TypeError('terminal');
  } // The outer switch diverges, so transition needs no trailing return
}
```

This is the checkable part of what other languages express with an uninhabited type, and it's what justifies the missing trailing ```return``` in the sealed class switch above.

#### Exhaustiveness and its Limits

An enum or sealed hierarchy requires case coverage. For a Boolean or a finite union of literals, coverage can also prove that a function returns on every path. A statement may still handle just some values. A literal union permits a defensive `default`. A reachable `break` can leave the switch even when every value has a label.

```js
function permission(mode: 'read' | 'write'): uint8 {
  switch (mode) {
    case 'read': return 1;
    case 'write': return 2;
  }
}
```

For example, an enum requires all its labels or a `default`. Omit a label from the string example above and the missing path matters only where a result is required.

```js
enum Mode: string { Read = 'read', Write = 'write' };
function f(mode: Mode) {
  switch (mode) {
    case Mode.Read: return 0;
    case Mode.Write: return 1;
  } // Exhaustive
}
```

Dispatching on the shape or contents of an arbitrary value is [pattern matching](patternmatching.md)'s territory, where ```is``` takes a full pattern and ```match``` takes a clause per case; the form here is the single structural test.

### 128-bit Integer Types

```int128``` and ```uint128``` follow the same rules as the 64-bit types: they're value types with a fixed layout and alignment, they don't implicitly convert to ```number``` any more than any other value type does, and their literals are typed by propagation rather than a suffix. Engines implement them as a pair of 64-bit limbs, as .NET, Rust, and the C compilers do. They exist because several ordinary values don't fit in 64 bits: a UUID, an IPv6 address, a ```decimal128``` significand, and the epoch nanoseconds of a [Temporal](temporal.md) instant, which spans about 8.64e21 and so needs 74 bits.

```js
const id: uint128 = 0x550e8400e29b41d4a716446655440000;
const nanoseconds: int128 = 8640000000000000000000;
// const n: number = id; // TypeError: uint128 is not assignable to number. Use number(id) or id.toString()
```

Nothing in SIMD changes: the 128-bit lanes of the SIMD types are unrelated to these scalar types.

### Proxy and Typed Objects

A ```Proxy``` synthesizes an object's shape from traps that may return anything. That is in direct tension with what typed objects exist to provide, so the interaction is defined by how much of the guarantee a given target still holds.

Instances of typed classes and typed arrays are backed by memory layouts rather than property tables. A field read is an offset load the engine performs without consulting a handler, and there is no correct point at which to run a trap. Constructing a proxy over one is a TypeError:

```js
value class A { a: uint8; }
// new Proxy(new A(), {}); // TypeError: A is a typed class
// new Proxy(Span.<uint8>(new ArrayBuffer(1)), {}); // TypeError: a typed array is layout-backed
new Proxy({ a: 0 }, {}); // Unchanged, an untyped object
```

At a proved intrinsic `new Proxy` or `Proxy.revocable` operation, a target whose every possible type carries forbidden typed-array or sealed class storage is rejected early. Sealing contributed by a base survives a `dynamic` subclass; the identity of a class that is not a value class permits weak holding but does not make sealed fields interceptable. A structural view does not establish physical layout. Ordinary objects and native ECMAScript TypedArray objects remain eligible under this rule. An unknown or ordinary-compatible alternative prevents rejection. The origin proof must account for lexical shadowing, aliases, eval, mutable globals/properties and unknown effects; a name spelling or a runtime IC guard alone is insufficient. No getter or trap runs to establish it.

An ordinary object may carry typed own properties from the object typing section. Proxying one is allowed, and every trap result for a typed property is checked against that property's declared type. This extends the existing proxy invariants, which already force a trap to tell the truth about non-configurable, non-writable data properties:

```js
const o = { (a: uint8): 0 };
const p = new Proxy(o, {
  get(target, key) {
    return 'a';
  }
});
// p.a; // TypeError: the get trap returned a string for property 'a' of type uint8
```

```deleteProperty``` on a typed property is a TypeError, as ```delete``` is elsewhere in this proposal, and ```defineProperty``` cannot change a property's ```type```.

#### Proxies as Interfaces

A proxy is a structural value, so it can implement an interface. Because the shape comes from traps rather than storage, each trapped read is checked against the interface's member type at the read, which is the same boundary at which a cast is checked:

```js
// Intrinsic declaration signature: Proxy<T: type = any>

interface ProxyHandler<T: type> {
  get?(target: T, key: string | symbol, receiver: any): any;
  set?(target: T, key: string | symbol, value: any, receiver: any): boolean;
  has?(target: T, key: string | symbol): boolean;
  deleteProperty?(target: T, key: string | symbol): boolean;
}
```

```js
interface ICounter {
  count: uint32;
}
const counter: ICounter = new Proxy.<ICounter>({ count: uint32(0) }, {
  get(target, key) {
    return 0;
  }
});
counter.count; // uint32, checked on the way out of the trap
```

```Reflect.typeOf``` on a proxy reports ```T```, the type it was constructed with, since that is the contract the trap checks enforce. Without a type argument a proxy is ```any``` and behaves as it does today.

The tradeoff is deliberate: a proxy exchanges the engine's ability to elide checks for the ability to synthesize shape. A typed class instance never makes that exchange, which is why it cannot be a target.

#### Reflect

The ```Reflect``` methods mirror the operations above. ```Reflect.get``` and ```Reflect.set``` obey a property's declared type, ```Reflect.defineProperty``` accepts the ```type``` key of a descriptor, ```Reflect.deleteProperty``` on a typed property is a TypeError, and ```Reflect.typeOf``` returns a runtime type object as described in the typeof section.

### Keyed Collections

Explicit type arguments and an immediate typed adoption both check the collection's final contents after construction consumes its seed. Each surviving key/value/element converts at its declared type. For a proved intrinsic constructor with established iterator and insertion behavior, finite literal seed facts can make a failed conversion an early error. Map positions remain separate, and known primitive keys use the collection's actual equality rule before adoption: `new Map.<string, uint8>([["x", "bad"], ["x", 1]])` is valid because the incompatible value has been overwritten. Reversing those entries fails. All seed expressions still evaluate in order, and conversions remain at adoption rather than being applied to transient entries.

A proved collection constructor also checks its input protocol. Omission, `null` and `undefined` create an empty collection. Other inputs need the synchronous iterator the operation actually uses. A numeric type alone does not prove non-iterability: an earlier script may have installed `Symbol.iterator` on its boxed prototype. Use established lookup and effect facts; unknown getters or replacement methods stay dynamic.

A Map seed entry must first be an Object, then supplies its key and value by reads of `"0"` and `"1"`. Ordinary `{0: "x", 1: 1}` entries are valid; neither array identity nor a two-element length is required. A proved non-Object entry fails during traversal even if later entries would overwrite its key. A proved absent positional read supplies `undefined`, but a short array may inherit that position. Getters and unknown traversal effects stay dynamic. Surviving-value conversion still happens only after ordinary insertion.

Unknown keys that may overwrite a value, general iterables/spreads, getters, replaced constructors/iterators/adders and unresolved origins retain runtime checks. The bounded proof neither infers a permanent type for bare collections nor closes open object shapes; ordinary literal numeric and declared user conversions remain available. Nullish and empty seeds remain valid. Weak collections retain their separate eligibility requirements.

A typed collection member has the same contract through a known String key as through its dotted name: `s["add"]` on `Set.<uint8>` accepts the same arguments as `s.add`. Constant aliases and parentheses preserve a known key. The resolved built-in identity determines the signature; a user-defined class named `Set` keeps its own members. This describes the typed view without asserting intrinsic method identity or eliding runtime lookup, `this` binding, key effects or reference-liveness checks. An unknown key or an `any` receiver remains dynamic.

```Map``` and ```Set``` compare keys with SameValueZero, which for a primitive is value equality and for an object is identity. A value type class instance is neither, so it needs a rule of its own: **value type keys compare structurally**, field by field with SameValueZero, which is what ```==``` on them already does.

Everything in this section is about a collection that HAS type arguments. **A ```Map``` or ```Set``` written without them is an ordinary JavaScript ```Map``` or ```Set``` and stays one**: ```size``` is a Number, keys and values are unconstrained, and no program that does not use these types can observe any of it. This is the carve-out an array already has, where a plain ```[1, 2, 3]``` reports a ```length``` that is a Number, and the two forms coexist in one program without interacting.

Comparison and hashing are defined over a type's fields, never its byte image, because alignment padding is not observable. Each field compares by its own kind: a value type field recursively and structurally, a fixed-length array field element by element, since it's inline storage, and a reference field by identity. That last distinction is the same one that decides whether the containing class is a value type at all.

```js
value class BitSet {
  readonly words: [4].<uint32>; // Inline storage, so BitSet is a value type
}
const a: BitSet;
const b: BitSet;
a === b; // true, equal field by field

const index = new Map.<BitSet, Archetype>();
index.set(a, archetype);
index.get(b); // archetype, the same key by value
```

A value type key is copied into the collection when it's inserted, because that is what assigning a value type does. Mutating the original afterwards cannot move a key out of its bucket:

```js
let mask: BitSet;
mask.add(3);
index.set(mask, archetype); // The collection holds its own copy
mask.add(7); // The stored key is unaffected
index.get(mask); // undefined, a different key
```

This is worth stating because it's the failure mode of struct keys in other languages, where a mutable key inserted by reference corrupts the table it lives in. Value semantics forecloses it.

Type objects are interned, so they're ordinary reference keys and identity does the right thing. A registry keyed on types replaces the string keys and casts the same code needs elsewhere, and scalar entries take a wrapper class so their type is distinct:

```js
value class FixedDeltaTime {
  value: float32;
}
value class Gravity {
  value: [2].<float32>;
}

const resources = new Map.<type, any>();
resources.set(FixedDeltaTime, { value: 1 / 60 } := FixedDeltaTime);
resources.get(FixedDeltaTime).value; // Not a string, so it can't be misspelled
```

Two comparisons appear in this proposal and it's worth naming the difference. Keyed collections use SameValueZero, so ```+0``` and ```-0``` are the same key, as they are in ```Map``` today. Generic specialization identity uses SameValue, so ```A.<0>``` and ```A.<-0>``` are distinct types and ```A.<NaN>``` is usable. Each comparison matches its context; neither is a special case for value types.

```WeakMap``` and ```WeakSet``` are unaffected. They require identity for lifetime, not for lookup, so value types remain a TypeError there, as described next.

### Weak References

Weak references require identity. ```WeakRef```, ```WeakMap``` keys, ```WeakSet``` values, and ```FinalizationRegistry``` targets accept reference types: ordinary objects, class instances, typed arrays (which are objects), functions, and unregistered symbols.

```js
class WeakRef<T: type extends object | symbol> {
  constructor(target: T);
  deref(): T | undefined { /* … */ return undefined; }
}
class WeakMap<K: type extends object | symbol, V: type> {
  get(key: K): V | undefined { /* … */ return undefined; }
  set(key: K, value: V): WeakMap.<K, V> { /* … */ return undefined; }
  has(key: K): boolean { /* … */ return false; }
  delete(key: K): boolean { /* … */ return false; }
}
class WeakSet<T: type extends object | symbol> {
  add(value: T): WeakSet.<T> { /* … */ return undefined; }
  has(value: T): boolean { /* … */ return false; }
  delete(value: T): boolean { /* … */ return false; }
}
class FinalizationRegistry<T: type> {
  constructor(callback: (heldValue: T) => void);
  register(target: object | symbol, heldValue: T, unregisterToken?: object | symbol): void { /* … */ }
  unregister(unregisterToken: object | symbol): boolean { /* … */ return false; }
}
```

A value type has no identity to weakly hold. It is copied on assignment, and when it lives inside a typed array its lifetime is the array's, not its own, so weakly referencing it is meaningless rather than merely useless. Passing one is a TypeError, statically when the type is known and at runtime otherwise. This includes value type classes, whose instances copy on assignment as described in the class value type section:

```js
let a: uint8 = 0;
// new WeakRef(a); // TypeError: uint8 is a value type

value class A { a: uint8; } // A value type class
const b = new A();
// new WeakRef(b); // TypeError: A is a value type

const c: [10].<A>;
// new WeakRef(ref c[0]); // TypeError: an element's lifetime is the array's

const d: [10].<uint8>;
// new WeakRef(d); // TypeError: a fixed-length array of a value type is a value type

const e: [].<uint8> = [1]; // A growable typed array is an object
new WeakRef(e); // WeakRef.<[].<uint8>>
```

It makes no difference how the value came to exist. A default, a copy taken by a parameter or a return, and an element read through a view onto a buffer are values of the class as much as the result of ```new``` is, and each is refused in the same way where the checker did not see it:

```js
function keep(x: A) {       // x is a copy
  const u: any = x;
  // new WeakRef(u);        // TypeError
}
```

The boundary is the class being a value type class, since that is what has no identity. A typed class that is not one is held by reference and is held weakly like any object, and that is every typed class not declared ```value```.

```js
class Failure extends Error { status: uint16 = 500; } // typed, and not a value class
const reported = new WeakSet();
reported.add(new Failure('down'));                    // an error already reported

class Cache { entries: [].<uint8> = []; }             // typed, and not a value class
new WeakRef(new Cache());

value class Person { name: string; age: uint8; }            // a value type class
// new WeakRef(new Person());                         // TypeError: Person is a value type
```

Being proxied has a different boundary: the class being typed and therefore sealed. That one is about storage and not identity, so a ```Cache``` is held weakly and cannot be the target of a ```Proxy```.

| Which typed classes can be held weakly | Ergonomics | Prior art | Performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| None but those declared ```sealed``` or ```abstract``` | An error with a typed field cannot go in a ```WeakSet```, nor a cache in a ```WeakMap```, though each is one object under every name | None found | None | The refusal's reason, that a value type has no identity, is not true of what it refuses | Rejected |
| Every typed class that is not a value type class | A class is held weakly exactly when it is held by reference. One fact to know, and it is the one that already decides copying and ```===``` | Java's value objects are the ones its weak references do not take. C#, Swift and Rust offer a weak reference only to a reference type | None | The refusal and its reason agree | **Chosen** |
| Every typed class, value type classes too | Nothing is refused | None | None | A weak reference to a copy observes nothing | Rejected |

The nullable union ```A | null``` does not change this. It is inline storage with a discriminant rather than a separate allocation, but a weak reference is checked against the value, and the value is the same instance under either binding type:

```js
let e: A | null = new A();
// new WeakRef(e); // TypeError: A is a value type, and A | null is the same value
```

Where the type is known statically, all of these are compile-time errors - at the type argument of ```WeakMap```, ```WeakSet``` or ```WeakRef```, and at the argument of ```new WeakRef```, ```set```, ```add``` and ```register```:

```js
// new WeakMap.<string, uint8>();   // TypeError: string cannot be held weakly
// new WeakSet.<uint8>();           // TypeError: uint8 cannot be held weakly
// type R = WeakRef.<A | null>;     // TypeError: A | null cannot be held weakly
new WeakMap.<object | symbol, uint8>(); // the constraint itself
```

A proved intrinsic `new WeakRef.<T>(target)` checks the actual target's weak-holdability as well as its compatibility with `T`. Explicit specialization does not bypass the eligibility check. Named arguments and established spreads use ordinary argument binding; unknown origins or positions remain dynamic, and shadowed constructors use their own contracts.

`new FinalizationRegistry.<T>(callback)` contextually types the callback as `(heldValue: T) => void`, including when supplied by the public name `callback`. Known non-callable values and incompatible parameter contracts are early errors. Optional, defaulted and rest callbacks follow ordinary function compatibility, and a returned value is ignored. Dynamic values meet the same constructor boundary at runtime. The checker does not run a cleanup callback, force collection or promise cleanup timing.

```FinalizationRegistry```'s held value is unconstrained, so it can be a value type. This is the common case, since a held value must not be the target and is usually a key or handle:

```js
const registry = new FinalizationRegistry.<uint32>((handle) => {
  release(handle); // handle: uint32
});
registry.register(texture, textureHandle);
```

Registered symbols from ```Symbol.for``` remain a TypeError, as they do today. Under the [threading](threading.md) extension's shared heap a target is live while any thread holds it, and a cleanup callback is queued on the thread that registered it.

### Global Objects

The following global objects could be used as types:

```AggregateError```, ```ArrayBuffer```, ```AsyncDisposableStack```, ```AsyncIterator```, ```DataView```, ```Date```, ```DisposableStack```, ```Error```, ```EvalError```, ```FinalizationRegistry```, ```Iterator```, ```Map```, ```Promise```, ```Proxy```, ```RangeError```, ```ReferenceError```, ```RegExp```, ```Set```, ```SharedArrayBuffer```, ```SuppressedError```, ```Symbol```, ```SyntaxError```, ```Temporal```, ```TypeError```, ```URIError```, ```WeakMap```, ```WeakRef```, ```WeakSet```

## Extensions

### Reactivity

[Exact history](reactivity.md#exact-history) records an authorized graph independently of display lifetime. Check [storage coverage](reactivity.md#observation-coverage) before relying on a backing. [Reactivity](reactivity.md) describes demand-driven formulas, scoped effects and [live queries](reactivity.md#live-queries) over ordinary storage. The [captured JSX demo](examples/jsx.md#the-demo) uses the same view across two independent panels. The [sample editor](reactivity.md#array-observations-and-borrow-validity) shows array edits through old aliases, a reference and a window.

### Standard Library

This extension collects the typed signatures of the standard library's generic methods: the iterator helpers, grouping, the Set operations, the Promise statics, and ```Array.fromAsync```.

[Standard Library](standardlibrary.md)

### Structure of Arrays

This extension adds ```SoA.<T>```, a typed array that stores its elements as parallel per-field columns while presenting the element API of ```[].<T>```, for cache locality, vectorization, and attribute upload.

[Structure of Arrays](soa.md)

### Memory Layout

This extension defines the in-memory layout of value types: the ```byteLength```/```alignment```/```bitLength``` a type reports, natural alignment and padding, inheritance layout, and the ```@packed```/```@align```/```@offset```/```@endian``` decorators for wire formats, offset unions, and bit-fields.

[Memory Layout](memorylayout.md)

### References and Borrowing

This extension defines ```ref```, a borrow of a storage location - a variable, property, or value-type array element - with reference parameters, reference iteration, ```ref``` callbacks and returns, and the liveness rules that keep a reference safe without a borrow checker.

[References and Borrowing](references.md)

### Type Objects and Reflection

This extension defines type objects - types as first-class interned values - ```Reflect.typeOf```, structural identity, compile-time type expressions and ```keyof```, and how a type's structure is reflected.

[Type Objects and Reflection](typeobjects.md)

### Error Handling

This extension defines typed ```catch``` clauses, the errors a typed program raises where the language inserts a check, custom error types, asynchronous errors, and why the proposal keeps exceptions rather than a ```Result``` type.

[Error Handling](errorhandling.md)

### Ranges

This extension adds range literals - ```a..<b```, ```a..=b```, ```a<..<b```, ```a<..=b```, and the open-ended ```a..```, ```a<..```, ```..<b```, ```..=b```, and ```..``` - as typed values that carry their endpoints and each endpoint's inclusivity, for iteration, slicing, bounded types, and random generation. Every range that has an end says whether it includes it; there is no ```a..b```.

[Ranges](ranges.md)

### Math.random

This extension types random generation: ```Math.random.<T>(range)``` draws a value of a numeric type from a range, with seeded generators and distribution methods.

[Math.random](random.md)

### Operator Overloading

This extension works the operator rules through a 2D and 3D math library, covering scalar operands on the left, the SIMD intrinsics a matrix multiply needs, and what an engine must guarantee to compile it well.

[Operator Overloading](operatoroverloading.md)

### SIMD

This extension covers lane access, component accessors such as ```v.xyz``` and ```v.rgba```, permutation, and masks for the ```vector.<T, N>``` types.

[SIMD](simd.md)

### Rational Numbers

This extension defines ```rational```, an exact fraction of two integers kept in canonical form, with language-level arithmetic and comparison operators and structural equality.

[Rational Numbers](rational.md)

### Complex Numbers

This extension defines ```complex```, a value type with a real and an imaginary part, an ```i``` suffix for imaginary literals, and language-level complex arithmetic.

[Complex Numbers](complex.md)

### Decimal Numbers

This extension defines the IEEE 754-2008 ```decimal32```/```decimal64```/```decimal128``` types: base-ten value types with exact decimal literals, language-level arithmetic, and fixed-scale money types through ```DecimalContext```.

[Decimal Numbers](decimal.md)

### Regular Expressions

This extension types regular expression literals by their capture groups, giving match results exact tuple and named group shapes, typed replacement callbacks, and string narrowing through pattern constraints.

[Typed Regular Expressions](regexp.md)

### Temporal

This extension covers typed Temporal signatures, units as an enumeration, and durations as dimensioned quantities that participate in the primitive metadata unit system.

[Temporal](temporal.md)

### Generics

A class case can omit a trailing parameter that has a default. With `U: type = T`, the case `Pair<const X>` selects pairs whose two type arguments agree. A written `_` in the second position accepts any argument there. [Defaulted positions in class specializations](class-selector-defaults.md)

A scalar default can call a generic builder using its written arguments. Type parameters receive Type Objects and value parameters receive values checked against their domains. An integer bound in a case filter uses its value after conversion. [Generic builders in defaults and case filters](generic-builder-defaults.md) A tuple default and the equivalent written run identify one specialization after each value is admitted to its pack position. [Value-pack identity and reflection](value-pack-identity.md)

A function case can use the same shorthand. A stored application and an inferred call use the selected declaration's return type when the owner arguments and filter determine it. [Defaulted positions in callable specializations](callable-selector-defaults.md)

An established class application exposes the methods, fields and accessors of its selected case. A consumer can depend on a case's literal return type across a re-export. [Member types of selected class cases](selected-class-members.md)

[Generics](generics.md)

### Higher-Kinded Types

This extension lets a generic parameter stand for a generic *declaration* rather than a type, so one declaration can serve a family that differs only in a wrapper — an ```Iterator<W<_>, T>``` covering both the synchronous and asynchronous forms. Arity is written rather than inferred, application is always explicit, and the reasons for both are the evaluation budget's.

[Higher-Kinded Types](higherkindedtypes.md)

### Decorators

This extension introduces a compact syntax for defining and specializing decorators with types. It focuses on allowing compile time decorator calculations which provide typed feedback in editors and no overhead at runtime.

[Decorators](decorators.md)

### Primitive Metadata

This extension adds the ability to apply constraints at compile time and runtime. This allows the implementations of units of measure and JSON Schema bounds checking. It can simplify common decorator patterns and allows editors to perform custom type refinement.

[Primitive Metadata](primitivemetadata.md)

### Dependent Record Types

This extension covers syntax for supporting JSON Schema's dependentRequired, dependentSchemas, and if/then/else structures for compile time evaluation.

[Dependent Record Types](dependentrecordtypes.md)

### Serialization

This extension covers typed JSON parsing and stringification, structured clone of typed values, and binary layout - validating data at I/O boundaries with the machinery from primitive metadata, dependent record types, and reflection.

[Serialization](serialization.md)

### Threading

This extension covers real threads over one shared heap: ```callThread``` spawning any function onto another core in the same realm, the ```shared``` modifier that marks the value types crossing threads, ```Atomics``` extended to typed bindings and own properties, ```Lock```, ```Condition```, and ```ThreadLocal```, parallel iteration over a pool, and the relaxed memory model that governs racing access.

[Threading](threading.md)

### Composites

This extension integrates interned composites with the type system: frozen, ```null```-prototype objects where equal contents are one object, so ```===```, ```Map```, and ```Set``` compare structurally with nothing new to learn. It covers typed creation through ```Composite.<T>```, type-sensitive interning over SameValueZero, the tuple kind, canonicalization, and the per-heap registry.

[Composites](composites.md)

### do Expressions

This extension adds ```do { ... }```, a block that produces a value, with the completion type a typed language needs and the Early Errors that keep it predictable; ```do *``` and ```async do *```, the generator forms, whose type is inferred as a ```Generator.<Y, R, N>```; and the block decorator contexts that follow from a block finally having a value to replace.

[do Expressions](doexpressions.md)

### Pipeline Operator

This extension adds ```|>```, which binds its left side to the topic ```%``` and evaluates its right side, so a computation reads in the order it happens whether or not its steps are methods. The typed part is that the topic is a binding rather than a substitution: it carries the left side's type, a contextual type reaches through it, and a test on it narrows. It also states two refusals — ```|>``` is not overloadable, having no operand to resolve on, and ```ref %``` is an error, because a topic is a value and not a place.

[Pipeline Operator](pipelineoperator.md)

### Pattern Matching

This extension adds the ```match``` expression and its pattern grammar - literal, binding, type, object, array, range, regular expression, and extractor patterns, with ```and```/```or```/```not``` and guards - checked exhaustive over closed subjects, narrowing through every arm, and widening ```is``` to take a pattern.

[Pattern Matching](patternmatching.md)

## New Syntax and Backwards Compatibility

All new syntax in this proposal is a syntax error in current ECMAScript, so no existing program changes meaning:

- ```enum``` is already a reserved word. ```interface``` and ```implements``` are reserved in strict mode and are treated as reserved everywhere this proposal uses them as declarations.
- ```type```, ```ref```, ```operator```, ```dynamic```, ```partial```, ```sealed```, ```readonly```, ```shared```, ```inline```, ```where```, and ```is``` are contextual keywords. They're only treated as keywords in positions that don't parse today. For example ```type X = 1;``` is currently a syntax error on one line, and the grammar uses a [no LineTerminator here] restriction after ```type``` so a two-statement sequence split across lines keeps its current meaning. Extensions introduce further contextual keywords the same way, each a keyword only where it would be a syntax error today: ```meta``` and ```primitive``` in [primitive metadata](primitivemetadata.md), ```namespace``` where an extension uses it, and ```match```, ```when```, ```and```, ```or```, and ```not``` in [pattern matching](patternmatching.md), whose compatibility argument that document makes in full.
- ```:=``` and ```.<``` are token sequences that cannot appear in any valid program today, which is why the typed assignment and generic application syntaxes are built on them.
- ```a: Type``` annotations appear only in declaration positions (bindings, parameters, class members, return types) where a ```:``` is currently invalid. Object literal and destructuring positions, where ```:``` already has a meaning, use the parenthesized ```(a: Type)``` form throughout the proposal for exactly this reason.

Checking follows the same line: the errors that read types inferred from code, and the contracts this proposal gives things JavaScript already has, apply only to code that uses the proposal's syntax (see [Checked Code](#checked-code)).

### Strict Mode

Typed code is strict mode code. A syntactic type annotation in a Script's own body, or in a function-like unit's parameters, return position or own body, makes that whole unit strict regardless of source order. Nested functions inherit strictness. A nested function's annotations, including its parameter and return annotations, belong to that function and do not make its parent or siblings strict. Class bodies and modules remain strict as before; a class body's annotations do not activate the enclosing Script's mode. A method's computed name and decorator expressions belong to their enclosing evaluation scope.

The trigger is a written type annotation, including `any`, without resolving its type. Conversion expressions, inferred types and other type syntax do not independently activate this rule. Ordinary code with no owning or enclosing annotation keeps its mode, and typed and sloppy functions call each other normally. Implicit strictness uses the normal strict-code restrictions and runtime semantics; it does not insert a `'use strict'` directive or add that directive's separate restriction on non-simple parameter lists. Direct eval inherits strictness normally; dynamically constructed functions classify their own combined parameter/body source.

Each sloppy mode behavior this removes is one that conflicts with something typed code depends on:

- ```with``` introduces bindings whose types cannot be known statically.
- The ```arguments``` object is unmapped, so a write through ```arguments[0]``` cannot bypass a parameter's declared type. Typed rest parameters are the replacement.
- Assignment to a non-writable property throws rather than failing silently, matching typed assignment, which throws a TypeError on a type mismatch.
- ```this``` is ```undefined``` rather than the global object in a function called without a receiver, which matters when ```this``` is typed.
- ```delete``` of an unqualified identifier is a SyntaxError. Deleting a typed field or typed array element is a type error per the interfaces and arrays sections, reported before evaluation when statically determined and as a TypeError otherwise.
- Legacy octal literals and the ```\8``` and ```\9``` escapes are SyntaxErrors, keeping the numeric literal grammar unambiguous alongside separators and type propagation to literals.
- ```Function.prototype.caller``` and ```arguments.callee``` are absent, so a function's identity cannot be recovered from its frame.
- A direct ```eval``` gets its own scope and cannot introduce bindings into the enclosing typed scope. This removes the need for guards against injected declarations. Eval can still assign to reachable mutable bindings, so it does not establish that their values or a callee's identity are unchanged.

An annotation of `any` has this same strictness effect. It does not authorize checking to substitute an initializer result or skip ordinary lookup and execution. [Eval and nominal ancestry](eval-name-stability.md) separates this scope rule from class-origin evidence and explains when a receiving boundary must remain dynamic. The [origin-evidence audit](origin-evidence-audit.md) describes the shared rules for static consumers and runtime enforcement. Reachability diagnostics concern written continuations: an always-nullish optional receiver makes the rest of its chain unreachable, while redundant `?.` on an established non-nullish receiver remains permitted.


### Checked Code

Checking follows the same line as the syntax: code that uses none of this proposal's syntax behaves exactly as it does today. A function, method, class, Script or Module is *checked code* when its own source uses any syntax this proposal adds: an annotation, ```:=```, ```.<>```, ```is```, ```ref```, ```type```, ```interface```, ```enum```, ```do```, ```match```, a range, a pipeline, a decorator, a class modifier and so on. Everything nested in checked code is checked too, wherever in the unit the syntax appears, while a nested function's syntax checks only that function.

Checked code adds two kinds of error that plain JavaScript never sees:

- Tests whose result the types already settle, such as ```if ([])```, ```for (const x of [])``` or a repeated ```else if (a < b)```. Outside checked code they run as they always have.
- The contracts this proposal gives things JavaScript already has: the typed signatures of built-in methods (```[1, 2, 3].includes("2")```), stores to built-in accessors (```new Map().size = 4```), the operands of arithmetic, the value that a loop, a spread or a pattern iterates, the object operand of ```in``` and ```instanceof```, calls of values that are not callable, and overload sets from duplicate function declarations. Outside checked code these keep JavaScript's behaviour, run-time errors included, and duplicate declarations keep the rule that the later one wins. An overload set forms when at least one declaration of the name is checked code; an unannotated declaration then joins it as a fallback.

Errors about declared types, and about the globals this proposal adds (```uint8("hello")```, ```new uint8()```), apply everywhere, since no existing program can reach them. A type that was only worked out from plain code isn't a declared one, so ```function f() { return 1; } f = null;``` runs as it always has, and so does a function that returns a mocked ```Date.now()```. [Code without types](plain-code.md) shows what plain code meets when it uses typed code.

```js
if ([]) {}                                            // Fine: no proposal syntax, so it behaves as today
function f(p: number) { if ([]) {} }                  // StaticTypeError: the branch it guards is dead code
function g() { if ([]) {} function h(q: number) {} }  // Fine: h's annotation checks only h
```

Direct ```eval``` inherits its caller's classification, as it inherits strictness; indirect ```eval``` and ```new Function``` classify their own source. Checked code is not strict mode: strictness follows annotations only, because it changes run-time behaviour, while checking follows all of the proposal's syntax and only adds errors.

[Type-checking diagnostics](diagnostics.md) defines diagnostic identity, provisional and stable identifiers, source ownership, and the host-facing reporting policy. Diagnostic wording does not determine whether a rule applies.

## Modules

Since every annotation position in this proposal is new syntax, the built-in value type names are contextual type names requiring no import. The rest of the module surface follows from types being values:

- ```type```, ```interface```, and ```enum``` declarations use ordinary ```export``` and ```import```. An imported type behaves like a ```const``` binding.
- Typed function and class exports carry their full signatures in the module record, so overload resolution, cross-module inlining, and typed call sites work without re-declaration. If a producer imports `Animal` and `Dog` and overloads `pick` on those classes, a consumer sees the same two domains and results as a caller in the producer. Renaming the import or reaching it through a namespace preserves the signatures. The resolved module and local binding determine the declaration even when two sources have the same host display name.
- ```import()``` resolves to a namespace whose members keep their declared types, and deferred evaluation doesn't affect signatures. Its specifier uses implicit string conversion with the string hint. A participating specifier whose conversion is proved impossible is an early type error, including a Symbol or a selected conversion hook that cannot supply an admissible primitive. This is not a string-only input restriction: Number, null, BigInt and successful object conversions remain valid. An explicit `String(symbol)` is valid too. Unknown conversions, viable unions, ordinary JavaScript and `any` keep runtime promise-rejection timing. Checking does not invoke a loader or conversion hook. A participating options operand is also rejected early when every alternative fails either of two stages: options must be an Object or `undefined`, and its effective `with` member must be an Object or `undefined`. `null` is invalid at either stage. Inherited, specialized and getter-declared member contracts contribute without running a getter. Optional members, open views, unknown generics, `any` and viable alternatives retain runtime checks. This proof does not validate arbitrary declared attribute values: only enumerable own entries become attributes, and a type does not prove enumerability. Host attribute support and resolution remain separate runtime judgments.
- A module import may annotate its binding, as in ```import config: ServerConfig from './config.json' with { type: 'json' };```. The binding's type validates the module's value at evaluation - a load-time TypeError on failure - which the [serialization](serialization.md) extension relies on for typed JSON modules.

```js
// shapes.js
export type Point = { x: float32; y: float32; };
export interface Drawable { draw(): void; }
export function magnitude(p: Point): float32 { return Math.hypot(p.x, p.y); }

// main.js
import { Point, magnitude } from './shapes.js';
const p: Point = { x: 3, y: 4 };
magnitude(p); // signature known across the module boundary
```

# Examples

- [Binary Packet](examples/binarypacket.md): a bit-granular packet writer and reader with WebSocket and WebTransport usage.
- [Particle System](examples/particlesystem.md): value type pools, dimensioned integration, threaded updates, and GPU upload through views.
- [Expression Parser](examples/expressionparser.md): a tokenizer, recursive descent parser, and evaluator stressing enums, typed generators, and sealed hierarchies.
- [Invoicing](examples/invoicing.md): decimal money with a user-defined Currency meta type, Temporal dates, where-clause invariants, and typed JSON boundaries.
- [Entity Component System](examples/ecs.md): archetype storage over value type columns, compile-time component-to-type mapping, type-keyed resources and events, and delta replication for a networked game server.
- [Reactive Views](examples/jsx.md): a captured region compiling markup and control flow into calls on a reactive runtime, with per-site templates in `constant { }`, block decorators carrying `key` and `persist`, and a complete macro and demo runnable as devtools snippets. The engine knows nothing about JSX - the macro reads its own syntax and delegates the ECMAScript ranges.
- [Query Comprehensions](examples/linq.md): a captured region compiling `from`/`where`/`orderby`/`group by`/`join` into calls, with a higher-kinded source protocol, per-site query plans, and a provider that translates rather than evaluates.

# Previous discussions

Current Mailing List Thread: https://esdiscuss.org/topic/proposal-optional-static-typing-part-3

Second Thread: https://esdiscuss.org/topic/optional-static-typing-part-2  
Original thread: https://esdiscuss.org/topic/es8-proposal-optional-static-typing  
This one contains a lot of my old thoughts:   https://esdiscuss.org/topic/proposal-for-new-floating-point-and-integer-data-types  
https://esdiscuss.org/topic/optional-strong-typing  
https://esdiscuss.org/topic/optional-argument-types  

Completed inferred binding contracts must reach all dependent consumers, including deciding tests, while preserving the initializer's original source context and the consumer's current flow facts. See [completed binding contracts](inference-provenance.md#completed-binding-contracts-at-consuming-positions) and the specification's `sec-completed-binding-consumers`. Completion does not initialize a value or establish reference liveness.

Published callable results retain declaration-specific captures across same-named intermediate generic binders; see [published captures across same-named binders](inference-provenance.md#published-captures-across-same-named-binders).

An explicit generic argument whose description is pending still occupies its parameter slot and bypasses that slot's default; see [pending explicit arguments](inference-provenance.md#explicit-arguments-whose-descriptions-are-pending).

Alias application bounds survive transparent expansion, including when the result erases a constrained parameter; see [retained alias application obligations](inference-provenance.md#alias-application-obligations-survive-expansion).

An open supplied argument does not suppress another parameter's omitted default; see [application-specific function default obligations](inference-provenance.md#omitted-function-defaults-retain-their-own-obligations).

Completing a dependent default also rechecks the call's dependent value arguments, preserving contextual literal rules; see [completed defaults and their consumers](inference-provenance.md#completed-defaults-recheck-their-value-consumers).

Storing a pending specialization preserves its consumer dependencies without publishing an incomplete callable signature; see [stored pending specializations](inference-provenance.md#stored-pending-specializations-preserve-consumer-dependencies).

Exact numeric range counts and range-returning adapters: [range-adapters.md](range-adapters.md).

Numeric range scaling and unary reflection: [range-scaling.md](range-scaling.md).

Exact additive range arithmetic and common endpoint domains: [range-addition.md](range-addition.md) and [range-products.md](range-products.md), plus the static property contract in [range-properties.md](range-properties.md) and derived result contracts in [range-results.md](range-results.md).

[Defaulted tuple admission and storage](defaulted-tuple-admission.md) preserves supplied callable evidence, complete no-rest length domains, and positional copies.

[Nested omitted tuple defaults](nested-tuple-defaults.md) carries selected construction through structural and union boundaries, completing separate results before parent writes.

[Tuple defaults before a trailing array rest](tuple-rest-defaults.md) keeps omission positional and preserves the complete prefix/rest storage domain.

[Required finite and nested tuple rests](finite-tuple-rests.md) preserves finite extents with compact positional domains across checking, conversion and storage.

See [Defaults through tuple spreads](tuple-spread-defaults.md) for effective default placement, initializer provenance and compact omitted construction.

See [Collected extents in tuples with multiple rests](multiple-rest-admission.md) for exact run admission, compact arity proofs and the remaining backing work.

Repeated equal rest types can establish one complete positional domain; see [repeated-rest-domains.md](repeated-rest-domains.md).

Concrete array and tuple conversion retains source observations across failed membership; see [sequence-conversion-observations.md](sequence-conversion-observations.md).

Structural member values likewise remain inputs to the same receiving operation after failed membership. Conversion uses those observations, while ordinary data/path validation, live property-domain checks and required post-write observations remain in force; see [failed-membership-observations.md](failed-membership-observations.md).

The general heterogeneous-rest design and implementation gates are recorded in [heterogeneous-rest-storage.md](heterogeneous-rest-storage.md), including correlated backing, conversion selection and invariant reference contracts.

See [Scalar rest storage](scalar-rest-storage.md) for the bounded scalar implementation, including required finite runs, length-sensitive contracts, conversion decisions, and remaining limits. Pure numeric-source planning is covered there; exact class boundaries, correlated ordinary nominal tuple membership, selected simple constructors and source/inbound operators, and remaining object-target obligations are in [Object rest dependencies](object-rest-dependencies.md).
