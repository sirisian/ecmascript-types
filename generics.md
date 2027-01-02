# Generics

The goal of generics would be to represent compile-time or at the least JIT optimized codepaths. In this way they're more similar to C++ templates. In a type system they allow simple generic classes for specializing for types.

Concretely, the semantics are those of full specialization. Each application - ```A.<uint8>```, ```A.<uint16>``` - is a distinct type with its own type object, its value parameters are compile-time constants within the body, and layout reads such as ```T.byteLength``` constant-fold per instantiation. An engine may share generated code between two instantiations only where the sharing is unobservable, and that specifically excludes any characteristic a program depends on for correctness: a ```[N].<T>``` extent that must be a fixed size, an ```inline``` operator that must expand. Sharing is therefore an implementation freedom, never a change in meaning. The cost is the one C++ and Rust accept openly - specialization multiplies code size - and the width-family patterns like ```write.<uint.<N>>``` in the [binary packet](examples/binarypacket.md) example are where it shows most.

A specialization is written after the expression it specializes, ```f.<uint8>(x)``` or ```new A.<uint16>()```, and never after ```?.```: an optional chain takes no type arguments.

The big picture of this section is to write out a near complete generics section to ensure types aren't implemented in a way that makes this awkward. It should be near seamless to introduce these as the main proposal relies on them in a few language feature areas.

```js
value class A<T: type extends value = uint8> {
  a: T;
  constructor(a: T) {
    this.a = a;
  }
}
const a: A = new A(5);           // A.<uint8>: the annotation names the default
const b = new A.<uint32>(1024);  // A.<uint32>
const c = new A((7 := uint16));  // A.<uint16>: T inferred from the argument
const d = new A(5);              // A.<number>: an untyped literal is a Number
```

In that example by default the field ```a``` is type ```uint8```, but the programmer foresaw someone might need to change this sometimes. Rather than hardcode this, the library exposes a generic parameter. A default is what a parameter takes when nothing else binds it: a bare ```A``` in a type position is ```A.<uint8>```, as is ```A.<>```, and so is a construction whose arguments reach ```T``` through nothing. Where an argument does reach ```T```, inference beats the default, exactly as it does in every language with both: ```new A(5)``` with no annotation is ```A.<number>```, because ```5``` is a Number, and ```new A((7 := uint16))``` is ```A.<uint16>```.

### Operations under a bound

An established upper bound supplies the operations available in an unspecialized body. For `T: type extends { x: uint8 }`, reading `o.x` gives `uint8` and assigning a String to it is an early error, even when the function is unused. Bounds also supply readonly permissions, callable signatures, array element contracts and applicable primitive operations.

The parameter itself stays opaque. A value of the bound is not necessarily a value of `T`, a reference to the bound is not a reference to `T`, and a dependent expression still waits for its inputs. A store admitted by an upper bound alone is not proof that every narrower specialization admits it. Unknown or cyclic bounds remain conservative; checking an operation does not execute a dependent builder or invent a closed specialization.

### A bound that mentions its own parameter

A bound such as `T: type extends Eq.<T>` needs a candidate for `T` before the bound can be checked. In the call below, `v` is declared as `any`. The call can still infer `Point` from the actual arguments, check `Point` against `Eq.<Point>`, and enter the body with `T` bound to `Point`.

<!-- run -->
```js
interface Eq<T: type> { eq(other: T): boolean; }
class Point implements Eq.<Point> {
  x: uint8 = 1;
  eq(other: Point): boolean { return this.x === other.x; }
}
function same<T: type extends Eq.<T>>(a: T, b: T): boolean { return a.eq(b); }
const v: any = new Point();
if (!same(v, v) || !same.<Point>(v, v)) throw Error();
```

The candidate is provisional while the bound is checked. A failure leaves the next call independent. A reference supplies the location's declared type and keeps the usual liveness checks. If inference supplies no candidate, a declared default can supply one. The bound cannot serve as its own argument. This rule does not allow a computed constraint to evaluate its own parameter or a default to read a later parameter.

<!-- run: throws -->
```js
interface Eq<T: type> { eq(other: T): boolean; }
class Other { eq(other: string): boolean { return true; } }
function check<T: type extends Eq.<T>>(a: T): type { return T; }
const v: any = new Other();
check(v);
```

### Generic Application Syntax

Generic parameters are declared with ```<...>``` at declaration sites, as in ```class A<T: type> {}``` and ```function f<V: int32>() {}```. Every application of generic arguments, whether in a type or an expression, uses ```.<...>```, as in ```new A.<uint32>(1024)``` and ```f.<5>()```. The leading ```.``` removes the grammar ambiguity between generic argument lists and comparison operators, since ```a<b>(c)``` parses as chained comparisons today. Inside a generic argument list the tokens ```>>``` and ```>>>``` close nested lists, as in ```[].<[].<uint8>>```, rather than lexing as shift operators.

Operator declarations are the exception to the bare-```<...>``` at declaration sites: an operator's generic parameter list uses ```.<...>``` too, as in ```operator*.<T: type extends Ring>(rhs: T)```. The operator token may itself end in ```<``` or ```>```, so ```operator<.<D2: Dimensions>``` lexes unambiguously where ```operator< <D2: Dimensions>``` would collide with the ```<<``` token. An operator's list follows the rules of [Specialized Overloads](#specialized-overloads) below: ```operator+.<T: type>(rhs: T)``` declares a parameter, and ```operator+.<uint32>(rhs: uint32)``` fixes the argument.

### Declaring Parameters

Every entry of a declaration's parameter list states what kind of argument it takes. A type parameter is written ```T: type``` and a value parameter ```V: uint32```, and the two are one form: ```type``` is the domain of Type Objects, so a type parameter is a compile-time constant whose value is a type, which is what it already evaluates to in expression position. A bound follows the domain, ```T: type extends Ordered.<T>```, and a default follows both, ```T: type = uint8```. The kind is read from how the domain is written: ```type```, or ```[].<type>``` on a pack, takes types, and any other domain takes values. An alias of ```type``` is therefore refused with the spelling it stands for (```type Kind = type; function f<T: Kind>()``` is a TypeError asking for ```T: type```), which keeps the kind visible in the declaration itself, as Rust's ```const N: usize``` and C++'s ```typename T``` do, without resolving a name that may be declared later or imported. An alias of a value type is a value domain like the type it names: ```type Small = uint8; function f<N: Small>()``` takes a ```uint8``` constant.

```js
class Grid<T: type = float64, Rows: uint32 = 4, Cols: uint32 = 4> {}
function max<T: type extends Ordered.<T>>(a: T, b: T): T {}
function tuple<...Ts: [].<type>>(...values: Ts): Ts {}
function lanes<...I: [].<uint32>>() {}
function each<...Cs: [].<type> extends [].<Component>>(cb: (e: Entity, ref ...refs: Cs) => void): void {}
interface Iterator<W<_>: type, T: type, R: type = void, N: type = void> {}
```

A pack's annotation is its collection type, as a rest parameter's is: ```...I: [].<uint32>``` collects ```uint32``` constants and ```...Ts: [].<type>``` collects types. A bound on a pack of types bounds the tuple, so ```...Cs: [].<type> extends [].<Component>``` admits a pack whose every element is a ```Component```. A higher-kinded parameter keeps its holes, and its annotation says what an application of it yields: ```W<_>: type``` becomes a type when given one argument, and ```W``` alone is still not a type.

Roles are decided by the syntax, never by what a name resolves to. An entry with a ```:``` declares a parameter; a bare name is a *reference* to something already in scope, which in a declaration's list is how a [specialization](#specialization) names a fixed argument. So ```class Store<T: type> {}``` declares a family and ```class Store<uint32> {}``` specializes it, and neither reading depends on whether some ```T``` or ```uint32``` happens to be in scope. Earlier drafts of this document declared a type parameter with a bare name and treated a name that resolved to a type as a specialization, which made a declaration's meaning depend on its imports.

Three spellings are early errors that name their correction rather than alternatives:

- ```T: B```, where ```B``` is not a value domain - an interface, a class, ```object``` or an object shape, such as ```T: Ordered.<T>``` - declares a value parameter whose values would be objects, which a generic argument cannot be. The correction is ```T: type extends B```. Rust, Swift, and Kotlin all write a bound as ```T: B```, so this is the first mistake a reader from those languages will make, and it is caught where it is written rather than at some later application.
- ```T extends B``` with no domain is the same error with the same correction. One spelling per parameter means that deleting a bound cannot turn a parameter into a reference.
- A domain that admits both Type Objects and other values, such as ```V: any``` or ```V: type | uint32```, is refused, since an argument could bind it either way (see [Binding a value generic from an argument](#binding-a-value-generic-from-an-argument)).

A parameter may be named after a predefined type - ```uint32: type``` declares a parameter named ```uint32``` - and it then shadows that type by the ordinary lexical rule, in the signature and the body alike. Tooling warns, since it is rarely meant.

A generic function, method, or operator may not rebind one of its own type parameters at its own level: not as one of its parameters, not in a declaration at the top of its body, and not with a ```var``` anywhere in it, since the ```var``` hoists to the top. It is the rule an ordinary parameter already has (```function f(a) { let a; }``` is a SyntaxError), closed over ```var```, which for an ordinary parameter reuses the parameter's binding and for a type parameter would replace it for the whole body. A nested block, callback, or function may shadow it:

```js
function f<T: type>() { let T; }                // SyntaxError: T is a type parameter of f
function f<T: type>(T) {}                       // SyntaxError
function f<T: type>() { if (c) { var T; } }     // SyntaxError: the var hoists over T
function f<T: type>() { { let T = 5; } }        // OK: a nested block shadows it
class Pairs<K: type, V: type> {
  sum(m) { m.forEach((V, K) => { /* ... */ }); } // OK: the callback's own parameters
}
```

Generic function types and interface call signatures can declare `<T: type>(x: T) => T`. A generic arrow expression has a body and can declare a result type before its arrow. The type parameters scope over the parameters, result and body. An async arrow puts `async` on the same line as the opening `<`. The complete arrow head distinguishes this form from a comparison like `async < limit`.

<!-- run -->
```js
const identity = <T: type>(x: T): T => x;
const later = async <T: type>(x: T): Promise.<T> => x;
if (identity('value') !== 'value') throw Error();
const n: uint8 = identity.<uint8>(7);
const pending: Promise.<uint8> = later.<uint8>(n);
```


### Defaults of applied classes

A type argument with a default does not create an instance of its enclosing reference class. Once the class body is known, the same default check applies to a closed application as to a non-generic class.

<!-- run: static -->
```js
class Box<T: type> { value: T; }
let box: Box.<uint8>;
```

Initialize the binding with an instance, declare a class default, or admit absence explicitly. A nullable binding can start at `null`. An empty dynamic array of boxes needs no box.

### Library Type Applications

Dependent built-in applications retain their formation rules until their arguments are known. Recheck a closed application before publishing it, even through nested aliases, container arguments, member types or unused function signatures. For example, `type C<T: type> = Composite.<T>; type Bad = C.<uint8>;` fails the same shape rule as direct `Composite.<uint8>`, and an alias cannot hide an invalid `vector` lane type or count. Open applications remain deferred. Recursive traversal must terminate and keep shadowed parameters distinct; forming a type executes no value constructor.

Library declarations bind explicit applications using their declared parameter names, order, required arguments and defaults before forming or consuming a type. Annotation and expression spellings share this binding. Expand stated-extent spreads first; reject excess arguments, missing required arguments, unknown names, repeated supply and invalid positional/named ordering. A lexical shadow has its own declaration, and an expression application needs evidence of the actual generic selected.

| Declaration | Parameters | Defaults in an explicit application |
| --- | --- | --- |
| `Map`, `WeakMap` | `K`, `V` | None |
| `Set`, `WeakSet`, `WeakRef`, `FinalizationRegistry`, `Proxy` | `T` | None |
| `Promise` | `R`, `E` | Both `any` |
| `Generator`, `AsyncGenerator` | `Y`, `R`, `N` | `R` and `N` are `void` |

These lists are not variadic. Bare `new Map()` and construction without explicit arguments retain adoption or inference. Weak holdability constraints still apply after binding. Other families retain their own declarations; `Iterator` includes its wrapper parameter.

### Named Generic Arguments

A type argument may be supplied by name, mirroring named call arguments. This matters where a generic has parameters with defaults, since supplying only a later one otherwise means repeating the earlier ones:

```js
type Grid<T: type = float64, Rows: uint32 = 4, Cols: uint32 = 4> = { cells: [Rows * Cols].<T> };

let a: Grid.<float64, 4, 8>;  // repeats the two defaults
let b: Grid.<Cols: 8>;        // says what differs
```

The separator is ```:```, matching named call arguments rather than the ```=``` of a parameter's default — in a declaration ```=``` means *the default if none is supplied*, and in an application it would mean *the value being supplied*, which are opposite senses at the same position.

Positional arguments come first, so a positional argument's meaning never depends on the names used after it. Among the names, order is free. A parameter a named list skips takes its default whether it sits before, between, or after the named ones, so ```Grid.<Cols: 8>``` and ```Grid.<T: float32, Cols: 8>``` both leave ```Rows``` at 4.

```js
let c: Grid.<float64, Cols: 8>;   // fine
// let d: Grid.<Cols: 8, float64>;  // does not compile: positional after named
```

Three mistakes are errors rather than guesses, and each for the same reason: a name that silently did something else would change what the program means without a diagnostic. A name that matches no parameter is refused rather than ignored, since a misspelling would otherwise take the parameter's default. The same rule refuses a name on a form that declares no parameters, such as ```[4].<uint8>```, whose extent and element the grammar does not name. A parameter may not be supplied twice, whether by two names or by a name and a position.

Names work at every application site — a type annotation, an expression, ```new```, a heritage clause, an explicit call — and through every declaration form: aliases, interfaces, classes, functions, methods, statics, generators. A method's argument list addresses the method's own parameters; the enclosing class's are bound at the instance and are not names a call can supply, so ```v.lane.<I: 1>()``` binds the method's ```I``` and ```v.lane.<N: 2>()``` is the unknown-name error even though the class declares an ```N```.

Two spellings that bind the same arguments are one specialization: ```Grid.<Cols: 8>```, ```Grid.<float64, Cols: 8>```, and ```Grid.<float64, 4, 8>``` intern to one type, compare ```===``` in expression position, and share one specialized body. Identity is the ordered bindings, never the spelling.

The standard library's generics carry the parameter names their signatures are written with — ```Map.<K, V>```, ```Set.<T>```, ```vector.<T, N>```, ```int.<N>``` — so ```Map.<V: uint8, K: string>``` means what it says and ```Map.<Z: uint8>``` is the unknown-name error, exactly as for a user declaration. Reflection exposes every declaration's type parameter names, which is what lets tooling complete them at an application site.

A named argument may address a variadic parameter, opening a run: see [Variadic Generic Parameters](#variadic-generic-parameters).

### Constraints

Often not just any type can be passed into the generic argument. Nearly every language has a constraint system to specify what interface(s) a type must implement.

```js
class A<T: type extends int.<_>> {
}
```
Here ```int.<_>``` is a constraint pattern matching any ```int.<N>```; likewise ```uint.<_>``` matches any ```uint.<N>```. These anonymous patterns are usable only as constraints. Bare intrinsic names follow their declared defaults, so bare ```int``` and ```uint``` are incomplete. The existing ```enum``` constraint matches any enumeration, or ```enum.<TValue>``` bounds it to enumerations over a given underlying type, as the [decorators](decorators.md) reflection API does.

A ```static``` member is not parameterized by its class's type parameters, so it declares its own. A static that works over the class's element type takes that type as a fresh parameter - ```static of<T: type extends Ordered.<T>, S: Bound, E: Bound>(start: T, end: T): Range.<T, S, E>``` and ```static from<T: type>(values: [].<T>): SoA.<T>``` - rather than referring to a bare ```T``` that isn't in scope.

Simple syntax, but often you want to apply multiple interface constraints. TypeScript uses ```&```.

```js
class A<T: type extends B & C> {
}
```
I think that's sufficient and covers common use cases.

### Type Generic Parameters as Values

A generic type parameter is a type object, so in expression position it evaluates to the type it was specialized with, exactly as a type name does. This is what lets generic code key a collection or a registry on its own parameter:

```js
class EventBus {
	#channels = new Map.<type, any>();
	emit<T: type>(event: T) {
		this.#channels.get(T)?.push(event);
	}
	read<T: type>(): [].<T> {
		return this.#channels.get(T) ?? [];
	}
}
```

The main proposal's compile-time type expressions cover the type position counterpart, where an expression yielding a type object is a valid annotation.

### Value Type Generic Parameters

A value can be passed into generics like a function argument. The only caveat is they must be const and will be treated like const variables that are compiled away.

A generic value parameter may be declared with any primitive value type: the integer types, the float types, the decimal and rational types, ```boolean```, ```string```, and enum types. Two applications name the same specialization when their arguments are the same value under SameValue, the comparison ```Object.is``` performs. A value parameter takes a value and not a type: ```G.<uint8>``` for ```class G<N: uint8>``` is an error, though ```uint8``` is trivially assignable to the domain, and ```G.<300>``` is an error because 300 is not a ```uint8```, in a type annotation and at ```new``` alike. Reference values are not permitted as generic arguments, since specialization identity would then depend on object identity.

The one record-shaped domain is a metadata type of [primitive metadata](primitivemetadata.md), such as ```Dimensions``` or ```NumberBounds.<float32>```. Its values are the normalized, immutable metadata records its ```meta``` declaration accepts, compared by that facility's identity rather than by object identity, which is what lets ```decimal128.<{ currency: To }>``` below name one type however it is spelled. No other object type is a value domain: together with ```type```, the primitive value types, enumerations, and literal types and unions of them, these are the domains a generic parameter may declare, and the domains the correction ```T: type extends B``` is offered against.

An array or tuple of value types is also a value domain, so ```P: [].<string>``` takes a list of string constants. Its argument is identified by content, the tuple of its elements' literal types, never by the array's identity. An array of objects is not a value domain.

Two parameters of one list may not share a name, and a higher-kinded parameter's domain is written ```type```, a TypeError otherwise.

```js
class Buffer<Size: uint32, Name: string> {}
const a = new Buffer.<1024, 'input'>();

enum Endian: uint8 { Little, Big };
function read<E: Endian>(bytes: [].<uint8>): uint32 {}
read.<Endian.Big>(bytes);
```

String parameters make user-defined meta types practical, since a metadata object can be built from them:

```js
function convert<From: string, To: string>(
  amount: decimal128.<{ currency: From }>,
  rate: decimal128
): decimal128.<{ currency: To }> {
  return decimal128.<{ currency: To }>(amount * rate);
}
const euros = convert.<'USD', 'EUR'>(dollars, 0.86);
```

Float parameters are allowed for consistency, with two consequences worth knowing rather than prohibiting. SameValue makes ```A.<0>``` and ```A.<-0>``` distinct specializations, and it makes ```A.<NaN>``` a usable one, since ```Object.is(NaN, NaN)``` is true. Both follow from the identity rule above rather than being special cases, and a float argument must still be an exact compile-time constant like any other.

```js
class A<V: int32> {
  f(): int32 {
    return 2**V;
  }
}
const a = new A.<5>();
a.f();
```

In this example 5 is passed into the class creating essentially a unique implementation. For all purposes the first pass of the JIT would see it something like this:

```js
class A5 {
  f(): int32 {
    return 32;
  }
}
const a = new A5();
a.f();
```

#### Passing generic value type arguments

Since the goal is optimization it is impossible to pass a non-const to a generic value type. This is fine as long as the right expression is also completely const:

```js
function f() {
  const v = 5;
  const a = new A.<v>();
  const b = new A.<v>();
}
```

If this value needs to be defined outside of our function we can make it generic:
```js
function f<V: int32>() {
  const a = new A.<V>();
  const b = new A.<V>();
}
f.<5>();
```
This preserves the requirement that the argument needs to be const.

#### Binding a value generic from an argument

A value generic can also be bound implicitly, by a parameter whose type *is* that generic. The argument supplies the value, and because a value generic argument must be a compile-time constant, that argument must be one too:

```js
enum Component: uint8 { Transform, Velocity, Health };

function init<C: Component>(component: C, data: componentType(C)): ComponentInit {
  return { component, data } := ComponentInit;
}

init(Component.Transform, { x: 0, y: 0, rotation: 0 }); // C is bound to Component.Transform
// init(runtimeComponent, data); // TypeError: C's argument is not a constant
```

```C``` is fixed by the first argument, so the second parameter's type ```componentType(C)``` is a concrete type at the call and the object literal is checked against that specific component. This is the same specialization the explicit ```.<>``` form performs, reading the value off an argument instead of an angle-bracket list; a non-constant argument is a ```TypeError``` here for the same reason it is in a type position.

A type parameter is bound from an argument the same way, and its domain decides what is read. A parameter whose domain is ```type``` binds the argument's static type - ```function id<T: type>(x: T): T``` called as ```id((3 := uint16))``` binds ```T``` to ```uint16``` - while any other domain binds the argument's constant value, as ```C``` does above. A domain admitting both would have to guess between the two readings, which is why it is refused.

What ```V: int32``` binds, primitively, is a type: the literal type of the supplied constant over ```int32```. The value reading is the view through it, ```V```'s value being that literal's value, so one binding serves both positions and the checker holds one notion. This is also why an untyped literal argument satisfies a value-typed constraint directly: against ```W: uint32``` the literal ```4``` takes the literal type ```4``` over ```uint32``` rather than over ```number```.

The extent of an array is supplied the same way, by the type of the argument or by the elements of an array that has no type yet:

```js
function dot<N: uint32>(a: [N].<float32>, b: [N].<float32>): float32 {
  let sum: float32 = 0;
  for (let i = 0; i < N; ++i) { sum += a[i] * b[i]; }
  return sum;
}
const v: [3].<float32> = [1, 2, 3];
dot(v, v);                       // N is 3, from the type of v
dot([1, 2, 3], [4, 5, 6]);       // N is 3, from the literals
dot([1, 2, 3], [4, 5]);          // TypeError: [2].<float32> is not a [3].<float32>
const w: [].<float32> = [1, 2];
dot(w, w);                       // TypeError: the length of w is not part of its type
dot([...w], [...w]);             // N is 2, counted when the call runs
```

| Must hold | The type's extent, and the elements of an array without a type | The type's extent only | Also the length of a growable array |
| --- | --- | --- | --- |
| A literal needs no ```.<3>``` | Yes | No | Yes |
| What a call means can be read from its types | Yes, a growable array never supplies ```N``` | Yes | No, ```N``` depends on a ```push``` before the call |
| A literal is still checked against the parameter | Yes | - | Yes |
| ```N``` is a number in the body, whatever was passed | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The extent of the argument's type, and the number of elements of an array that has no type yet** | ```dot([1, 2, 3], [4, 5, 6])``` works as it reads | Rust gives ```[1, 2, 3]``` the type ```[i32; 3]``` and infers the const generic from it. C++ deduces an array bound from a braced list | One specialization for each length, as with ```dot.<3>```. The count of a literal is known while compiling | The array is converted at the parameter anyway, and a borrowed array keeps the extent of its own type | **Chosen.** |
| The type's extent only | The literal has to be counted by hand, and ```dot([1, 2, 3], [4, 5, 6])``` is an error about ```N``` | None close | The same | Sound | Rejected. |
| Also the length of a growable array | No spread in ```dot(w, w)```, and a copy that nobody sees | None. Rust converts a slice with ```try_into``` | A specialization for each length that a program meets | A growable array is not assignable to a fixed one, so the parameter would refuse the array that supplied ```N``` | Rejected. |

#### Inferring from the expected type

When the surrounding context supplies an expected type — the annotation on a binding, a parameter's declared type, a function's declared return type, the target of an assignment, a field's type — and that type is an instantiation of the declaration being applied, its arguments bind the parameters in their positions:

```js
type Acceleration3 = vec3.<{ m: 1, s: -2 }>; // vec3<D: Dimensions> from primitive metadata

const gravity: Acceleration3 = vec3(0, -9.81, 0); // D inferred from Acceleration3
function fall(): Acceleration3 {
  return vec3(0, -9.81, 0); // D inferred from the return type
}

value class Box<T: type extends value> { v: T; constructor(v: T) { this.v = v; } }
const b: Box.<uint8> = new Box(1);  // T bound to uint8 from the annotation; the 1 is read at uint8
const c: Box.<uint8> = new Box("s"); // TypeError at the argument, as new Box.<uint8>("s") would be
```

The order is: explicit arguments first, then the expected type, then the value arguments, then defaults; a parameter left by all four is a ```TypeError``` naming it. A binding the expected type makes is fixed before the arguments are looked at and is treated exactly as an explicit one, so the arguments are checked against it. That order, and not the reverse, is what makes the ordinary spelling work: an untyped literal binds ```number``` when it is looked at first, and ```Box.<number>``` is not a ```Box.<uint8>```; read first, the annotation fixes ```T``` and the literal takes it, which is what writing ```new Box.<uint8>(1)``` does. For class construction the expected type binds only an instantiation of the same declaration (or a union containing one); an argument written ```any``` in it binds nothing in its position, and an interface, a supertype, or a structural type contributes nothing — this proposal's inference is positional.

A call of a function has one more way to go. Its result can fit the expected type without being it, so what the expected type proposes is dropped where an argument contradicts it:

```js
function first<T: type>(xs: [].<T>): T { return xs[0]; }

const names: [].<string> = ['ann', 'bo'];
const n: string | null = first(names);  // T is string. A [].<string> is no [].<string | null>
const k: uint8 | null = first([1, 2]);  // T is uint8, which the literals take
```

Type aliases and interfaces enforce the same application-site domains and bounds as classes and functions, before expansion or interning, even when the body does not use a constrained parameter. Named arguments, defaults, packs and dependent constraints use one ordered binding operation. A closed failure is early; an open application keeps its obligation until specialization. Function calls check that the inference ladder has filled every required parameter, even with no value arguments or a parameter unused by the formals. Unknown contributions remain dynamic; they do not justify inventing an implicit `any` binding.

A recursive generic default is evaluated only when an application needs that default. Declaring `type R<T: type = R.<> > = T` does not apply `R`, and `R.<string>` bypasses the default. Requiring `R.<>` cannot finish binding its argument and exhausts the existing type-evaluation budget; it does not produce `any`. By contrast, `type R<T: type = R.<string>> = T` has the finite default `string`. A checker may stop recursively describing a default, but must retain the requiring application's obligation and check its consumers once the result is known. Publishing a generic class likewise does not apply its defaults: a later construction follows the ordinary inference ladder. See [recursive default evaluation](generic-default-evaluation.md) for the decision and rejected alternatives.

A published returned signature also retains captured dependencies through generic aliases, including their defaults and computed bodies. The alias's own parameters remain distinct from outer captures and same-named caller parameters. Complete a required default under those bindings and recheck its consumers, including unused function bodies. [Captures through generic aliases](generic-default-evaluation.md#captures-through-generic-aliases) gives a paired consumer example and the design decision.

#### Direct and nested evidence in a call

For a declared result `T`, an [independent numeric destination](numeric-generic-overloads.md#when-the-result-fixes-the-numeric-type) can fix an unconstrained `T` even with a direct input. Given `function id<T: type>(x: T): T { return x; }`, the call in `const b: uint8 = id(2)` binds `T` to `uint8`. An unrelated Boolean overload leaves the answer unchanged. Without the destination, `id(2)` still takes the Number default. Explicit arguments take priority and an invariant location must agree with the binding.

For a function with a [declared data result](dependent-overload-inputs.md#matching-a-nested-declared-result), a closed expectation can supply several parameters together. Match object fields by key, tuple elements by index, arrays by extent and element, and Composite types by shape. Substitute the proposed bindings and check that they reproduce the whole construction. If they do, keep them fixed while inferring the other parameters. Each overload does this independently.

A direct occurrence has the form `x: T`. A nested occurrence mentions `T` inside another type, such as `key: Composite.<{ x: T }>`. Keep explicit arguments and independently established result bindings. A direct borrow with a known storage contract requires that exact type. For each remaining parameter, combine all direct by-value contributions. Check nested uses against that binding. Where one doesn't fit and the type that the nested uses have fits every argument, that is the binding: for `add(list: [].<T>, item: T)`, a `[].<string | null>` and a String bind `string | null`. [A value and a container](inference-from-arguments.md#what-if-a-value-and-a-container-supply-one-parameter) gives the reasons. A Composite key stays apart, since it is made or tested at the type of the value beside it. Structural inference can still supply a different parameter or infer `T` when there is no direct evidence. Argument evaluation stays in source order. Run each call below separately, since a rejected call can prevent the entire script from starting.

```js
function read<T: type>(key: Composite.<{ x: T }>, tag: T) {
  return String(T) + "/" + String(key.x);
}

read(Composite({ x: 300 }), uint8(2));                  // "uint.<8>/44"
read(Composite.<{ x: uint16 }>({ x: 300 }), uint8(2));  // incompatible key
```

Here `tag` fixes the width. Completion can offer a field of type `uint8` for a fresh key. A stored key keeps its width. A [singleton requirement](composite-singletons.md#a-direct-tag-and-a-stored-key) can test its exact immutable contents within that domain. For two direct arguments, `a: T` and `b: T`, both still contribute to the join. Each overload uses this same order with its own parameters. See [dependent inputs and overloads](dependent-overload-inputs.md#which-arguments-supply-a-binding).

An instance of a class is matched as the application of the formal's class or interface that its heritage gives, as C++ deduces from the bases of an argument.

```js
class A<N: uint8> {}
class B<K: uint8> extends A.<3> {}
function f<N: uint8>(x: A.<N>): uint8 { return N; }

f(new A.<5>()); // 5
f(new B.<9>()); // 3, not the argument of B
```

A class can reach one interface with two different values. Taking the nearer one would make the answer depend on where `implements` is written, so such an instance supplies neither, as two arguments that disagree do. The call then has to say which it means, as Rust asks for an annotation where several implementations apply.

An evaluated scalar constraint preserves the literal type of each admitted value. The scalar domain and the exact value both matter.

```js
function show<T: type extends uint8>(x: T) {
  return String(T) + "/" + String(Reflect.typeOf(x));
}

show(2);                // "2/uint.<8>"
show(uint8(258));       // "2/uint.<8>"
show(258);              // outside uint8
show(uint16(2));        // already in another integer domain
show.<uint8>(uint8(2)); // "uint.<8>/uint.<8>"
```

The explicit conversion in the second call wraps before inference. A check against a constraint requires a fit. An eligible numeric literal can use its source digits, subject to [numeric argument rules](numeric-generic-overloads.md). With direct inputs `1` and `uint8(2)`, the same constraint gives the union `1 | 2` in the uint8 domain. If the value becomes known only during evaluation, keep the binding pending even when the declaration offers a default. A caller who needs the entire width can write `.<uint8>` or, for a declared result of `T`, provide an independently established `uint8` result context. Where the constraint is a choice of types, a number is of the one that it would be of at a place of that type: for a `T: type extends uint8 | uint16`, a 1 is a `uint8` and a 300 a `uint16`.

At a direct `ref x: T` position, use the declared type of the location where available. For a `uint8` slot containing 2, a borrow preserves the ability to store another uint8. For `replace<T: type>(ref slot: T, value: T)`, the location fixes the only valid type for `value`. The literal `3` can initialize a uint8 slot, but a uint16 value and a second, incompatible location cannot widen that slot. A by-value receiver of a reference argument reads the value under the ordinary decay rule. Inference alone grants no read or write permission and cannot keep an invalidated location live.

#### Unions, members, literals and callbacks

An argument supplies a parameter through every shape that a formal can have:

```js
function need<T: type>(x: T | null | undefined): T {
  if (x == null) throw new Error('missing');
  return x;
}
const ages = new Map.<string, uint8>([['ann', 41]]);
need(ages.get('ann'));          // T is uint8, since both types have the undefined

type Result<T: type, E: type> = { ok: true, value: T } | { ok: false, error: E };
function unwrap<T: type, E: type>(r: Result.<T, E>): T {
  if (r.ok) return r.value;
  throw r.error;
}

interface Named<T: type> { name: T; }
function nameOf<T: type>(x: Named.<T>): T { return x.name; }
class User { name: string = 'ann'; age: uint8 = 41; }
nameOf(new User());             // T is string, though User doesn't declare Named

function toMap<K: type, V: type>(x: Iterable.<[K, V]>): Map.<K, V> { return new Map(x); }
toMap(ages);                    // K is string and V is uint8. A Map iterates its pairs

interface Item<T: type> { value: T; tags: [].<T>; }
function valueOf<T: type>(item: Item.<T>): T { return item.value; }
valueOf({ value: 'ann', tags: [] }); // T is string. The empty array has no element type, and supplies nothing

function map<T: type, U: type>(xs: [].<T>, f: (x: T) => U): [].<U> { return xs.map(f); }
const users: [].<User> = [new User()];
map(users, (u) => u.age);       // u is a User, and U is uint8

function add<T: type>(to: [].<T>, ...items: [].<T>): void { to.push(...items); }
const rates: [].<float32> = [];
add(rates, 1, 2);               // T is float32, and so are the 1 and the 2
```

Each part of a literal supplies what it would alone, so a ```['ann', 41]``` gives a ```[T, U]``` two types. Beside a value for the same parameter a literal takes the type of that value where it can, so ```same(level, 3)``` compares two ```uint8``` for a ```same<T: type>(a: T, b: T)```. A callback whose parameters have no types is read after the other arguments, wherever it stands. Where nothing supplies a parameter it is `any`, and the rest of the argument is checked, so `map(5, (x) => x)` is an error. [Inference from arguments](inference-from-arguments.md) has the reasons and the alternatives.

#### Referring to a value parameter's type

A value generic's type is its declared constraint, so ```V: int32``` can be named ```int32``` directly. Where the type is inferred, or you would rather not repeat it, ```Reflect.typeOf(V)``` is a compile-time type expression that yields it, per the runtime type objects and compile-time type expression sections:

```js
class A<V: int32> {
  f(): Reflect.typeOf(V) { // int32
  }
}
```

No ```decltype```-style keyword is needed: ```Reflect.typeOf``` in type position is the general form, and it works for type parameters and ordinary bindings alike.

An expression that names a value parameter has its domain as the type too, in every member of a class as in a function. The body is checked once for all arguments, so the value does not adapt to what stands beside it, as a literal would:

```js
class Ring<N: uint32> {
  items: [N].<float32>;
  full(count: number): boolean {
    // return count === N;     // TypeError: a number is never a uint32
    return count === number(N);
  }
}
```

Declare ```N: number``` where the parameter is only compared with counts.

A literal at a type whose width is a parameter is refused only if no width could hold it. So ```value + 1``` works for a ```value: uint.<N>```, ```-1``` is an error there, and ```300``` throws a RangeError where ```N``` is 8. [Value parameters](value-parameters.md) compares other rules.

#### Constructing a generic class

A construction of a generic class always constructs a specialization — never the declaration, whose parameters are bound in no frame and whose typed fields would therefore check nothing. ```new Box(x)``` binds ```T``` by the same ladder a generic call uses (explicit arguments, the expected type, the value arguments, the defaults), and then proceeds as ```new Box.<...>(x)``` at those bindings: ```new.target``` is the specialization, the instance's prototype is the specialization's, and ```new Box((1 := uint8))``` and ```new Box.<uint8>(1)``` reach one class object and one type. Target-typed construction, ```const b: Box.<uint8> = new.(1)```, is the same rule with the name omitted; ```Reflect.construct(Box, args)``` binds the same way; and ```Reflect.construct(Box, args, Unrelated)``` is a ```TypeError```, since running the declaration's body against a foreign prototype would produce the open instance by another route.

A type argument that is found meets the constraint of its parameter as one that is written does. A failure is a type error too:

```js
class Label<T: type extends string> { text: T; constructor(text: T) { this.text = text; } }
function label(n: uint8) {
  new Label('a');
  new Label.<uint8>(n); // TypeError: uint8 is not assignable to string
  new Label(n);         // TypeError: the same
}
```

A parameter that nothing reaches — no argument, no expected type, no formal annotated with it, no default — is a ```TypeError``` naming the parameter and the declaration, never ```any```:

```js
class Registry<T: type> { #entries = new Map.<string, T>(); }
new Registry();            // TypeError: T of Registry is not determined and has no default
new Registry.<Foo>();      // Registry.<Foo>
const r: Registry.<Foo> = new Registry(); // Registry.<Foo>, from the annotation
```

A ```Registry.<any>``` the program never named is an unchecked specialization the program cannot see it has, which is the failure this proposal exists to prevent; Rust and C++ ask for the argument here and their users write it. The same rule holds for a call of a generic function. A file without types can't write the argument, so there it is the constraint of the parameter, and ```any``` without one ([Code without types](plain-code.md#what-is-a-type-parameter-that-plain-code-cant-write)).

#### A parameter is opaque within its declaration

Inside the declaration that binds it, ```T``` is a subtype of itself and of its constraint and nothing else relates to it: a body is checked once, over its parameters, not per instantiation. So ```function f<T: type>(x: T) { let v: T = 5; }``` is a type error — a Number is not known to be a ```T```, which may be instantiated at ```string``` — and a field is the same position: ```value class A<T: type extends value> { value: T = 0; }``` and ```value: T = null``` are refused, and the value arrives through the constructor (```value: T; constructor(v: T) { this.value = v; }```) or is written at a type (```value: T | null = null```). This is Rust's rule, where an unconstrained ```T``` cannot be built from a literal at all, and TypeScript's. Checking the initializer at each instantiation instead (C++'s model) would move the error from the declaration to whichever ```new A.<string>()``` first cannot convert it.

The same body rule applies to ordinary, static and object-literal methods: the method's own generic parameters remain in scope for its parameters, return annotation and body, while its computed name is evaluated in the enclosing scope.

Declared variance composes through the declaration that a nested application actually resolves to, including aliases, and through the parameters its arguments bind to. Named arguments are mapped before polarity is checked. A mutable reference's target is invariant, whether written in a `ref` parameter, a `ref T` return or a function type; reading and writing through the same reference require both directions. This also constrains a function or method's own `in`/`out` parameters. It does not change the separately specified covariance of tuples.

An argument of `any` along a parameter that is declared `in` or `out` fits both ways where a value is passed, as `any` does by itself, and at every depth: a `Promise.<any, any>` can go where a `Promise.<uint8, Error>` is wanted, in an array or as the result of a callback too. It is another type nevertheless, and a wider one, so two declarations that differ by it are two overloads:

```js
interface Box<out T: type> { get(): T; }

function open(b: Box.<any>) { return 'anything'; }
function open(b: Box.<uint8>) { return 'a byte'; }
```

| Must hold | `any` fits both ways where a value is passed, and is the widest type in subtyping | `any` fits both ways in subtyping too | Sameness makes an exception for `any` | `any` fits only upwards inside an argument |
| --- | --- | --- | --- | --- |
| The two declarations above are two | Yes | No | Yes | Yes |
| "The same type" is an equivalence relation | Yes | No | Yes | Yes |
| The result of a promise method fits a written `Promise` | Yes | Yes | Yes | No |
| Each relation has one definition without exceptions | Yes | Yes | No | Yes |

The members of an object type follow the same rule: `{ x: any }` and `{ x: uint8 }` are two types, and a value of either can be passed where the other is wanted.

#### Bare generic names and the family

The intrinsic families follow the same defaults rule. See [family constraints](familyconstraints.md) for required arguments, anonymous bounds, matching, and reflection.

A generic declaration's bare name in a type position — an annotation, a parameter or return type, a heritage clause, ```is```, a ```when``` pattern — names the application at its defaults, ```Box.<>```, and is a type error naming the parameter where one has no default. ```A```, ```A.<>``` and ```A.<uint8>``` are one type for a ```class A<T: type = uint8>```; ```let b: Box``` for a ```class Box<T: type>``` is refused; ```value class S extends Box {}``` is refused, and ```class S<U: type> extends Box.<U>``` or ```extends Box.<uint8>``` is how it is written. There is no bare instantiation for a bare name to denote, since every construction yields a specialization, and a name that meant the family would make a default meaningless in a type position.

On a declaration with no type parameters the brackets hold [metadata](primitivemetadata.md) instead of arguments, so ```P.<{ brand: 'B' }>``` brands a class ```P```, ```P.<uint8>``` is an error because a type is not a metadata value, and ```P.<>``` is an error rather than ```P```, since it supplies neither.

The family has a spelling of its own. An argument written ```any``` admits any instantiation in its position, as it already does for the collections, so ```Box.<any>``` is a Box of some element type and ```Pair.<any, string>``` a Pair whose first type is unknown and whose second is a string. A read through the wider view is ```any```; a store through it is checked against the instance's own field type at run time, which is what runtime types are for.

A bare generic name denotes its declaration when the receiving parameter explicitly expects a higher-kinded declaration. An ordinary first-order type argument applies defaults just like an annotation. In expression position the name is the constructor, which stands for the declaration wherever a declaration is a value: ```Reflect.makeType({ kind: "generic", base: Box, arguments: [uint32] })```.

```instanceof``` sees the family through the constructor. A specialization is a distinct class object whose prototype chain does not pass through ```Box.prototype```, so ```x instanceof Box``` is extended: it is ```true``` when ```x``` is an instance of any specialization of ```Box```, or of a class extending one, while ```x instanceof Box.<uint8>``` is the ordinary prototype check against that specialization.

```js
new Box(1) instanceof Box;          // true
new Box.<uint8>(1) instanceof Box;  // true
new Box.<uint8>(1) instanceof Box.<uint16>; // false
```

### Specialization

A declaration whose list holds arguments rather than parameters specializes a family declared elsewhere. The primary declaration introduces the parameters callers bind; a specialization supplies a complete definition for the applications it matches:

```js
class Box<T: type, N: uint32 = 4> {}   // Primary: the family and its public parameters
class Box<uint32, 8> {}                 // Exact: Box.<uint32, 8> uses this body
class Box<const T, 16> {}               // Pattern: any element type with extent 16
partial class Box<_, 32> {}             // Wildcard: members added to every extent-32 Box
```

A specialization's list is positional, one entry per primary parameter, and each entry is a fixed argument, ```_```, or a ```const``` capture. A capture binds the argument in its position for the specialization's signature, heritage, and body - a type capture reads as its Type Object and a value capture as its constant - and ```const``` is the keyword a [pattern](patternmatching.md#binding-patterns) binds with, for the same reason: a bare name is a reference, and a binding says so. A capture takes its position's domain, so ```const T``` suffices where the primary declares ```T: type```. A written domain restates that domain and must match it, ```const N: uint32``` where the primary declares ```N: uint32```, as a Rust implementation header restates ```const N: usize```; the one exception is a metadata position, where the written meta type selects which metadata the capture binds, ```float32.<const D: Dimensions>```. Narrowing is spelled differently, ```const T extends Serializable``` for a type and a ```where``` clause for a value, so a written domain can never silently shrink what a specialization covers. A value has no ```extends``` bound, so ```const N extends uint8``` in a value position is an error pointing at ```where```, as ```N: uint32 extends uint8``` is on a value parameter. Omitting a defaulted argument means its default, not a wildcard, so with the primary above ```class Box<uint32> {}``` specializes ```Box.<uint32, 4>```. A capture has no default and no variance, which are promises only a primary makes. And the list is positional even though an application may name arguments: ```class Box<uint32, N: 8> {}``` does not select ```N```, because ```name: domain``` in a declaration's list always declares a parameter, and a class has one primary. It is written ```class Box<uint32, 8> {}```.

For a fixed numeric literal in a value position, compare the value the primary admits on each side. Given ```class Packet<N: uint8> {}```, the case ```class Packet<7> {}``` matches ```Packet.<7>```. Both occurrences of ```7``` have the ```uint8``` domain. For a ```float32``` parameter, the arguments ```16777216``` and ```16777217``` round to the same value and select the same case. A literal in a type position still denotes a literal type. This distinction also determines [which inherited member a caller sees](selected-class-members.md#when-an-imported-key-names-an-inherited-field).

A nested application within a specialization is a pattern over that constructor's parameters, and may use their names. Each line below is a separate example:

```js
class Store<Map.<string, const Element>> {}        // string-keyed maps, element captured
class Store<Map.<K: string, V: const Element>> {}  // the same pattern, by Map's own names
class Pair<const T, T> {}                          // equal component types
class Matrix<float32, const N: uint32, N> {}       // square float32 matrices
class Transfer<InputBuffer.<const T>, OutputBuffer.<T>> {}
class Width<uint.<const N>> {}                     // any uint.<N>, width captured
class ArrayCase<[const N].<const Element>> {}      // N takes the index type, number
```

A capture is declared once per header and used any number of times, and each further use is an equality the arguments must satisfy, under SameType for types and SameValue for values: ```Pair<const T, T>``` matches ```Pair.<uint8, uint8>``` and not ```Pair.<uint8, uint16>```. Declaring one name twice is an early error even when the two annotations agree, since a reader could not tell whether equality or two unrelated bindings was meant; TypeScript's repeated ```infer U``` combines its candidates silently, and this design declines to guess. A capture's scope is the whole header, the specialization's signature or heritage, and its body, so a use may precede the declaration, which is what keeps reordered names meaning one thing: ```Map.<V: T, K: const T>``` is ```Map.<K: const T, V: T>```. Only structural positions expose a component to capture - constructor arguments, tuple and array elements, fixed extents, width families - so a capture inside a type-building call is an error; a builder is evaluated forward from captures bound elsewhere instead. A pack is captured with ```...const Ts``` in a variadic position, reads as its tuple as any pack does, and a repeated ```...Ts``` requires the same length and elementwise identity: ```class Append<Tuple.<...const Ts>, Tuple.<...Ts>> {}```.

Selection binds the primary first and matches afterwards. Explicit arguments, the expected type, the value arguments, and the defaults bind the primary's parameters in their usual order, and the specializations are matched against that ordered binding, so ```Box.<uint32, N: 8>``` and ```Box.<uint32, 8>``` reach the same specialization and a capture's name never becomes an argument a caller can supply. The most specific matching specialization is selected by a finite comparison of fixed arguments, constructors, captures, repeated-capture equalities, and bounds whose inclusion is decidable. Where two match and neither is more specific - ```Pair<uint32, _>``` and ```Pair<const T, T>``` both match ```Pair.<uint32, uint32>``` - the application is a TypeError naming both, and a specialization for their intersection, ```Pair<uint32, uint32>```, resolves it. Declaration order never decides. Where none matches, the primary is used.

Two specializations with the same list are an error at the later one. No application could choose between them, and the specialization for their intersection that settles an ambiguity between two different lists would only be a third copy. The comparison renames captures consistently and reads an omitted entry as its default, so ```class Pair<const T, T> {}``` repeats ```class Pair<const U, U> {}```, and ```class Box<uint32, 4> {}``` repeats ```class Box<uint32> {}```. Partials are exempt, since every matching partial contributes.

Because the primary binds first, a fixed argument it could not bind leaves a specialization no application reaches: a type where the parameter takes a value (```class B<uint8> {}``` for ```B<N: uint32>```), a value outside the domain (```B<300>``` for ```N: uint8```), or a type outside a closed bound (```B<uint8>``` for ```T: type extends string```). Each is an error at the specialization's declaration, partials included, where it would otherwise be silently dead code. A callable overload in the same position is not an error, because it becomes a standalone case still reachable by explicit application; a class family has no standalone case.

The primary's ```where``` clauses bind with its parameters, so they decide reachability the same way. A class specialization whose fixed arguments a clause of the primary rejects reaches no application, and neither does one whose own clauses can never hold for an argument the primary admits:

```js
class B<N: uint8> where N > 100 {}
class B<120> {}                  // reachable: new B.<120>() selects it
class B<5> {}                    // TypeError: `where N > 100` rejects 5, so no application can select it
class B<const M> where M > 200 {} // reachable for 201 to 255
class B<const M> where M < 50 {}  // TypeError: can never hold under the primary's `where N > 100`
```

A clause is decided at the specialization where every parameter it reads stands in a fixed position, or where it can hold for no value of a captured one. So beside ```class P<N: uint8, M: uint8> where N < M```, ```class P<5, 5>``` is refused, ```class P<255, const K>``` is refused because no ```uint8``` is above 255, and ```class P<5, const K>``` is left to each application. The clause is evaluated as an application of the same arguments would evaluate it, with the same deferral where an input cannot be read yet. A specialization's own clauses read each capture as the primary parameter in its position, which is why ```M < 50``` is judged against ```N > 100```.

Inside a generic class's body, its bare name in a type position means the class over its own parameters, as `this` does, so a fluent method writes `begin(): PacketWriter { return this; }` whatever the writer's `Size`; outside the body, the bare name means the defaults. A static member's parameters are those of the specialization it is reached through. In a value position the bare name keeps its JavaScript meaning, the class's inner binding, which names the specialization whose body is running: `new Box(v)` inside `Box<T: type>` builds a `Box.<T>` for the running `T` and is checked as one, so a `v` that is not a `T` is an error rather than a request for another specialization, and `new Box.<X>(v)` asks for one explicitly.

A specialization replaces the primary's body for the applications it matches, and keeps the primary's public contract: required members, constructors, variance, and reference permissions, so code written against ```Box.<T>``` stays correct whichever body runs. It may change its private representation, and layout is computed after selection, so generic code learns no size or offset from the primary's body that a specialization could invalidate. A specialization belongs to the declaration group that declares its primary: a program cannot replace an imported or intrinsic family's representation, though it may extend one additively. An alias family specializes the same way, ```type Storage<T: type> = T;``` with ```type Storage<boolean> = uint8;```, and generic code does not assume that an open ```Storage.<T>``` is ```T```, since a binding may select the other case. This is the rule Rust applies to a ```default``` associated type.

Contract preservation compares effective public instance members after inheritance, field precedence and specialization, including established Symbol keys. Methods preserve callable and reference permissions; fields and accessor pairs preserve reads and writes independently. A readonly field cannot replace a writable obligation, and a narrower setter cannot drop values the primary accepts. Private representation and additional members remain implementation choices.

Constructor compatibility retains complete parameter records. Optional positions, defaults, rest extents, accepted argument counts and reference modes all matter. The primary's default permits omission but is not executed before the selected constructor: the replacement must handle omission itself. References keep their mode and invariant target type. Closed mismatches are declaration errors; capture-dependent comparisons remain obligations until an application supplies the bindings. No member or constructor is executed to compare these contracts.

A replacement inherits the [primary’s established obligations](primary-heritage.md) even though the primary’s `extends` expression never runs for that case. For `class B<T: type> extends A.<T> {}`, a method declared on `A<U: type>` in terms of `U` becomes a requirement in terms of `T`. Check the substituted method when the pattern or the application determines `T`. A superclass expression whose result can vary supplies no additional promise by itself. A public key can still be required when [an instance field could hide a prototype member](primary-heritage.md#when-a-field-can-hide-a-prototype-member).

A selected class case evaluates its heritage at specialization. Check closed requirements immediately. If the case's base is still unknown, compare the dependent requirements against the evaluated base before caching the specialization. A mismatch throws `TypeError` and a later application may retry. An implicit derived constructor forwards names and references to the actual parent. A typed zero-argument implicit constructor preserves omission but cannot accept a supplied optional argument. See [replacement contracts and forwarding](fresh-identity.md#when-does-a-replacement-satisfy-its-primary).

A ```partial class``` or ```partial interface``` target is a pattern too, and its members exist only on the matching instantiations. What a partial specialization does is *narrow* the family, always against the primary declaration's own bound rather than in place of it: a fixed argument is the narrowest narrowing, a constructor pattern such as ```uint.<const N>``` an intermediate one, and a bound on a capture the general case, admitting every instantiation whose argument satisfies both the primary's bound and the capture's. The [SIMD](simd.md) extension uses a fixed argument to put the mask operations on ```partial class vector<boolean1, const N: uint32>``` alone, leaving the general ```vector.<T, N>``` without them; the [ranges](ranges.md) extension uses a bound to put ```scale``` on ```partial interface RangeBounds<const T extends Scalable.<T>>```, leaving it off the ranges whose element type has an ordering but no arithmetic. A partial adds members only - it changes no layout, per the class extension rules - and a member that would collide with the primary declaration's is a TypeError as usual.

A member added this way is present on an instantiation only where the declaring module is loaded, which is true of every partial and is why a narrowing the language itself relies on belongs to the standard library rather than to a program.

Every matching partial contributes its members. There is no most-specific winner: two overlapping partials may add different methods to the same instantiation. A collision with a primary member or another matching contribution is a type error, including an identical redeclaration. Overloads written together within one contribution retain the ordinary overload rules. Static and instance members occupy separate namespaces.

A partial may extend an imported family. It does not share the replacement case's same-statement-list restriction, and loading it extends both existing and future instantiations without changing constructor or type-object identity. No fields, constructors, or instance layout are added. The primary parameters remain in scope with the application's arguments; captures introduce the names bound by the pattern. Added methods obey the same type and reference-liveness checks as primary methods. An interface partial extends the required contract; it does not add properties to objects that already exist.

A partial also preserves the primary's variance promises. Added signatures are checked against the actual primary parameters and captures, composing polarity through variant nested applications and respecting method-local shadowing. A fixed closed argument is not an occurrence of an open variant parameter. Loading a contribution never silently makes a covariant or contravariant family invariant.

### Specialized Overloads

Functions, methods, and operators already overload, so their generic lists follow the model C++ uses for function templates rather than for class templates: every generic list declares an overload of its own. Within it, a fixed argument or capture is an unnamed position and a ```name: domain``` entry is a named public parameter, and the two mix freely:

```js
class PacketWriter {
  write<boolean>(value: boolean): PacketWriter {}
  write<uint.<const N>>(value: uint.<N>): PacketWriter {}
  write<float32, maximum: float32, bits: uint32>(value: float32): PacketWriter {}
  write<float32, minimum: float32, maximum: float32, bits: uint32>(value: float32): PacketWriter {}
}

const w = new PacketWriter();
w.write.<boolean>(true);
w.write.<uint.<12>>(id);                       // N is 12
w.write.<float32, -1024, 1024, 18>(x);         // the four-parameter float32 overload
w.write.<float32, maximum: 1024, bits: 18>(x); // the three-parameter one, by name
// w.write.<float16>(h);                       // TypeError: no declared signature accepts it
```

Overload resolution ranks these as it ranks value signatures, a fixed position beating a parameter and a fixed parameter beating a pack. An application that no overload accepts is the ordinary "no declared signature" error, statically wherever the arguments are static. The float32 overloads with three and four positions have different public names, which is why they are separate overloads rather than cases of one generic signature. A capture at the top level of such an overload would observe nothing - it is a parameter in disguise - so it is an error that asks for ```name: domain```.

A same-named signature whose list holds only parameters is an *owner*. An overload whose list holds only fixed arguments and captures attaches to the owner whose list accepts it: each entry lands in one of the owner's parameters by position, and a fixed argument there is of that parameter's kind and admitted by its domain and bound, while a capture or ```_``` takes the parameter's domain, and the owner's ```where``` clauses do not reject the list. An overload the owner's contract does not admit, ```read<string>``` beside ```read<T: type extends uint.<_>>``` or ```f<5>``` beside ```f<N: uint8> where N > 100```, does not attach; it is a standalone case, reached by explicit application and never through the owner, since the owner's generic function value promises only what its bound admits. An attached overload borrows the owner's parameter names, so named and positional calls reach it alike, and where its parameter list is the owner's at those arguments, the same types, optionality, rest, and reference permissions, whatever the parameters are named, it is a *replacement*: it replaces the owner's body for them, keeps the owner's contract, and is reached through the generic function value too. Its return type may narrow the owner's there, and must be a subtype of it; one that is not is an error. An attached overload with another parameter list is *additive*: it borrows the owner's names, and is never reached through the owner's generic function value.

```js
function category<T: type>(): string { return "general"; }
function category<uint32>(): string { return "uint32"; }
function category<Map.<string, const Element>>(): string { return "string-keyed map"; }

category.<Map.<string, uint8>>(); // "string-keyed map"
category.<Map.<uint32, uint8>>(); // "general"
category.<T: uint32>();           // "uint32": the overload borrows the owner's name T
```

An owner may be declared without a body, as an abstract method is, and then an application that no attached overload matches is an error rather than a fallback. A bodyless owner needs an attached overload in its own declaration group, since nothing else could implement it; in an abstract class, a bodyless generic method with no attached overload is an abstract member, as any bodyless method there is. A generic body can forward an open argument to it, checked once against the owner's signature and selected per specialization: A bodyless owner may carry ```where``` clauses, which are part of the contract its attached overloads keep: every application that selects one of them is held to the clauses, whichever it selects. An overload whose list the clauses reject is not one of them; it is a standalone case, as [an overload its owner's clauses reject](#an-overload-its-owners-clauses-reject) describes.

```js
class PacketReader {
  read<T: type>(): T;
  read<boolean>(): boolean {}
  read<uint.<const N>>(): uint.<N> {}
}
class Accumulating<T: type> extends PacketReader {
  next(): T { return super.read.<T>(); } // checked against read<T: type>(): T
}
```

Without an owner, an open argument reaches a set of overloads only where its bound proves one of them applicable to every binding it admits. ```this.write.<LengthType>(...)```, for ```LengthType: type extends uint.<_>```, is checked against ```write<uint.<const N>>```, and any more specific overload that a particular binding selects must have that overload's signature at the binding. Anything else is a type error asking for an owner.

The [decorators](decorators.md) reflection API is a set of such overloads, one per reflection kind, each fixing the kind and naming the reflected class:

```js
getReflection<Reflect.Class, T: type>(): Reflect.ClassReflection;
getReflection<Reflect.ClassField, T: type>(name: string | symbol): Reflect.ClassFieldReflection;
```

The [binary packet](examples/binarypacket.md) writer and reader are the fuller worked example, with a dozen ```write``` and ```read``` overloads resolved this way.


#### Cases split by their clauses

Two overloads of one list are one case declared twice only where some application satisfies the clauses of both. Where their clauses are provably disjoint they are two cases, and an application selects the one whose clauses hold of it:

```js
function q<N: uint8>(): string { return 'other'; }
function q<const M>(): string where M > 6 { return 'high'; }
function q<const M>(): string where M < 3 { return 'low'; }
q.<9>(); // 'high'
q.<1>(); // 'low'
q.<5>(); // 'other'
function q<const M>(): string where M > 3 { return 'mid'; } // TypeError: overlaps the first, so one application would have two cases
```

A class specialization's clauses filter its selection in the same way, so the same split works for a class:

```js
class B<N: uint8> {}
class B<const M> where M > 100 {} // selected by B.<120>
class B<const M> where M < 50 {}  // selected by B.<5>; B.<70> is the primary
```

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Duplicates whatever their clauses | Cases split by range are refused as specializing "for the same applications", though no application satisfies both | None | None | The message is false for disjoint clauses | Rejected: refuses too much |
| Distinct where the clauses are provably disjoint | Split by range and they coexist; overlap and the error names both | Rust's coherence refuses overlapping ```impl```s at their declaration and accepts those it can prove disjoint | Decided once, at the declarations; an application still has one candidate | The judgment is the fixed rule list, so every engine accepts the same pairs | **Recommended and implemented** |
| Always distinct; an application both admit is ambiguous | Nothing is refused until a call hits the overlap | C++ constrained overloads | Both candidates are evaluated at every application | The error moves from the declaration that caused it to a call that did not | Rejected |
| Always distinct; the first declared wins | Reads like a ```match``` | Rust's match arms with guards are ordered; cases here are declarations and may sit apart | One candidate, by order | Selection is by specificity everywhere else, never by order | Rejected |

#### An overload its owner's clauses reject

An owner's ```where``` clauses are part of what its list accepts. A callable overload whose list the clauses reject does not attach, exactly as one whose argument the domain or bound rejects does not: it is a standalone case with its own contract, selected by an explicit application of its own arguments.

```js
function f<N: uint8>(): string where N > 100 { return 'owner'; }
function f<120>(): string { return 'onetwenty'; } // attached: the clause admits 120
function f<5>(): string { return 'five'; }        // standalone: the clause rejects 5
function f<300>(): string { return 'big'; }       // standalone: the domain rejects 300

f.<120>(); // 'onetwenty'
f.<200>(); // 'owner'
f.<5>();   // 'five'
f.<300>(); // 'big'

const g = f;
g.<5>();   // TypeError: the owner's value promises its clause
function call<M: uint8>(): string { return f.<M>(); }
call.<5>(); // TypeError: the owner binds M, so this is an application of the owner
```

The clauses reject a list in two cases. Where every parameter a clause reads is fixed by the list, the clause is evaluated for those arguments: ```p<5, 5>``` beside ```p<N: uint8, M: uint8> where N < M```, or ```t<string>``` beside ```t<T: type> where Reflect.isAssignable(T, uint8)```. Where a clause reads a captured position, the owner's clauses are judged under the overload's own, each capture at its domain, and they reject the list where no application satisfies both: ```p<255, const K>``` beside that ```p```, or ```f<const M> where M < 50``` beside ```f``` above. A standalone case's top-level capture states its own domain, so those two are written ```p<255, const K: uint8>``` and ```f<const M: uint8> where M < 50```; the unannotated forms are errors that say so. An overload some application reaches stays attached and held to the clause: ```f<const M> where M < 150``` runs for 101 to 149, and ```f.<5>()``` is refused. A clause that cannot be decided at the declaration, such as one reading a constant the script has yet to initialize, rejects nothing, and the overload stays attached.

A class has no standalone case, so the same list on a class specialization is an error where it is written. A bodyless owner whose every overload its clauses reject is left with no attached case, and is refused as any bodyless owner without one is.

A valid design leaves no declaration that silently never runs, keeps the owner's clause a promise for everything reached through the owner, lets a special case outside the clause be written under the same name, and gives a clause, a domain and a bound one answer.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| The overload attaches and can never be selected | It sits beside the live overloads and never runs; the first sign is an error at some application, pointing at the owner's clause | No surveyed language chooses silence: Rust warns on an unreachable match arm and on dead code, and GHC on inaccessible code | A dead entry in the group's dispatch table | Contradicts the reason a bodyless owner without an attached case is refused, that every application of it would fail | Rejected: silent dead code |
| Refuse the overload at its declaration | One message at the overload; but a special case outside the clause cannot be written under the owner's name, though one outside the domain or bound can | Rust rejects an ```impl``` header naming a type that fails that type's own where-clause, and C++20 an explicit specialization that fails the primary's constraints; both are analogies to a class family, which has no standalone case | None at run time | Sound, and the rule a class specialization takes; for a callable it gives a clause one answer and a domain or bound another | Rejected: one kind of mismatch, two answers |
| The overload is a standalone case: the clause joins the attach test | One rule: what the owner's contract does not admit is its own case, reached by explicit application. A mistyped constant is not caught, which is already so for a domain and a bound | In Rust an ```impl``` for a type outside a blanket ```impl```'s bound is an independent ```impl```, not a specialization of it, and a C++ overload with different constraints is an independent function. The analogy is close: outside the general case means separate | The attach test evaluates a constant clause once per overload; selection stays cached by callee and bindings | Uniform with the domain and the bound. The owner's value and a binding the owner takes still reach only the owner, so its promise holds. The verdict is the checker's, shared with the run time, so both build the same group | **Recommended and implemented** |
| The overload attaches and is exempt from the owner's clause | The special case wins over the clause | C++ partial ordering never lets a specialization escape the primary's constraints | None | A replacement keeps the owner's contract and is reached through the owner's value, whose type promises the clause | Rejected: breaks the promise |
| The owner's clause filters only the owner's body | Each clause is a filter of its own declaration | Rust's blanket-```impl``` bound and C++ overload constraints work this way | None | Callers holding the owner's value lose the promise, and an attached overload no longer keeps the owner's contract | Rejected: a redesign of owner clauses |
| No standalone cases: every such list is an error | One rule for every failure | C++ class templates and Rust well-formedness work this way; neither has overloads that specialize | Simplest dispatch | Removes ```read<string>``` beside ```read<T: type extends uint.<_>>```, which runs today | Rejected: removes a feature |

#### Indexed places

A fact is kept about a place: a parameter, ```this```, a path of member names from one of them, or a constant index into a position the type fixes. A tuple's declared position, a fixed array's element and a vector's lane are such positions, so clauses over them are judged as clauses over a member are:

```js
function f(t: [uint8, uint8]) where t[0] > 5 where t[0] < 3 {}       // TypeError: can never succeed
function f(t: [uint8, uint8]) where t[0] < t[1] where t[1] < t[0] {} // TypeError: the two positions are related
type P = [uint8, uint8] where this[0] > 5 where this[0] < 3;         // TypeError
function f(a: [4].<uint8>) where a[1] > 5 where a[1] < 3 {}          // TypeError: a fixed array's element
function f(a: [].<uint8>) where a[1] > 5 where a[1] < 3 {}           // not judged: the extent can change
function f(t: [uint8, ...[].<uint8>]) where t[1] > 5 where t[1] < 3 {} // not judged: a position in the rest
function f(v: vector.<uint8, 4>) where v[0] > 5 where v.x < 3 {}     // TypeError: a lane is one place by name or by index
```

A vector's lane is a place too. Read by a numeric key it has the lane type, and ```v[0]``` and ```v.x``` name the same place, so a fact through either spelling is seen by the other.

A valid design keeps a fact only about something that is the same value at each read, and gives positions that look alike one rule.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Members and a fixed array's elements only | ```t[0]``` and ```a[0]``` look alike and behave differently, and a refinement over a tuple cannot be checked for contradictions at all | No surveyed language tracks an array's elements and not a tuple's fields | None | A tuple position has a declared type and an extent that cannot change, the two properties the rule relies on | Rejected: the defect this section closes |
| A constant index into a position the type fixes | One rule a reader can state | Rust's borrow checker and pattern checker treat a tuple field ```t.0``` as its own place and see through fixed-size array patterns; for borrows Rust does not tell ```a[0]``` from ```a[1]```. The analogy is exact for tuples, and for arrays this goes further than Rust | A tuple position is a fixed slot, and the facts last only for the clause sequence | The footing of the fixed array's element: a store through the path or an alias revokes the fact | **Recommended and implemented** |
| Also a constant index into a dynamic array | Would refuse the dynamic-array line above too | TypeScript narrows ```a[0]``` for a constant index on any array and accepts the unsoundness | None | The extent can change and the element may be absent | Rejected: not a stable place |
| Also an index that is itself a place, ```a[i]``` | Natural in a loop-shaped clause | None; Rust conflates every index | Needs relations between an index and the extent | Two spellings may or may not name one element | Rejected: a different problem |

#### Places that may be null or undefined

A place whose type is one ordered type with ```null```, ```undefined``` or both can hold a value that has no order. A comparison of it is refused until a clause or a test before it has excluded that value, [as everywhere in typed code](missing-values.md):

```js
function f(x: uint8 | null) where x > 5 {}                                 // TypeError: x may be null
function f(x: uint8 | null) where x === null || x > 5 {}                   // null, or above 5
function f(x: uint8 | null) where x !== null where x > 5 {}                // above 5
function f(x: uint8 | null) where x !== null where x > 5 where x < 3 {}    // TypeError: can never succeed
function f(x?: uint8) where x === undefined || x > 5 {}                    // f() and f(6)
```

An equality and a pattern read ```null``` and ```undefined``` as themselves, so they need no such test. Whether the place may still be ```null``` and whether it may still be ```undefined``` are kept beside its values, and each test is judged as it would evaluate for them:

```js
function f(x: uint8 | null) where x !== 0 where x !== null {}              // fine: 1 to 255
function f(x: 0 | null) where x !== 0 where x !== null {}                  // TypeError: nothing is left
function f(x?: uint8) where x !== undefined where x === undefined {}       // TypeError: can never succeed
```

What a refinement in such a union says, it says of its own values: for ```type High = uint8 where this > 5```, ```where x === null || x < 3``` can hold of an ```x: High | null```, which may be ```null```, and ```where x !== null where x < 3``` cannot.

A valid design finds the same sequences impossible as evaluating them would, tells ```null``` from 0 where a test does, and needs no order that the language does not have.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Not ordered until ```null``` is excluded | ```where x > 5 where x < 3``` passes for ```uint8 \| null``` | None | None | Sound but inconsistent: ```where x >= 0``` was already refused as never failing, which reads ```null``` as 0 | Rejected: a mistake that any reader sees goes unseen |
| Read ```null``` as the value 0 | A sequence of comparisons is judged as it evaluates | C# lifts comparisons over a nullable and answers false for null, a different conversion | None | Wrong wherever a test tells the two apart: an equality, a pattern, a comparison that throws. ```undefined``` has no such value at all | Rejected: it was the first step |
| Put ```null``` below every value | One order with one more member | Rust's ```Option``` orders ```None``` before every ```Some```, and SQL sorts nulls first or last | None | JavaScript answers ```null >= 0``` with true and ```null < 0``` with false, so this order is not the comparison's | Rejected |
| Keep ```null``` and ```undefined``` beside the values, each judged by every equality and pattern as it would evaluate | A clause sequence is judged as it evaluates, whatever its tests | Rust's exhaustiveness checker keeps ```None``` beside the ranges of the payload, as a constructor of its own. The analogy is close for patterns; Rust's comparisons use the order of the row above | Two flags beside each place's values, while a declaration is checked | Exact for each test of the sequence | **Recommended and implemented** |
| Refuse an ordered comparison of a nullable place | The reader writes ```x !== null``` first | Rust, Kotlin, Swift and TypeScript under strict null checks | None | The rule for every operator in typed code, so that a clause and a test in a body agree | **Recommended and implemented**, with the row above for the other tests |

### Variadic Generic Parameters

A generic parameter written with ```...``` collects any number of arguments, exactly as a rest parameter collects any number of values. Its annotation is the *collection* type, the same habit a rest parameter teaches — ```...args: [].<uint32>``` on one line, ```...I: [].<uint32>``` on the next, one idea with one spelling:

```js
// On the vector type:
swizzle<...I: [].<uint32>>(): vector.<T, I.length> where I.every(i => i < N);   // One source
shuffle<...I: [].<uint32>>(other: vector.<T, N>): vector.<T, I.length>;         // Two sources

a.swizzle.<0, 0, 0, 0>(); // I is [0, 0, 0, 0], I.length is 4
a.swizzle.<0, 1>();       // I is [0, 1], result narrows to vector.<T, 2>
b.shuffle.<0, 1, 4, 5>(c);
```

What a pack binds is a tuple: ```swizzle.<0, 1>``` binds ```I``` to the tuple type ```[0, 1]```, the same record the written type denotes. The ```...``` is only the collection marker — a pack *is* a tuple-typed parameter, so ```<...Ts>``` applied ```.<uint8, string>``` and ```<Ts extends [].<any>>``` applied ```.<[uint8, string]>``` bind the same thing, differing only in how the application spells it, and everything a tuple already does — spread, indexing in type position, reflection — applies to the binding with no new rule. The annotation admits everything a collection type can say: ```[].<uint32>``` for any count, ```[4].<uint8>``` for exactly four, ```[Entity, ...[].<Component>]``` for a shaped prefix, a bare ```...Ts``` or ```...Ts extends [].<Bound>``` for a pack of types.

In the body, a *value* pack reads as a frozen fixed-extent array, one per specialization: ```I.length``` and ```I[k]``` are compile-time constants an engine folds, ```I.every(i => i < N)``` is the fragment's array method over constants, the original whatever the program later installs under its name, the ```where``` clause above is checked once per specialization within that fragment, ```where I.some(i => i > 300)``` over a ```[].<uint8>``` pack is refused at the declaration since no element can pass it, and the same array answers every read — ```I === I``` across calls of one specialization. A *type* pack reads as the type object of its tuple, as any type parameter reads as its type. This is the scalar rule of the sections above applied pointwise: a value parameter reads as its value, so a tuple of values reads as their array.

A clause is also judged where it is written, before any specialization. A clause no binding of its parameters can satisfy (```where N > 300``` on a ```uint8``` parameter), one every binding satisfies (```where N >= 0```), and one the clauses before it contradict are errors at the declaration, on a class, an alias or a method as on a function. The clauses before a clause carry what they say about order to it over every ordered type and [however each test is written](#one-test-many-spellings), so ```where x > 5 where x < 3``` is refused for a ```float64``` as it is for an ```int32```, and ```where x > 5 where x is 3``` for both. An enum carries its enumerators one by one, so ```where l > S.a where l < S.b``` is refused where no enumerator lies between. NaN satisfies no comparison, so a clause over a floating value can never fail only once an earlier clause has excluded NaN, as ```where x > 5 where x > 3``` does. What the clauses carry is a set of intervals, not one: ```where x > 5 || x < -5 where x === 0``` is refused because the disjunction keeps both pieces, ```where x >= 5 where x <= 5 where x !== 5``` because the exclusion leaves nothing, in whichever order the clauses come, and ```where x > 5 && x < 10 where x === 20``` because an equality reads the set. A clause written in the ```if``` form carries what the conditional expression over the same test and branches would: the join of its branches under their test, over every place they read, with an absent ```else``` holding where the test fails and a branch written ```false``` contributing nothing. So ```where if (x > 5) { x > 10 } else { x < 2 } where x === 7``` is refused as ```where x > 5 ? x > 10 : x < 2 where x === 7``` is, and ```where if (x > 5) { false } where x > 5``` because the first clause leaves only the values that fail its test. A clause may settle a test that an earlier one left open, so the clauses before it are read again under what it says, as [clauses read again](#clauses-read-again) describes, and a contradiction is found in whichever order the clauses come. Where a place is of a refinement, that refinement's clauses are read before the first clause, as [dependent record types](dependentrecordtypes.md#clauses-over-a-refined-value) describes, so ```where x > 50 where x < 150``` is refused for a ```uint8 where this < 10 || this > 200```. The narrowing belongs to the clause sequence: an ordinary branch over a broad domain is not narrowed by order. Two places of the sequence are related as well as bounded, as [relations between two places](#relations-between-two-places) describes. An application inside a generic declaration whose arguments name that declaration's value parameters keeps the callee's clauses as obligations on them: one the enclosing domains and clauses rule out, as ```g.<M>()``` for ```g<N: uint8>() where N > 100``` inside ```h<M: uint8>() where M < 50```, can never hold and is refused where it is written, while one that can hold is checked at each specialization, and so are those that [the types of a header](#what-an-application-owes) make. The callee's clause is judged whole under the enclosing clauses, its parameters reading as the places and constants the application binds them to, so an equality, an inequality, a disjunction, a clause over two parameters, a conditional enclosing clause, and a class applied with ```new``` or through a static member are all judged, and ```h<M: uint8, N: uint8>() where N < 50 where M > 200 { g.<M>() }``` is accepted, g's ```N``` being h's ```M```. A clause that names no parameter at all is closed. It is judged as the same test in an ```if``` would be, so ```where 2 > 1``` is refused while an explicit ```where true``` or ```where false``` keeps its written meaning. Where a failing clause would refuse every use, the clause is also evaluated at the declaration and refused if it does not hold; one that holds stands, as a static assertion about the declarations it reads, such as ```where Reflect.isAssignable(Config, Base)```. A declaration that shares its name with overloads or specialization cases is not evaluated this way, since a failing clause only leaves it unselected. Rust draws the same line for a where clause that names no generic parameter: one that does not hold is an error at the item, and one that holds is accepted.

A clause reads only its declaration's own inputs. A method's clause may read its receiver through ```this``` and ```super```, judged against the class's instance type, an object literal's type, or the interface that declares the signature, and checked at each call, as Eiffel's preconditions, Dafny's ```requires``` and C++26 contracts may; a function without a receiver may not, and no clause reads ```new.target``` or contains ```await``` or ```yield```. A default its own clause rejects, such as ```function f(i: uint32 = 5) where i > 10```, can never be taken and is an error where it is written. A setter and a constructor declare no result, so neither takes a contract over ```return```. An operator definition takes clauses as a method does, over its operands, its receiver and its result. An operator in a ```primitive``` block reads that primitive as its receiver. Where the program applies a generic declaration, its applications decide its clauses, each reporting what evaluating them finds, and a value generic reads in a clause as the literal its value is. A method's clause over its class's value parameters is judged as a clause of the class, and every clause of a declaration nested in a generic one is judged under the clauses around it, as the next section describes; a default inside a parameter's pattern is checked as a parameter's is; and a function declared ```never```, like one declared ```void```, takes no contract over ```return```. A generic parameter is immutable: assigning one, in a clause or a body, is an error where it is written.

#### When a contract is checked

A clause over a call's own values is checked after the parameters are bound and before the body, in every function form. A clause that names ```return``` is checked when a result exists, which includes the end of a body that has no ```return```:

```js
function f(x: uint8) where x > 100 { log(x); }
f(n);  // for n = 20: TypeError before the body, so log never runs

function g(x: uint8) where x > 100 { x = 5; return x; }
g(n);  // judged on what was passed, not on what the body stored

function h(x: uint8): uint8 | undefined where return !== undefined || x > 100 { if (x > 200) return x; }
h(n);  // for n = 20: TypeError at the end of the body, whose result is undefined
```

A member that states no clause keeps the contract of the member it implements or overrides, so a call of it is held to that contract before its own body, and a constant call is refused where it is written:

```js
interface A { m(x: uint8): void where x > 100; }
class C implements A { m(x: uint8): void { log(x); } }
new C().m(20);  // TypeError where it is written
```

An interface that extends another keeps the contract of each member it inherits, so the clause may be written two interfaces away from the class. A member that replaces an inherited one may weaken the clause and may not strengthen it:

```js
interface A { m(x: uint8): void where x > 100; }
interface B extends A { n(): void; }
class C implements B { m(x: uint8): void {} n(): void {} }
new C().m(20);                                           // TypeError: the clause is A's
interface B1 extends A { m(x: uint8): void where x > 50; }   // fine: x > 100 implies x > 50
interface B2 extends A { m(x: uint8): void where x > 200; }  // TypeError: stricter than the member it replaces
```

An inherited clause may read the type parameters of the declaration that states it. It reads them at the arguments by which the receiver's class reaches that declaration:

```js
interface Sized<N: uint8> { take(i: uint8): void where i < N; }
class Ten implements Sized.<10> { take(i: uint8): void {} }
class Hundred implements Sized.<100> { take(i: uint8): void {} }
new Ten().take(20);      // TypeError: checked as i < 10
new Hundred().take(20);  // fine
```

A constant call is refused where it is written, as for any contract. A member that states its own clause is compared under the same reading, and a generic class may pass its own parameter on:

```js
class A implements Sized.<10> { take(i: uint8): void where i < 10 {} }   // fine: repeats i < N
class B implements Sized.<10> { take(i: uint8): void where i < 50 {} }   // fine: weaker
class C implements Sized.<10> { take(i: uint8): void where i < 5 {} }    // TypeError: stricter
class T<M: uint8> implements Sized.<M> { take(i: uint8): void {} }
new T.<10>().take(20);   // TypeError: for this application N is 10
```

A member of such a class may state its own clause, compared where the class is declared with ```N``` read as ```M```:

```js
class U<M: uint8> implements Sized.<M> { take(i: uint8): void where i < M {} }    // fine: repeats i < N
class V<M: uint8> implements Sized.<M> { take(i: uint8): void where i <= M {} }   // fine: weaker
class W<M: uint8> implements Sized.<M> { take(i: uint8): void where i > 200 {} }  // TypeError: not the signature's contract
class X<M: uint8> implements Sized.<M> { take(i: uint8): void where i < 10 {} }   // TypeError: stricter than i < M for some M
```

What cannot be shown to repeat or weaken the signature's clause is refused, as an unproven contract is elsewhere.

A member that keeps the contracts of two members accepts what either one's callers may pass, and returns what both expect:

```js
interface A { m(x: uint8): uint8 where x > 100; }
interface B { m(x: uint8): uint8 where x < 50; }
class C implements A, B { m(x: uint8): uint8 { return x; } }
c.m(120); // fine: A's clause holds
c.m(20);  // fine: B's clause holds
c.m(70);  // TypeError: neither holds
```

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Keep the first base's contract | The contract depends on the order of the ```implements``` list | None | None | A caller through the other base is held to a clause that base never stated | Rejected: arbitrary |
| The conjunction of every base's parameter clauses | The two bases above leave no call | None for preconditions | None | A call valid through ```A``` is refused because of ```B```, which breaks substitution | Rejected |
| Disjunction for parameter clauses, conjunction for result clauses | The example above; a base that states no clause admits every call | Eiffel joins inherited preconditions with ```require else``` and postconditions with ```ensure then```, and JML and Spec# do the same. Rust lets no implementation be stricter than its trait and never joins two traits' methods, so it does not meet the question | At a call, bases are tried in order until one holds | The weakest contract both bases imply is their disjunction, which is the existing rule that a member states no clause its signature's clauses do not imply | **Recommended and implemented** |
| Require the member to state its own clauses when two bases differ | Explicit, at the cost of writing the disjunction by hand | None | None | Sound | Rejected: it asks for what the rule above derives |

Result clauses that meet this way can leave no result at all, and then the member can never return. The clauses that one member keeps are therefore judged together where it is declared, as the clauses of one declaration are:

```js
class Base { m(v: uint8): uint8 where return > 10 { return v; } }
class Low extends Base { m(v: uint8): uint8 where return < 5 { return v; } }    // TypeError at the clause: no result satisfies it and Base's
class Mid extends Base { m(v: uint8): uint8 where return < 50 { return v; } }   // fine: 11 to 49 satisfy both
class Same extends Base { m(v: uint8): uint8 where return > 10 { return v; } }  // fine: repeats Base's clause, and could weaken it

interface J { m(v: uint8): uint8 where return < 5; }
class Both extends Base implements J {}          // TypeError at J, whose clause contradicts Base's
interface K<N: uint8> { m(v: uint8): uint8 where return < N; }
class Ten extends Base implements K.<10> {}      // TypeError at K.<10>: read as return < 10
interface L extends K.<10>, K.<20> {}            // fine: below 10 satisfies both
```

An inherited clause reads the parameter at the same position whatever its name, and ```this``` as the receiver of the member. The declared result type takes part: with ```type Tiny = uint8 where this < 5```, a member that returns ```Tiny``` can never satisfy ```return > 10```. Entry clauses take none, as a base's entry is no guard of its results. An interface that extends two others and an intersection such as ```I & J``` are judged alike.

A valid design refuses a member that can never return, accepts a clause that repeats or weakens an inherited one, answers the same way however the clauses meet, and reads only declarations the member already resolves.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Leave it to each return | The class type-checks, every call throws, and the message names a clause that may be in another file | Eiffel and D join the two postconditions with AND and check them at run time | None | Sound, and an unusable member goes unreported | Rejected |
| Require the member's own clause to imply the inherited one | Refuses ```return < 50``` in ```Mid```, though the two together are useful | SPARK requires the overriding postcondition to be stronger | An implication check, which is harder than finding an empty set | Contradicts the rule that a result clause adds an obligation | Rejected |
| Judge one sequence and refuse only what no result satisfies | The error appears where the class is written | TypeScript refuses an interface whose bases disagree on a property. Rust never joins the methods of two traits, so the question does not arise there | One walk for each member that keeps clauses of two or more declarations | The judgment that one declaration's clauses already get | **Recommended and implemented** |
| Refuse a clause that can never fail as well | An author who restates the inherited clause gets an error | None found | As above | A restated clause is no mistake, and it keeps its meaning if the base later drops its own | Rejected |

The error belongs to a declaration that the author of the contradiction can edit, once, with the other clause named:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| At the inherited declaration | Blames a clause that is right on its own, perhaps in a library | None found | None | The wrong place when several classes inherit it | Rejected |
| At each call or return | Late, and repeated for every use | Contract languages that check at run time | None | The member is unusable whether or not it is called | Rejected |
| At what brings the clauses together: the member's own clause or result type, else the entry of the heritage that adds the second clause | One error, next to the code that has to change | Rust reports a method stricter than its trait's at the ```impl``` and shows the trait's declaration beside it | None | The first place where both clauses are known | **Recommended and implemented** |
| At both declarations | Two errors for one mistake | None found | None | Reports one contradiction twice | Rejected |

#### Constant arguments at a call

A clause that the constants of a call decide is judged where the call is written. The form of the call makes no difference, since each form passes its arguments to the parameters of one signature:

```js
function f(x: uint8): string where x > 10 { return 'f'; }
class C {
  constructor(x: uint8) where x > 10 {}
  m(x: uint8): string where x > 10 { return 'm'; }
  set level(x: uint8) where x > 10 {}
  operator[](x: uint8): string where x > 10 { return 'at'; }
}

f(5);                  // TypeError
new C(5);              // TypeError, and so for super(5) and new.(5)
const d: C = 5;        // TypeError: the boundary converts 5 as new C(5) does
const c = new C(15);
c.m(5);                // TypeError
c.level = 5;           // TypeError: the setter takes the value stored
c[5];                  // TypeError: the operator takes the index
function later(n: uint8): string { return f(n); }  // fine: judged when the call runs
```

A call that ```call```, ```apply```, ```bind```, ```Reflect.apply``` or ```Reflect.construct``` makes is judged as well, where the checker can tell that the program has not replaced the function that makes it, as [other operations of the library](standardlibrary.md) are.

A parameter that the call leaves out reads as its default, or as ```undefined``` where it has none. A name in a pattern reads its part of a fresh literal, and a rest parameter reads the array of what it collects:

```js
function above(x: uint8, least: uint8 = 10): string where x > least { return 'above'; }
above(5);              // TypeError: least is 10
function range([low, high]: [uint8, uint8]): string where low < high { return 'range'; }
range([9, 1]);         // TypeError
function some(...xs: [].<uint8>): string where xs.length > 0 { return 'some'; }
some();                // TypeError
```

A refinement that a parameter is declared with is judged for the same calls, as [a constant is](dependentrecordtypes.md#a-constant-is-decided-where-it-is-written) at any other boundary. The error of a clause is at the call, because its arguments are wrong together, and the error of a refinement is at the constant. Both name the clause. A call after a ```return```, or after another statement that cannot complete, never runs, so its arguments are not judged.

A valid design refuses a call that would fail whenever it runs, never refuses one that can succeed, gives every form of a call one answer, and costs nothing when the program runs. The first question is where the judgment is made:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| At each form of a call, by a rule of its own | ```f(5)``` is refused, while ```new C(5)```, ```c.level = 5``` and ```f.call(undefined, 5)``` throw when they run | None found | None | One contract with several answers, and each new form of call adds a gap | Rejected: the defect this section closes |
| When the call runs, for every form | One rule, but a mistake that the text shows waits for a test that reaches it | C++26 evaluates ```pre``` when the call does, and earlier only within constant evaluation | None | Sound | Rejected: the call can never succeed |
| In the type of the callee | A function with a clause could not be passed where one without is expected, and a clause over two parameters fits neither of their types | [Flux](https://flux-rs.github.io/flux/) writes refinements into the signatures of Rust functions and proves each call | A proof at each conversion between function types | Assignability would have to compare predicates | Rejected for clauses. It is what the type of a refined parameter says already |
| Once, at the signature that the call selects, with the arguments it binds | The examples above | Clang's [```diagnose_if```](https://clang.llvm.org/docs/AttributeReference.html#diagnose-if) evaluates a condition over the parameters at each call and says nothing where it cannot. Dafny proves ```requires``` at every call. Rust declares no preconditions, but its ```unconditional_panic``` lint, an error by default, finds the constant operands of built-in operations that always panic | None when the program runs, and one evaluation while types are checked | The clause and the values are those that the run time would use | **Recommended and implemented** |

A clause belongs to a function, so a constant is refused only where the call is known to reach that function. A method signature of an interface or an object type states the contract itself, whatever function is behind it, and so does an abstract method. A concrete function is known where nothing in the program can have put another in its place:

```js
const o = { m(x: uint8): string where x > 10 { return 'o'; } };
o.m(5);                // TypeError where it is written

const p = { m(x: uint8): string where x > 10 { return 'p'; } };
p.m = (x: uint8): string => 'another';
p.m(5);                // 'another': the function called has no clause
```

An imported name is followed to the function that its module declares, which only that module can replace, so with ```import { f } from './f.js'``` the call ```f(5)``` is refused unless ```f.js``` assigns to ```f```. A clause that reaches an object outside itself, as ```x > settings.limit``` does, is evaluated when the call runs, because the object can change before that. The class of a construction is known on the same terms as [everywhere else](class-origin-order.md). In a module or a function that is wherever nothing assigns its name. At the top level of a script any other script can assign it too, so after a call that may have run one the constructor is asked when the construction runs.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| The function that the name suggests | Judges every constant call | Clang reads the declaration that a call names, which nothing in C can replace, and judges no call through a pointer | None | Refuses ```p.m(5)``` above, which returns | Rejected |
| Signatures alone, since the type of a function has no clauses | ```f(5)``` waits for a run | A function value in Dafny carries its ```requires```, which a caller has to prove | None | Sound | Rejected: most calls are of a function that the text names |
| Signatures, and a concrete function where the text shows that the call reaches it | The examples above | The rule that already decides a method's clause. Rust cannot replace a function item, so the question does not arise there | The effect analysis that the [checks of library operations](standardlibrary.md) rely on | Refuses no call that can succeed | **Recommended and implemented** |

A name passes the value that it holds, which has the type that the name is declared with. An array or an object can change after its literal is evaluated, so a name passes a known one only where nothing else can have had it before the call:

```js
function wraps(x: any): string where x + 10 < 10 { return 'wraps'; }
const limit: uint8 = 250;
wraps(limit);          // fine: the sum of a uint8 is 4
wraps(250);            // TypeError: the sum of a Number is 260

function full(o: { n: uint8 }): string where o.n > 10 { return 'full'; }
const low = 5;
full({ n: low });      // TypeError
const fresh = { n: 5 };
full(fresh);           // TypeError
const filled = { n: 5 };
filled.n = 20;
full(filled);          // judged when it runs
```

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| A name stands for its initializer | ```wraps(limit)``` and ```full(filled)``` are refused though both return | None found | None | Reads a ```uint8``` as a Number, and an object as it no longer is | Rejected |
| A name waits for a run | ```full({ n: low })``` is not refused, though a limit is what programs name | None found | None | Sound | Rejected |
| A name stands for the value it holds, and for an object only until something else can have had it | The examples above | A ```const``` in Rust has the type it is declared with. rustc's [known-panics lint](https://doc.rust-lang.org/nightly/nightly-rustc/src/rustc_mir_transform/known_panics_lint.rs.html) follows the value of a local and gives up on one that is borrowed, since a write through the borrow would escape it | None when the program runs. While types are checked, one pass over the text finds the uses of each name | Reads what the call passes | **Recommended and implemented** |

A spread passes a number of arguments that the text does not show, and an object spread binds parameters by name. A clause reads an argument beside a spread where the argument goes to the same parameter whatever the spread contributes, which is the rule for ```ref``` arguments:

```js
function g(x: uint8, y: uint8): string where x > 10 { return 'g'; }
function h(u: any, s: Iterable.<uint8>): void {
  g(5, ...u);          // judged when it runs: { x: 11 } binds x, and 5 goes to y
  g(...[5, 1]);        // TypeError: the text shows the elements
  g(5, ...s);          // TypeError: an iterable leaves the 5 where it is
}
```

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| A spread is positional, so what stands before it stays there | Judges the most calls | Python and Ruby write a spread of names differently from one of values. Rust spreads no arguments | None | Refuses ```g(5, ...{ x: 11 })```, which returns | Rejected |
| A call with a spread waits for a run | ```g(5, ...s)``` is not refused | None found | None | Sound | Rejected: a rule for this exists |
| By the destinations that no contribution changes | The examples above | The proposal's rule for reference arguments | None | Refuses only what fails for every contribution | **Recommended and implemented** |

A constructor overrides nothing. It keeps no clause of the constructor it calls and need not imply one, and ```super``` is a call like any other:

```js
class A { constructor(x: uint8) where x > 10 {} }
class B extends A { constructor() { super(5); } }  // TypeError at super(5)
class D extends A {}
new D(5);              // TypeError: D constructs with the constructor of A
class E extends A { constructor(x: uint8) { super(20); } }
new E(5);              // fine: A receives 20
```

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Inherited, as the clause of a method is | ```new E(5)``` is refused, though A receives 20 | None found for construction. Substitution, the reason a method keeps a clause, needs a caller that holds the base type | None | Asks the clause of A about an argument of E | Rejected |
| Each constructor states its own | The examples above | In Rust the ```new``` of a wrapper is a function of its own. Dafny checks a constructor where it is called | None | Each constructor that runs checks what it receives | **Recommended and implemented** |

#### A default its clause rejects

A default is judged clause by clause. A clause that reads only parameters with defaults is evaluated at the declaration with those defaults, and one that fails means the default can never be taken:

```js
function f<M: uint8 = 3>() where M > 5 {}            // TypeError: the default of M can never be taken
function f<N: uint8, M: uint8 = 3>() where M > 5 {}  // TypeError: N needs no default for this clause to be decided
class C<N: uint8, M: uint8 = 3> where M > 5 {}       // TypeError, likewise for a class and a type alias
function f<N: uint8, M: uint8 = 3>() where N < M {}  // left to each application: the clause also reads N
```

#### Clauses of enclosing declarations

A declaration nested in a generic one is judged under the clauses around it. Its own clauses read an enclosing value parameter at that parameter's domain, and the clauses of every enclosing generic declaration come before them, outermost first, exactly as a class's clauses come before its methods':

```js
function outer<N: uint8>() where N > 100 {
    function inner() where N > 300 {} // TypeError: 300 is no uint8, as `if (N > 300)` here would say
    function small() where N < 50 {}  // TypeError: can never hold under `where N > 100`
    function large() where N > 50 {}  // TypeError: can never fail under it
    class K where N < 50 {}           // TypeError, likewise for an alias or an object literal's method
}
class C<N: uint8> where N > 100 {
    m() { function inner() where N < 50 {} } // TypeError: the class's clauses reach every declaration inside it
}
interface I<N: uint8> {
    m(): void where N > 300;            // TypeError: an interface's parameter is read at its domain too
    n(): void where N > 5 where N < 3;  // TypeError
    operator+(r: uint8): uint8 where r > 5 where r < 3; // TypeError: an operator's signature is judged like any other
}
type O<N: uint8> = { m(): void where N > 5 where N < 3 }; // TypeError, likewise for a generic object type
```

This is sound because a generic parameter is immutable: what an enclosing clause says of ```N``` is true whenever the nested declaration runs. Two things are deliberately not carried. A name a nearer declaration binds again is another binding, so ```function inner<N: uint8>() where N < 50``` inside ```outer``` is judged on its own ```N```. And an enclosing contract over a formal, ```function outer(x: uint8) where x > 100```, says nothing to a nested ```where x < 50```: it speaks of the call's entry, the closure may run after ```x``` is assigned, and a closure reads a captured binding's contract rather than a fact about its value. The enclosing clauses are premises for clauses only; an ordinary branch in the body is still not narrowed by order.

A valid design keeps a fact only where it holds whenever the nested declaration runs, gives a method and every other nested declaration one rule, agrees with the obligations an application inside a generic body already keeps, identifies a subject by its binding rather than its spelling, and leaves ordinary branches alone.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| A nested clause reads nothing from outside its own declaration | ```where N > 300``` passes where ```if (N > 300)``` in the same body fails, and the clause then fails at run time in every specialization | None | A per-specialization check that can never pass is still emitted | A method and a nested function get different answers | Rejected: the defect this section closes |
| Read the enclosing parameter's domain only | Catches ```N > 300```; misses ```N < 50``` under ```N > 100``` | None | As below | Still two rules, one for methods and one for everything else | Rejected |
| Domain and enclosing clauses, for generic parameters only | What a reader expects: a nested clause lives under the clauses around it | Rust checks a closure in its enclosing function's environment, where-clauses included, and an ```impl```'s where-clauses govern every method; a nested ```fn``` item cannot name outer generics at all, so the closure is the right analogue of a nested function here. The analogy is close for inheritance; Rust does not test the inherited set for satisfiability. Swift and C# nested declarations inherit the outer generic signature too | Clauses sit in headers, so judging one needs no nested body and does not defeat lazy compilation; a clause refused here is a check never emitted | Generic parameters are immutable constants, not references, so the fact holds for the closure's life and reference liveness is untouched | **Recommended and implemented** |
| Also carry enclosing contracts over formals, ```this``` and ```return``` | Looks symmetrical, then refuses reachable code after ```x = 3``` | Kotlin withholds a smart cast from a local captured by a closure that changes it and Java requires captured locals to be effectively final; Rust would refuse the conflicting borrow instead | Needs assignment analysis across closures | Contradicts the rule that a closure reads a captured binding's contract, never a declaration-time fact about a mutable value | Rejected: the fact need not hold when the closure runs |
| Carry the facts into the whole body as well | A branch on a generic value is the per-specialization dispatch idiom; one written for a case the clause excludes, or guarantees, would become an error | C++ added ```if constexpr``` so that such branches are legal | As the recommended direction | Contradicts keeping order narrowing to the clause sequence | Rejected: a far wider change |

Any number of packs may appear, anywhere in the list, and the binding rule is the rest-parameter rule verbatim: an argument run ends where the next argument fails the pack's element type, assignment is greedy with give-back for the parameters after, and names override everything. A parameter after a pack is reachable positionally — its neighbours' bounds are what stop the runs — or by name:

```js
function two<...A: [].<uint32>, ...B: [].<string>>() {}
two.<0, 1, 'x'>();                 // A is [0, 1], B is ['x'] — the bounds split the runs
function q<...I: [].<uint32>, N: uint32 = 4>() {}
q.<0, 1, 2>();                     // I takes all three, N defaults
q.<0, 1, 2, N: 8>();               // the name reaches past the greedy pack
q.<I: 0, 1, N: 8>();               // a named pack OPENS A RUN: I is [0, 1]
```

Two packs with no usable boundary between them are an error, the same sentence rest parameters use: a pack with no element bound admits everything, so a second pack adjacent to it could never receive an argument positionally. Two adjacent packs of the *same* element type are allowed — the first takes what both admit, and the parameter after them says where the run must stop — and are as unrecommended here as ```f(...a: [].<uint32>, ...b: [].<uint32>, c)``` is for values; names are the readable spelling of both. A pack whose bound reads a parameter declared at or after the first pack cannot help split — such a bound admits everything *for the split* and is checked in full once the assignment is fixed, which is the same conservatism argument binding already applies to a parameter type that mentions a not-yet-bound type parameter.

One consequence to know rather than trip on: a literal is a type too, so an unbounded *type* parameter admits one positionally. In ```<...Ts, N: uint32>``` applied ```.<A, B, 4>```, the greedy pack yields the last argument to ```N``` by arity — but in ```<T, ...I: [].<uint32>>``` applied ```.<0, 1>```, the fixed ```T``` takes the literal type ```0``` and ```I``` gets ```[1]```. Writing ```N: 4``` or ```T: uint8``` says what was meant; the positional reading is deterministic either way.

A pack may declare a tuple default — ```<...I: [].<uint32> = [0, 1, 2]>``` — and counts as defaulted for the trailing-defaults rule, which restarts after it, so ```<...A: [].<uint32>, N: uint32>``` is legal with ```N``` required. Variance annotates a pack as it does a scalar parameter and applies per element position.

**Spread.** ```...``` in an argument list splices a tuple — a written one, an alias of one, or a pack in scope — element by element before anything binds, and the spellings intern to one specialization: ```swizzle.<...Pair>``` *is* ```swizzle.<0, 1>``` for ```type Pair = [0, 1]```. The operand's length must be statically known; a dynamic ```[].<uint32>``` has none and is refused. The same token splices inside a tuple type, ```[...Ts, T]```, and a pack forwards into another application the same way, ```Map.<...Ts>```.

**Deriving from a pack.** A value pack is an array in the body, so transforming one is plain code — ```I.map(i => i * 2)``` inside a compile-time function. A type pack restructures with spread and transforms per element with a [type-programming](typeprogramming.md) builder, written once and named, rather than with a mapped-type sub-language:

```js
function promisesOf(Ts: type): type {
  const elements = Reflect.getReflection(Ts).elements.map((e) => ({ type: Promise.<e.type> }));
  return Reflect.makeType({ kind: 'tuple', elements });
}
```

One modifier distributes rather than maps: ```ref``` on a rest parameter makes each parameter the rest collects a ```ref```, in declarations and in function types alike. This is what types a query callback without any builder at all — the pack appears directly:

```js
each<...Cs: [].<type> extends [].<Component>>(cb: (e: Entity, ref ...refs: Cs) => void): void;
world.each((e, ref t: Transform, ref v: Velocity) => { t.x += v.x; });  // Cs inferred: [Transform, Velocity]
```

References are not values, so a ```ref``` rest binds no array. Its name is usable in exactly three forms, each a direct use of one collected reference and none a store: ```...name``` forwarded into another call's ref-rest position, ```name[k]``` with a compile-time-constant ```k```, and ```name.length```. Everything else — assigning it, passing it whole, a runtime index — is the escape error a single ```ref``` parameter already has, applied per element. The [ECS example](examples/ecs.md) is the worked case.

**Binding a pack from arguments.** Inference reaches a pack wherever it reaches a scalar — the ladder is the same, with no carve-outs. A rest parameter typed by the pack binds it from the call's values (each a compile-time constant, as every value-generic argument is); a whole-tuple parameter binds it from one tuple; a written tuple pattern matches into it with the same greedy rule, ```pairUp<T: type, ...Rest: [].<type>>(p: [T, ...Rest])```; a callback's signature binds it structurally, as ```each``` above shows; and a builder standing between the pack and the arguments inverts only through a declared ```@inverse```, never by search - the inverse of a builder over a pack receives the tuple of the collected arguments' types and returns the pack's tuple, so a builder written elementwise inverts elementwise. A spread argument binds a pack only when its length is static. Most inversions are better avoided than declared: declare the pack as *what the caller passes* and derive the rest forward —

```js
function all<...Ps: [].<type> extends [].<PromiseLike>>(...ps: Ps): Promise.<awaitedAll(Ps)> {}
```

— which needs only structural matching, and, types being structural, yields the same types the inverted spelling would.

**Growth is metered.** A recursion through a pack, ```readAll<const T, ...const Rest>(): [T, ...Rest]``` in the [binary packet](examples/binarypacket.md) example, peels one type per step down to the empty case, so it is finite per call site and free. A function that specializes *itself* over a longer pack recurses without end and is stopped by the compile-time evaluation budget, as Rust stops the same program with its recursion limit — a type error naming the budget, never a stack overflow.

#### One test, many spellings

A clause sequence reads a test by what it asks and not by how it is written. After ```x > 5``` each of these can never succeed:

```js
function f(x: uint8) where x > 5 where 5 >= x {}                                             // TypeError
function f(x: uint8) where x > 5 where x == 5 {}                                             // TypeError
function f(x: uint8) where x > 5 where x is 5 {}                                             // TypeError
function f(x: uint8) where x > 5 where x is ..=5 {}                                          // TypeError
function f(x: uint8) where x > 5 where match (x) { when 1 or 2: true; default: false; } {}   // TypeError
function f(x: uint8) where x > 5 where !x {}                                                 // TypeError: 0 is the falsy value
```

What is kept of a place is one set of the values it may still have, as intervals in the order of its type, and every test of the place by constants cuts that set. This is so for every type with an order: the integer, floating, decimal and rational types, ```bigint```, ```string```, ```boolean```, enums, and unions of literals. A constant has its exact value, so ```where x > 9007199254740992 where x < 9007199254740994``` leaves a ```uint64``` one value, and ```where x >= 0.3 where x <= 0.3``` a ```decimal64``` 0.3. An enumerator is a constant of its enum and of the type under it.

```js
function f(x: float32) where x <= 1.5 where x >= 1.5 where x !== 1.5 {}         // TypeError
function f(x: decimal64) where x is 0.1..=0.3 where x > 0.3 {}                  // TypeError
function f(x: string) where x >= 'm' where x < 'c' {}                           // TypeError
enum Size: uint8 { small = 1, medium = 5, large = 9 }
function f(x: Size) where x > Size.small where x !== Size.medium where x !== Size.large {} // TypeError
function f(x: uint8) where x is Size.small..=Size.medium where x > 5 {}         // TypeError
```

Each clause of a ```match``` and each part of a pattern is a test too, and one that can match nothing that is left is refused, as it is where the type of the place rules it out. A ```default``` is not: whether a ```match``` needs one is decided by the type alone.

```js
function f(x: uint8) where x > 5 where x is 3 or 7 {}                                        // TypeError: 3 can match nothing
function f(x: uint8) where x > 5 where match (x) { when 3: false; default: true; } {}        // TypeError: likewise
function f(x: uint8) where x > 5 where match (x) { when 6..: true; default: false; } {}      // fine: a uint8 needs the default
```

A place whose type mixes two orders, as ```uint8 | string``` does, has no such set. Two comparisons of the same operands still settle each other there where any two values would answer them alike: ```a < b``` implies ```a <= b``` and excludes ```b < a```, ```b <= a``` and both equalities, and either equality excludes both strict comparisons.

```js
function f(x: uint8 | string) where x < 5 where x >= 5 {}                       // TypeError
function f(x: uint8 | string, y: uint8 | string) where x < y where y < x {}     // TypeError
function f(x: uint8 | string) where !(x < 5) where !(x >= 5) {}                 // fine: 'm' satisfies both
```

A valid design gives one question one answer however it is written, covers every type that has an order, refuses nothing that some value satisfies, and gives the same answer in every engine.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| A rule for each pair of spellings | Rewriting ```x >= 5 && x <= 5``` as ```x === 5``` changes what is refused | Clippy's ```impossible_comparisons``` reads two comparisons with constants in one expression, and no equality or pattern | A rule for each pair | Sound, but a pair without a rule is missed, and most pairs had none | Rejected: the defect this section closes |
| One set for each place, cut by every test of it | The spelling is the author's choice | Rust's exhaustiveness checker keeps one set of integer ranges for a value and cuts it by literal and range patterns alike. The analogy is exact for patterns. Rust treats a comparison in a match guard as opaque, so this goes further | A few intervals for each place of one header, while a declaration is checked; nothing at run time | Each branch keeps what evaluating the test keeps, NaN, ```null``` and ```undefined``` included | **Recommended and implemented** |
| The same for integers alone | ```where x > 1.5 where x is 1``` passes for a ```float32``` and is refused for an ```int32``` | Rust's checker reads integers and ```char``` by ranges, and asks for a wildcard over a float | None | Sound, but the relational judgment outside clauses reads every ordered type | Rejected: the type would decide whether a mistake is seen |
| A set for each member of a union of two orders | Would also refuse ```where x > 5 where x < 3``` for a ```uint8 \| string``` | None | Two sets for one place | A String beside a Number is compared as the Number it writes, and no interval of Strings holds the ones above 5 | Rejected |
| A set in ordinary code as well | ```if (x < 100) { if (x >= 100) {} }``` would be refused | Rust does nothing here, and Clippy and GCC warn | Sets at every branch of every function | Sound, but a branch over a broad type is not narrowed by order, by an earlier decision of this design | Rejected here |

#### Relations between two places

A clause sequence also remembers how two places stand to each other. A comparison or equality of two places of one ordered type leaves an order relation, the standings the two may still be in, and later clauses are judged under it. The standings are less, equal and greater, and apart for two values that no comparison orders, one of them being NaN or ```undefined```:

```js
function f(a: uint8) where a < a {}                                   // TypeError: can never succeed
function f(a: uint8, b: uint8) where a < b where a >= b {}            // TypeError: the complement of a clause before it
function f(a: uint8, b: uint8) where a < b where b > a {}             // TypeError: can never fail, the same clause mirrored
function f(a: uint8, b: uint8) where a < 5 where b > 10 where a > b {} // TypeError: the two interval sets decide it
function f(a: uint8, b: uint8) where a < b where b < a {}             // TypeError: a strict cycle
function f(a: uint8, b: uint8, c: uint8) where a < b where b < c where c < a {} // TypeError: through transitivity
function f(a: uint8, b: uint8) where a < b where b === 0 {}           // TypeError: `a < b` leaves b at least 1
function f(a: float32, b: float32) where a < b where b <= 1.5 where a > 1.5 {} // TypeError: likewise for every ordered type
function f(a: string, b: string) where a > 'm' where a < b where b < 'c' {}    // TypeError
function at<N: uint32, I: uint32>() where I < N where N === 0 {}      // TypeError, likewise for value generics
```

The relations are closed by a fixed list of rules, so that every engine refuses the same programs: a relation read backwards is its mirror; a failed test leaves the complement; relations compose through a third place, so a cycle of strict ones leaves nothing; and two related places exchange limits with each other's sets, whatever their type, so that equal places share one set. A relation an enclosing clause establishes is a premise of an application inside it, so ```g.<M, K>()``` for ```g<N, I> where I < N``` is refused inside ```where K >= M```, and ```g.<M, M>()``` anywhere. This is the same relation the bounds-check elision reads when a ```where``` clause constrains an index below a length.

A failed comparison of two floating places leaves them apart as well until NaN is excluded, so ```where !(a < b) where a >= b``` is accepted for ```float64```, and refused once clauses such as ```a > 0``` and ```b > 0``` have excluded NaN, wherever they stand. Two limits are deliberate. No arithmetic is inferred: ```where a + 1 < b where b < a``` is not refused. And the rules are not a search, so three places that must differ pairwise over two values are not refused either. The relations belong to the clause sequence, as the interval sets do; only a binding compared with itself, ```a < a```, is decided in an ordinary branch too, as ```a === a``` is.

A valid design gives the same verdict in every engine, never refuses a satisfiable sequence (NaN, the two zeros, getters, declared operators and wrapping arithmetic respected), has a cost bounded by the places one header names, refuses what a reader sees at a glance, and lets one proof serve both this judgment and the bounds-check elision.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Keep interval sets per place and nothing between places | ```where lo < hi where hi < lo``` passes and fails at the first call | Rust's where-clauses hold trait bounds, not value relations, and its unstable const-expression conditions are evaluated per instantiation only; Rust does nothing here either, at the type level | None | The elision rule reads a relation the judgment cannot read | Rejected: misses what a reader sees at a glance |
| Decide only a place compared with itself and a recorded test respelled | Catches slips of the pen; misses any contradiction that needs two facts | Clippy's ```eq_op```, deny by default, flags ```a < a```, and GCC and Clang flag it too; the closest Rust analogy, and a lint over syntax | Constant per test | Sound under the conditions self-equality already has | Rejected as the end state; it is the first step of the chosen design |
| Also let each operand contribute its interval set | Adds the disjoint-interval cases | Rust's pattern checker reasons over the integer ranges of one scrutinee and treats guards as opaque; Clippy's ```impossible_comparisons``` is single-place as well | Constant per test | Sound: both sets are facts already | Rejected as the end state: ```a < b``` with ```b < a``` still passes |
| Keep order relations as facts, closed by a fixed rule list | Refuses every example above; the pairwise-distinct case is the one documented gap | Beyond Rust: LLVM's constraint elimination and HotSpot's range-check elimination keep ```i < n``` relations between two values to drop bounds checks, and difference bounds are the standard abstract domain for it | A closure over the places one header names; the facts die with the declaration check; the relation is the proof the elided bounds check needs anyway | The footing of the equality relation narrowing already retains: bounded propagation over source relations, on preserved data values only | **Recommended and implemented** |
| Add linear arithmetic over the places, decided by a solver | Also catches ```where a + 1 < b where b < a``` | Dafny, F* and Liquid Haskell decide such conditions with an SMT solver and SPARK proves them outside the compiler; none is an early error every implementation must reproduce | Unbounded: a solver in the parser | Integer arithmetic wraps here, so reasoning over the mathematical integers is unsound | Rejected: two engines with two solvers would accept different programs |

Which places exchange limits, and how far a limit travels, is a choice of its own. A valid design judges a type by its order and not by its representation, and ends for every type, ```bigint``` and ```string``` included.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Only places over integers | ```where a < b where b <= 1.5 where a > 1.5``` passes for a ```float32``` and is refused for an ```int32``` | LLVM and HotSpot relate integers only, since they do it to drop bounds checks. Rust keeps no such relation, for any type | None | Sound. Its reasons, the two zeros and the missing step between two floats, concern the representation: equal zeros have one position, and a float has a next one | Rejected: it was the first step |
| Every ordered type, until nothing changes | The same refusals for every type | The usual fixed point of interval analysis | One step for each value: under an impossible cycle a limit climbs through every ```float64```, and through a ```string``` without end | Sound, and for some types without end | Rejected |
| Every ordered type, a cycle of strict relations being found from the relations before any limit is passed | The same refusals for every type | Difference bounds find such a cycle as a negative one, in the closure of the relations | Cubic in the places of one header; a limit goes along a path once | Sound, and it ends: what is left passes from place to place without coming back | **Recommended and implemented** |

#### Clauses read again

The natural order writes the general rule first and the particular case after it, so the clause that settles a test often comes after the test:

```js
type Low = { k: 'a' | 'b', v: uint8 }
    where if (this.k === 'a') { this.v > 10 } else { this.v < 5 }
    where this.k === 'a'
    where this.v < 3; // TypeError: no value is a Low
```

The first clause leaves the join of its branches, which no longer says which ```v``` goes with which ```k```. So once a clause has been judged, the clauses so far are read again in order, each under the facts then held. The second clause settles the test of the first, whose reading then says ```this.v > 10```, and the third contradicts it. The error is at the clause that completes the contradiction, and names the clause that can no longer hold. In such a reading a branch, a ```match``` clause and an operand of ```&&``` or ```||``` that the facts rule out drop out of the join, and a member is read at what is known of it and of the value it belongs to, by a test of that value too:

```js
function f(k: 'a' | 'b', v: uint8) where k !== 'a' || v > 10 where k === 'a' where v < 3 {} // TypeError
function f(v: uint8, w: uint8) where v > 10 || w > 10 where v < 5 where w < 5 {}            // TypeError
function f(x: uint8) where x > 5 where match (x) { when 1: true; when 3: true } {}          // TypeError
type T = { v: uint8 } where this.v === 4 where this is { v: 3 };                            // TypeError, as in the other order
type U = { v: uint8 } where this.v === 3 where !(this is { v: 3 });                         // TypeError, as in the other order
type W = { v: uint8 | null } where this is { v: uint8 } where this is { v: null };          // TypeError, as in the other order
```

In ordinary code a test of an object's members, as ```this is { v: 3 }``` is, never makes a later one impossible, since the object can change between the two. Nothing is written between two clauses that are read again, so there it does. The declared type of the object still says nothing by itself: it was checked when the value arrived, and not since.

Reading again only refuses. No later clause is called redundant because of a fact that only such a reading found, so ```where this.v > 5``` is accepted as the last clause of ```Low```. The clauses are read at most as many times as there are clauses so far, which is part of the rule: each reading of the two clauses below takes one value from the top of ```w```, so an engine that read until nothing changed would need four billion readings for a ```uint32``` and would never finish for a ```bigint```:

```js
type Step = { v: uint8, w: uint8 }
    where (this.w !== 5 ? this.v < this.w : this.v < 2)
    where if (this.w !== 2) { this.v >= this.w }; // fine: w is 2 and v is 0 or 1
```

The clauses of the enclosing declarations, of a specialization's primary and of the [refinements](dependentrecordtypes.md#clauses-over-a-refined-value) that the clauses read begin the sequence, and every judgment that compares clauses reads them this way: an application's obligations, an intersection of refinements, a specialized overload beside its owner, and two cases of one list.

A valid design finds a set of clauses impossible in every order or in none, never refuses a satisfiable sequence, reports at a clause the author can act on, and gives the same answer in every engine.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Judge each clause once, in order | The natural order is the one that is missed | Rust checks an item against its whole list of where-clauses, so their order has no effect | None | One set of clauses gets two answers | Rejected: the defect this section closes |
| Judge the unconditional clauses first, then the conditional ones | Finds the contradiction in ```Low```, but moves its error to the general rule | None | None | Misses a conditional clause that decides another one | Rejected |
| Read the clauses so far again after each clause, at most once for each of them | The error is at the clause that completes the contradiction | The propagation half of a constraint solver, without its search | At worst cubic in the clauses of one header, when the declaration is checked; nothing at run time | A reading uses only facts already held, so it can only shrink a set | **Recommended and implemented** |
| The same, until nothing changes | The same errors | The usual fixed point of interval analysis, which needs a cut-off to end | At worst one reading for each value of the type | ```Step``` over a ```bigint``` never ends | Rejected: engines with different cut-offs would accept different programs |
| Keep each branch's facts apart instead of joining them | Also finds contradictions that need a case distinction | Path-sensitive static analysers | Doubles with each conditional clause | Exact, but it needs a cap on the paths | Rejected: engines with different caps would accept different programs |
| Decide the whole sequence with a solver | Finds the most, arithmetic included | Dafny, F* and Liquid Haskell | Unbounded | As for [relations between two places](#relations-between-two-places) | Rejected: two engines with two solvers would accept different programs |

#### Clauses with effects

A function's contract is code that runs at the call, and may write what an earlier clause read:

```js
function bump(o: { n: uint8 }): boolean { o.n = 0; return true; }

function f(o: { n: uint8 }) where o.n > 5 where bump(o) where o.n < 3 {} // fine: bump writes o.n between them
function g(o: { n: uint8 }, k: boolean, x: uint8)
    where (k ? x > 5 : x < 5) where bump(o) where k where x < 3 {}       // TypeError: no call can write k or x
function h(p: { n: uint8 }, o: { n: uint8 })
    where p is { n: 3 } where bump(o) where p is { n: 0 } {}             // fine: p and o may be one object
```

A clause is read again only while no place it reads can have been written since, and a test of an object reads its members. What such a test found ends at the write for the clauses after it too, so ```where p is { n: 3 } where bump(o) where p.n < 3``` is fine. Another thread can write a [```shared```](threading.md#the-shared-heap) member at any moment, so a clause that reads one is not read again. The body of a function runs between its parameter clauses and its result clauses, so what the first say of a member, or of a parameter the body assigns, does not reach the second. A type's own predicate cannot write, since it is compile-time evaluable, so none of its clauses keeps another from being read again.

A valid design never relies on a fact that a call can have changed, and loses no more than that.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Read every clause again, whatever ran in between | Refuses ```f``` above, whose body can run | Rust's bounds run no code, so the case cannot arise there | None | Unsound | Rejected |
| Read clauses again only in a sequence without effects | One call silences the whole header | None | None | Loses contradictions that stand entirely before or after the call | Rejected |
| Stop at a clause with a call and start again after it | A contradiction across a call that cannot write the places involved is accepted | None | None | Sound, but loses ```g``` above | Rejected |
| Read a clause again while no place it reads can have been written | Reports everything that is still certain | Rust needs no such rule, because nothing can write through a shared borrow | The effect judgment that already drops facts after a call | The rule that reading the clauses in order already follows | **Recommended and implemented** |

#### Comparing two tests

A comparison of two tests says that two conditions go together, as in [dependent record types](dependentrecordtypes.md). Once a clause settles one side, the comparison says of the other side what that test says:

```js
type Payment = { method: 'credit' | 'cash', card: string | null }
    where (this.method === 'credit') === (this.card !== null)
    where this.method === 'credit'
    where this.card === null; // TypeError, in any order of the three
```

```==``` between two tests is read as ```===``` is, and ```!==``` and ```!=``` exchange the outcomes. While neither side is settled, the comparison says nothing.

A valid design uses the comparison once one side is known, and adds no new kind of fact.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| The comparison establishes nothing | A form this design uses for dependent fields is never judged | Rust's where-clauses have no such form | None | Sound, but incomplete | Rejected |
| A side that the facts settle reads as that Boolean | Refused in every order | TypeScript narrows a test compared with ```true``` or ```false``` | None beyond the reading | ```(this.v > 10) === true``` is already read as ```this.v > 10```; this extends it to a side that the facts, rather than its spelling, make a constant | **Recommended and implemented** |
| Expand it to "both hold, or neither does" when it is first read | The same refusals, but a message can quote a test nobody wrote | None | Walks both tests twice | Needs duplicate diagnostics suppressed | Rejected |

#### Applications no value satisfies

A refinement can be written for arguments that leave it no value. Its declaration is fine, since other arguments do not; the application is the mistake, and is refused where it is written:

```js
type Between<L: uint8, H: uint8> = uint8 where this > L where this < H;

type A = Between.<10, 20>;
type B = Between.<20, 10>;                 // TypeError: no value satisfies where this < H together with the other clauses
type C = Between.<10, 11>;                 // TypeError: nothing lies between

class Row<N: uint8, M: uint8> {
  f(x: Between.<N, M>) {}
  g(x: Between.<N, N>) {}                  // TypeError: whatever N is
}
class Unit<N: uint8> where N < 2 {
  f(x: Between.<0, N>) {}                  // TypeError: N is 0 or 1 here
}

type Slot<N: uint8> = { at: Between.<0, N> };
type D = Slot.<1>;                         // TypeError: Slot.<1> is { at: Between.<0, 1> }
```

An argument that names a value parameter of an enclosing declaration reads as that parameter, and the clauses of the enclosing declarations are read before the application's. A default is an argument like any other. An alias is judged as the type it names, so what the alias is called and how many of them an argument passes through make no difference. A declaration that no argument helps is refused itself, once.

Only an application without a value is refused. ```type AtLeast<N: uint8> = uint8 where this >= N;``` says nothing at ```AtLeast.<0>```, and that is no mistake of the application, which may be written by a tool or beside ```AtLeast.<1>```. An application that a specialization reaches with its own arguments is not refused either: the values that reach it are checked.

A valid design refuses an application that no value can be of at the place where the arguments are written, gives an alias and the type it names one answer, and never refuses a generic declaration for one of its specializations.

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Leave it to the values | ```Between.<20, 10>``` is accepted, and every value that reaches it throws | None | None | Sound, but two arguments in the wrong order are the usual mistake | Rejected: the defect this section closes |
| Refuse at the declaration unless every argument leaves a value | ```Between``` cannot be declared without a clause that orders its parameters | Rust requires a generic body to hold for every argument its bounds admit | None | Refuses declarations that are right for the arguments they are used with | Rejected. An author who wants it writes ```where L < H```, which is judged at every application |
| Refuse only where the application's own declaration has the clauses | ```Lt.<0>``` is refused and an alias of it is not | None | None | One type gets two answers, by its spelling | Rejected: it was the first step |
| Refuse a written application by the type it denotes | The examples above | Rust expands an alias and checks the bounds of what it names where the alias is used. ```const { assert!(N > 0) }``` is the nearest form for a value, and is reported when the item is instantiated | One reading of the clauses for each written application | An alias is the type it names | **Recommended and implemented** |
| Refuse every application, those a specialization forms included | ```f.<0>()``` fails in the body of ```f```, whose author did nothing wrong | Rust's post-monomorphization errors | One reading for each specialization | A body that guards the case, or never reaches it, is refused | Rejected |
| Refuse an application whose clause every value satisfies too | ```AtLeast.<0>``` is refused | None | The same reading | A generic declaration is written for all its arguments | Rejected |

#### What an application owes

An application is held to the clauses of what it applies. Inside a generic declaration its arguments can name that declaration's value parameters, and then the clauses are judged for the values the parameters can have there:

```js
class A<N: uint8> where N > 100 {}

class B<M: uint8> where M < 50 {
  a: A.<M> | null = null;                      // TypeError: no M is below 50 and above 100
  m(): void { new A.<M>(); }                   // TypeError
}
type T<M: uint8> = { a: A.<M> } where M < 50;  // TypeError
class C<M: uint8> where M < 150 {
  a: A.<M> | null = null;                      // fine: each application of C decides
}
```

A function, a method, a class, an alias and an interface are alike in this, and so are an expression and every type, each application within a type being judged by itself. A clause that the known arguments decide is decided, whatever the others are:

```js
class P<N: uint8, K: uint8> where K > 5 {}
class D<M: uint8> { p: P.<M, 1> | null = null; }  // TypeError: K is 1 for every M
```

An argument is converted to the domain of the parameter that receives it, so it is read there too:

```js
class Q<N: uint8> {}
function f<M: uint16>(q: Q.<M>): void where M > 200 {}  // fine: 201 to 255 are of uint8
function g<M: uint16>(q: Q.<M>): void where M > 300 {}  // TypeError: no such M is a uint8
```

The types in a declaration's header make applications of their own: what a class extends and implements and the types of its members, the bases and members of an interface, the type an alias names, and the parameters and result of a function. An application owes what they owe, with its arguments in the place of the parameters, through as many declarations as there are:

```js
class E<M: uint8> { a: A.<M> | null = null; }
type F<M: uint8> = { e: E.<M> | null };

let e: E.<5> | null = null;    // TypeError: E.<5> applies A.<5>, and A needs N > 100
let f: F.<5> | null = null;    // TypeError, by way of E.<5>
let h: F.<200> | null = null;  // fine
```

```E``` does not have to repeat the clause of ```A```. It may, and a clause that repeats what a header owes is no error.

Types of one header that contradict each other leave the declaration without a valid application, so the later one is refused where it is written. So are a member's clause and a default that the header's types reject:

```js
class Low<N: uint8> where N < 9 {}
class G<M: uint8> { a: A.<M> | null = null; b: Low.<M> | null = null; }  // TypeError at Low.<M>
class H<M: uint8> { a: A.<M> | null = null; m(): void where M < 50 {} }  // TypeError: m can be called on no H
class I<M: uint8 = 5> { a: A.<M> | null = null; }                        // TypeError: the default can never be taken
```

A member's own clause over the parameters of its class says for which applications the member can be called. Where it fails, the signature of the member owes nothing:

```js
class J<M: uint8> {
  big(a: A.<M>): void where M > 100 {}
  size(): uint8 { return M; }
}
new J.<5>().size();  // fine: nothing can call big on a J.<5>
```

A body owes nothing at the application. It can choose by its parameters what it applies, so it is judged when its declaration is specialized, and only under the clauses that the declaration states:

```js
function pick<M: uint8>(): void { if (M > 100) { let a: A.<M> | null = null; } }
pick.<5>();  // fine: the branch that applies A is not taken
```

The arguments of an application need not be written. Those that a call infers for a function, or a construction for its class, are held to the same clauses and owe the same:

```js
function f<T: type>(x: T): void where T !== string {}
f('a');        // TypeError, as f.<string>('a') is
class K<N: uint8> where N > 100 { constructor(x: N) {} }
new K(5);      // TypeError, as new K.<5>(5) is
```

A function and a class both infer from the types of their arguments, and from a value where its type isn't known. So a construction whose arguments have types is refused where it is written, and the clauses of any other are checked when it runs, before the body of the class is evaluated:

```js
class L<T: type> where T !== string { constructor(x: T) {} }
function make(x: any): void { new L(x); }
make(5);       // fine: T is number
make('a');     // TypeError when it runs: T is string
function keep(x: string | uint8): void { new L(x); }  // fine: T is string | uint8, whatever x holds
```

A valid design refuses an application with a type in its header that can never be evaluated, names the argument that is wrong, leaves what a body guards to the run time, gives a class, an alias, an interface and a function one rule, and asks nobody to write a clause twice. The first question is who answers for ```E.<5>```:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Nobody, before the specialization is evaluated | ```E.<5>``` type-checks and throws from the type of a field, in a class the caller may never have read | C++ templates without constraints | None | Sound, but ```A.<5>``` is an early error and an alias or a wrapper of it is not | Rejected: the defect this section closes |
| ```E```, which must state clauses that imply those of ```A``` | Every wrapper copies the clauses of what it wraps and changes when they do | Rust, C#, Java and TypeScript ask it for type bounds. A bound is a name, and a clause here is an expression over values | A proof of implication for each application in a header | Implication between arbitrary expressions cannot be decided, so correct wrappers would be refused | Rejected |
| The application, which owes what the header owes | The examples above | Swift infers the requirements of a function from the types in its signature, though not those of a struct from its fields. Rust accepted the idea as implied bounds (RFC 2089) and has it for lifetimes, supertraits and associated types only. C++ forms the declarations of a class template's members with the class, and their bodies when they are used | The types of a header are evaluated with the specialization in any case. A checker keeps one list of obligations for each declaration | Refuses what the evaluation of the header would, at the argument that is wrong | **Recommended and implemented** |
| The application, which owes what the bodies owe too | ```pick.<5>()``` is refused for a branch that it never takes | C++ added ```if constexpr``` to leave such a branch out | A walk of every body that an application reaches | A body may guard the case or never run | Rejected |
| As recommended, with the inherited clauses added to what reflection lists | ```E``` would list a clause that nobody wrote on it | Swift prints inferred requirements as part of a generic signature | Stored with every declaration | Two declarations with different clauses would reflect alike | Rejected: the message names the declaration that states the clause |

The second is what a member's own clause says of its signature:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Nothing: the signature is owed for every application of the class | A class cannot offer a method for some of its arguments | C++ evaluates the parameter types of a constrained member with the class, whatever its ```requires``` clause says | None | ```J.<5>``` would be refused for a method that nobody can call on it | Rejected |
| For which applications it is owed | The example above | A ```where``` clause on a method in Rust or in a Swift extension bounds its signature and leaves the type without that method elsewhere | One evaluation of the clause before the signature's | The clause and the signature agree about which applications have the member | **Recommended and implemented** |
| The signature is owed by each call alone | ```class D<M: uint8> { m(a: A.<M>): void {} }``` accepts ```D.<5>```, and every call of ```m``` fails | None found | None | An unusable member goes unreported where the argument is written | Rejected |

The third is what the obligations of a header say to the rest of the declaration:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Nothing: each is judged alone | ```G``` is accepted, and every application of it is refused | None found | None | Two clauses that contradict each other are refused, and two types that say the same are not | Rejected |
| They are clauses like the written ones, for the body too | A test in the body that follows from a type in the signature becomes an error | Implied bounds are facts in a Rust or a Swift body | None | A body can run for arguments whose header was not evaluated, as when a call through ```any``` omits an optional parameter whose type applies ```A```. A clause that restates one of them could never fail and would be refused | Rejected |
| They are judged with each other, with the clauses and with the defaults of the header, and establish nothing beyond it | The examples above | None found | The same list, read once where the declaration is written | Every application owes all of them, so a contradiction between them is one of the declaration | **Recommended and implemented** |

The fourth is what an inferred argument is:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| No application, since nobody wrote one | ```new K.<5>(5)``` is refused and ```new K(5)``` makes a ```K.<5>``` | None found | None | A class exists for arguments that its clause rejects | Rejected: the defect |
| One by the value alone, for a class | ```keep('a')``` above throws and ```keep(5)``` doesn't. A ```new Box(x)``` for an ```x: string \| uint8``` that holds a 5 can't take a string later | None found. Rust, Swift and TypeScript infer from the types | None | Disagrees with the checker, for which it is a ```Box.<string \| uint8>``` | Rejected |
| One by what the call binds, once that is known | The examples above | Rust holds a bound against an inferred argument as against a written one | One evaluation for each specialization | The same clauses for the same bindings | **Recommended and implemented** |

The last is what an argument of another domain is:

| Direction | Ergonomics | Prior art and limits | Real-engine cost | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| An error, unless the domains are assignable | A wrapper over ```uint32``` cannot apply what takes a ```uint8```, and nothing converts a parameter in a type | Rust requires a const argument to have the parameter's exact type | None | Refuses what a specialization accepts, since a literal argument converts | Rejected |
| The enclosing parameter, read at its own domain | ```N + 1 > 255``` is judged as ```uint8``` arithmetic though ```N``` is a ```uint16``` | None | None | Refuses applications that hold, and compares two parameters of one domain as if they had two | Rejected |
| The value that the conversion gives, at the receiving domain | The examples above | C++ converts a template argument when it is known, and refuses one that would narrow | One conversion for each argument, as for a literal | What the specialization binds. An order between two parameters survives a conversion that keeps every value | **Recommended and implemented** |

### Generic Function Types and Signatures

A function type may declare type parameters, and an interface's call and method signatures may too. This is the type of a generic function, and it is what makes a generic strategy or bus an ordinary interface:

```js
let g: <T: type>(x: T) => T;
interface Mapper { <T: type>(x: T): T; }
interface Bus { on<T: type extends Event>(name: string, h: (e: T) => void): void; }
```

Two generic signatures are the same type when they are the same up to renaming: parameter names are carried for tooling and named arguments, never compared, so ```<T: type>(x: T) => T``` and ```<U: type>(x: U) => U``` are one type, while a constraint, a default, a variance annotation, or the parameter order makes two. A class satisfies a generic interface signature by shape under the same reading, so an implementation is free to pick its own parameter names.

Assignability follows one question — could a caller reading the target's type be misled? A generic function is assignable *to* a concrete signature by instantiation, so ```const g: (uint8) => uint8 = id``` holds ```id.<uint8>```: the specialization happens where the assignment is written, and every call through ```g``` is a direct call of one body. A generic function is assignable to a generic signature that is no more general than it is. A concrete function is *not* assignable to a generic signature — ```<T: type>(x: T) => T``` promises every ```T```, and ```(x: uint8) => uint8``` would return a ```uint8``` for a ```string``` — with the untyped catch-all as the one exception it already is everywhere.

The instantiation inferred at a generic-to-concrete callable crossing must satisfy the source declaration's bounds before the crossing is admitted. Substitute dependent bounds under the inferred environment; an invalid resolved bound is an early type error even if the assigned callback is never called. Generic-to-generic conformance keeps the direction above: the source's bound must admit every choice the target promises. Constraint identity and constraint implication are separate questions. Unresolved obligations follow the existing evaluation and deferral rules, without executing an ordinary function body.

A specialization is a value. ```id.<uint8>``` in expression position is a function object, interned per function and ordered bindings, so two spellings are one value — ```id.<uint8> === id.<uint8>```, a ```Map``` keyed on it round-trips, ```removeEventListener``` works — and ```arr.map(id.<uint8>)``` runs the specialized body. Its ```where``` clauses run once, at specialization. The bare name keeps the generic signature: ```Reflect.typeOf(id)``` is ```<T: type>(x: T) => T```; ```Reflect.typeOf(id.<uint8>)``` is ```(uint8) => uint8```.

A stored specialization retains its parameter names, optionality, rest types and reference contract. With no separately declared callable type in view, named arguments bind against that completed signature; an explicit function/interface view keeps its own names and defaults. Ordinary parameter initializers still run in the original function at call time, and an implementation's forwarding wrapper introduces no additional reference-decay boundary. [Calling a stored specialization](specialization-call-metadata.md) gives the example, required behavior and design alternatives.

Calling through a binding of *generic* function type — ```let m: Mapper = id; m.<uint8>(1)``` — selects the specialization of whatever the binding holds, by that callee's identity and the call's bindings. Which body runs is not known where the call is written; it is not known for any indirect call either, and the cost is that of one: an indirect call plus a cache keyed on callee and bindings, the dispatch C# performs for generic virtual methods. The type checks are still compiled away; only the callee is dynamic, and only where it already was. Crossing into a *concrete* signature — the common case — moved that decision to the assignment above and costs the call nothing.

An overload set may mix concrete signatures, generic signatures, and packs. A generic signature is viable when its parameters bind, from explicit arguments or by inference; ranking uses the instantiated signature; and where more than one is viable, a concrete position beats a type parameter and a fixed parameter beats a pack, so ```route(e: Click)```, ```route<T: type extends Event>(e: T)```, and ```route<...Es: [].<type> extends [].<Event>>(...es: Es)``` layer from most to least specific. Two signatures that are the same up to renaming are one signature written twice, and are reported as the duplicate they are.

### Using Value Type Classes as parameters

WIP, is this necessary? Is it possible? What does it allow? They are non-dynamic, just like ```int32```, so they should be alright.

### Decorator Generics

Generic decorators work as expected, and the [decorators](decorators.md) extension specifies them in full: decorator factories parameterized by type and value generics, together with the specialized-overload reflection API shown above. See that document for worked examples.


### Captures of value refinements

A generic alias whose `where` reads `this` creates a value refinement for each application. Its unary predicate captures the declaration's lexical and private environment and the application's converted type and value arguments. Repeating an application in the same declaration activation reuses the predicate; another activation does not merge its closure with the first.

For example, `type Below<N: uint32> = uint32 where this < N;` compares a candidate `uint32` with the retained `uint32` value of `N`, including after the declaring function returns. A clause that does not read `this` keeps its specialization-predicate meaning. A predicate-bearing builder result follows the same identity rule: caching must not replace a fresh captured closure with an older one.

### Construction and instance variance

A constructor can receive the value a covariant class will publish. A caller holding the resulting instance cannot invoke that constructor on it again. A writable member or a method taking `T` would allow an input through the instance and still fails the variance check. A method written as `['constructor'](x: T)` is such a method.

```js
class Some<out T: type> {
  readonly value: T;
  constructor(value: T) { this.value = value; }
}
const one = new Some(1);
```
