# Type Objects and Reflection

Every type in this proposal is also a value. A type name in expression position evaluates to a *type object* — an interned, first-class value you can compare, store in a `Map`, pass to a function, and reflect. This is the premise a great deal of the rest of the proposal rests on: it is why a registry can be keyed on a type instead of a string, why a generic can compute its own return type, and why reflection can hand back a type's structure at run time. This document defines type objects, the interning that gives them identity, the compile-time computation they enable, and how a type is reflected.

The `typeof` operator itself is unchanged and lives in the main proposal; `typeof uint8 === 'object'`, and `typeof` on a *value* still reports the underlying JavaScript type. What follows is about the type *objects* `typeof`'s companion `Reflect.typeOf` returns.

## Runtime type objects

In expression position a type name evaluates to its runtime type object, the same object the object typing section passes in property descriptors (`{ type: uint8 }`) and that reflection reports in `type` fields. Type objects are interned by structural identity, so equivalent types are the same object:

```js
uint8 === uint8;                              // true
[].<uint8> === [].<uint8>;                    // true, interned
Map.<string, uint8> === Map.<string, uint8>;  // true
```

A bare type name or dotted generic application is already a value, so `uint8`, `[].<uint8>`, and `Map.<string, uint8>` may be written directly where a value is expected. The built-in type names are ordinary shadowable globals, so an existing program that declares its own `uint8` is unaffected, and `typeof uint8 === 'object'` doubles as feature detection for this proposal.

A source class declaration retains its original type denotation after its mutable constructor binding is reassigned. `type C` and `: C` denote that evaluated declaration's class, including in later Scripts and through imports; ordinary `C` reads the current value. Reflection given an ordinary constructor argument uses that actual value. Resolve the nearest binding first: this does not bypass an ordinary shadow to find an outer type. [Eval and declaration denotation](eval-name-stability.md#one-declaration-denotation-across-source-texts) explains publication, availability and generic-family behavior.

`Reflect.typeOf(value)` returns a value's runtime type object:

```js
let a: uint8 = 0;
typeof a;          // "number", unchanged
Reflect.typeOf(a); // uint8
Reflect.typeOf(5); // number
Reflect.typeOf('a'); // string
Reflect.typeOf(null); // the null type object
Reflect.typeOf(new Map.<string, uint8>()); // Map.<string, uint8>
```

For a metadata-parameterized value it returns the full parameterization, e.g. `float32.<{ m: 1 }>` for a Meter from the [primitive metadata](primitivemetadata.md) extension, which is how reflection obtains constraint information at run time.

A class constructor, including a specialization such as `Box.<string>`, denotes its associated instance type when passed to structural `Reflect.getReflection`, `Reflect.makeType`, `Reflect.isAssignable`, or `Reflect.matchType`. These operations resolve the actual constructor association without executing the class or reading its properties. A parameter, binding or result annotated `type` or `Reflect.TypeObject` admits the same constructor and preserves the original value, including its identity and construction behavior. `type` and `Reflect.TypeObject` admit the same values and are subtypes of each other. Their Type Objects remain distinct; assignability does not merge their reflected records. A result annotated `Reflect.TypeObject`, including `Reflect.typeOf(value)`, can therefore be passed directly to a builder taking `type`. A bare generic constructor retains its declaration-base meaning; this lookup does not apply defaults. `Reflect.typeOf(C)` still reports the runtime type of the constructor value. The [constructor type-input decision](constructor-type-inputs.md) records the identity, evaluation-order and invalid-input rules and the alternatives considered.

## The `type` operator and the `type` type

The type literals whose syntax collides with expression grammar cannot be written bare in expression position: a function type reads as an arrow function, an inline object interface as a block, a tuple type as an array literal, and `'a' | 'b'` or `float32 & 1` as bitwise operations. Prefixing a type expression with `type` resolves the collision and yields its type object:

```js
const A = type (uint8) => uint8;           // a function type
const B = type { x: float32, y: float32 }; // an inline object interface
const C = type 'a' | 'b' | 'c';            // a union
const D = type float32 & (0 | 1 | 1.5);    // an intersection
const E = type [uint8, uint8];             // a tuple type
const F = type [].<uint8>;                 // an array type
```

Two of those operands are ambiguous with an expression, and in a way no lookahead
resolves: `type [0]` is both a tuple type and a member access on a binding named
`type`, and `type -1` is both a literal type and a subtraction. Each reading is
complete and ends where the other does, so the ambiguity is decided rather than
parsed apart, and it is decided in the operator's favour. A program that means
the value writes `(type)[0]` or `(type) - 1`; this is what ECMAScript already
does for `let [` at the start of a statement. A property access like
`o.type[0]` is untouched, since only a bare `type` reaches the operator, and a
line break before `- 1` leaves it a subtraction.

The operator belongs to expression position, where a value is expected. A type position — an annotation, a generic argument, or the right of `is` or `as` — is already parsing a type and takes no `type`, so `let f: (uint8) => uint8` and `x is (uint8) => uint8` have none. The operand is a full type expression and extends as far as one reaches, so `type A | B` is the union of `A` and `B`, not `(type A) | B`; a bare name is a type expression too, which makes `type uint8` a redundant spelling of `uint8`. The statement-position companion is the `type NAME = ...` declaration, which binds the same type object to a name and additionally introduces a type alias usable in type position.

`type` is the type of a type object, so a function that computes a type annotates its return with it:

```js
function elementType(): type {
  return uint8;
}
Reflect.typeOf(uint8); // type
Reflect.typeOf(type);  // type
```

## Structural identity

Interning is what makes `[].<uint8> === [].<uint8>` true, and it is defined by structural canonicalization: two types are the same interned object when their canonical forms coincide. The canonical form is built bottom-up and is order-independent where the type constructor is — a union or intersection's members are sorted by a deterministic order and de-duplicated, and every referenced type is expanded to its own canonical form — so `A | B` and `B | A` are one object, as are two independently written object types with the same properties. Nominal types are the exception: a `class`, `interface` or `enum` is identified by its declaration, so two declarations with identical fields are different types and compare unequal. An interface can test membership structurally without losing its nominal Type Object identity. Function types, unions, intersections, tuples, object types and arrays use structural canonicalization.

A source interface declaration belongs to its actual lexical binding instance. Repeated reads and equal generic applications of that binding share a Type Object; a new binding created by another call or block entry introduces a distinct interface, even with equal captured inputs. For example, a function that declares and returns `interface Local { value: T }` creates a new `Local` on each invocation. This prevents a previous invocation's captured `T` from becoming the next invocation's contract. An alias, import or escaped closure reading one existing binding preserves its identity. Partial interface contributions extend only the resolved primary binding's applications. Structural aliases remain transparent and can still intern to one type across calls. See `sec-interface-declaration-identity` and the [retained design alternatives](diagnostics.md#interface-identity-across-activations).

A recursive type has a finite description that can refer back to itself. Canonicalization preserves these edges through every kind of Type Record, including a callable with no enclosing object. Source alias names do not affect identity. For example, `type Tree = { value: uint32, children: [].<Tree> }` and the same shape written as `Branch` denote one interned Type Object.

Equality and assignability compare recursive types using assumptions about pairs on the current path. A repeated pair closes that edge while all other obligations still have to hold. Finiteness of the graph allows a pair to recur even when unfolding the graph would continue forever. Every cycle must pass through a reference position and describe a member, element, tuple position or signature. [Recursive alias formation](recursive-alias-formation.md#completing-the-graph) explains both tests and how [cyclic inputs](recursive-alias-formation.md#cyclic-inputs) are checked.

Because type objects are interned, they are ordinary reference keys, and identity does the right thing — a `Map.<type, V>` keyed on types is the common idiom that replaces string keys and casts.

## Compile-time type expressions

Because a type object is a value, computing one is ordinary code. **An expression that evaluates to a type object at compile time is a valid type annotation.** A type name is the trivial case of this rule; a call whose arguments are compile-time constants is the useful one:

```js
enum Component: uint8 { Transform, Velocity, Health };

function componentType(c: Component): type {
  switch (c) {
    case Component.Transform: return Transform;
    case Component.Velocity: return Velocity;
    case Component.Health: return Health;
  } // Exhaustive over Component, so every call yields a type
}

class Store {
  get<C: Component>(component: C): componentType(C) | null {}
  set<C: Component>(component: C, value: componentType(C)) {}
}

const store = new Store();
store.get(Component.Health); // Health | null
// store.set(Component.Health, new Velocity()); // TypeError: expected Health
```

This is what replaces the mapped and indexed access types of erased type systems, and the machinery is already present. Return-type annotations evaluate compile-time calls today: `multiplyDimensions(D, D2)` in the [primitive metadata](primitivemetadata.md) extension computes the metadata an operator returns. A `switch` over a value generic parameter is no less evaluable than that arithmetic.

The rules:

- The expression is evaluated at specialization, when every value generic parameter it reads is a known constant. The same function called with a value that isn't constant is a TypeError in type position, though it remains an ordinary function in expression position, which is what a dynamic path calls.
- Compile-time evaluability is the same notion the `where` clauses and metadata annotations use. A function is evaluable when its body reads only its parameters, constants, and other evaluable functions.
- The expression must produce a type object. A function whose `switch` fails to cover a case would produce `undefined` and is a TypeError at the annotation; enum and sealed class exhaustiveness make that a compile-time guarantee rather than a runtime surprise. When the argument is narrowed by a `where` clause at the call — as `unitRatio(U)` is by `where U <= Temporal.Unit.Hour` in the [temporal](temporal.md) extension — exhaustiveness is checked over that narrowed domain, so the `switch` need only cover the cases the constraint admits.
- Diagnostics name the expression, not just its value: an assignment failing against `componentType(Component.Health)` reports it that way.

The built-in `keyof` operator is a compile-time type expression of this kind: applied to an object, interface, or class type it yields the union of that type's property keys as literal types, which is a type and so is usable anywhere a type is.

```js
type Point = { x: float32, y: float32 };
type Axis = keyof Point; // 'x' | 'y'
```

Indexing a type by a key — the `T[K]` of erased type systems — is not a separate operator, because a compile-time function covers it and reads better: a map from a key to a type is written as a `switch` returning types, as `componentType(c)` above is, rather than as an indexed access into a type. For a *runtime* type value, a member's type comes from `Reflect.getReflection.<Reflect.Type>` rather than from a type-expression index.

Generic type parameters are type objects too, so a parameter in scope evaluates to the type it was specialized with:

```js
class Resources {
  #values = new Map.<type, any>();
  set<T: type>(value: T) {
    this.#values.set(T, value); // T evaluates to its type object
  }
  get<T: type>(): T | undefined {
    return this.#values.get(T);
  }
}
```

## Reflecting a type's structure

A type object is opaque to property access: given `Player | null` nothing exposes the arms, and given `[].<uint32>` nothing exposes the element. To inspect a type's structure at run time — a union's arms, an array's element and extent, an object type's properties, a function's overload signatures — reflect it with `Reflect.getReflection.<Reflect.Type>(t)`. `Reflect.typeOf(v)` returns the type object; `Reflect.getReflection.<Reflect.Type>` cracks it open, returning a node discriminated by `kind` (`union`, `array`, `object`, `function`, `reference`, and so on) whose leaves are themselves type objects a walker can recurse on.

A type also says what KIND of value it describes, without being cracked open. ```family``` is a string naming it, and the families are the ones the operator rules already use:

```js
uint8.family;      // 'integer'
float32.family;    // 'float'
decimal64.family;  // 'decimal'
string.family;     // 'string'
float32x4.family;  // 'vector'
```

Three spellings are worth separating, because their names suggest otherwise. ```boolean``` is the ordinary two-valued type and its family is ```'boolean'```. ```boolean1``` is a one-bit unsigned integer, so its family is ```'integer'``` and it has a ```min``` of 0 and a ```max``` of 1. ```boolean8``` and the wider forms are bit vectors — ```boolean8``` is ```vector.<boolean1, 8>``` — so their family is ```'vector'```.

Every other type has a family too: ```'number'```, ```'symbol'```, ```'null'```, ```'undefined'```, ```'object'``` (an object type included), ```'array'```, ```'tuple'```, ```'function'```, ```'union'``` and ```'reference'```.

A class reports ```'class'```, which names the family and not the declaration: a nominal type stays opaque, and nothing about its fields, its name, or its shape follows from asking. A class can have a static member named ```family``` of its own, which ```Cat.family``` then reads; [a value typed `type` still answers for the type](memorylayout.md#on-a-class). A type carrying metadata reports the family of what it parameterizes, so a ```float32.<{ m: 1 }>``` is a ```'float'``` — the parameterization refines the type rather than replacing it, which is the same reason ```m instanceof float32``` holds.

The point of the member is that a walker dispatches on it instead of keeping a list. Together with ```min``` and ```max``` it is the whole of leaf handling for something like a JSON Schema emitter:

```js
switch (t.family) {
  case 'integer': return { type: 'integer', minimum: t.min, maximum: t.max };
  case 'float':
  case 'decimal': return { type: 'number' };
  case 'string':  return { type: 'string' };
  case 'boolean': return { type: 'boolean' };
  default:        return {};
}
```

```family``` answers what a type IS, not what may be assigned to it. Two types of one family are no more assignable to each other than two of different families are, this proposal widening nothing implicitly; that question belongs to ```is```, ```instanceof```, and ```Reflect.isAssignable```.

That structural reflection is one context of the broader reflection facility — the same `Reflect.getReflection` reflects a *declaration*'s members (a class's fields, a function's parameters, an enum's enumerators), keyed on the declaration rather than on a bare type. The full reflection API, its context taxonomy, and its metadata are defined in the [decorators](decorators.md) extension; this document covers the type-object half it operates on.


### Conversion and construction capability

A Type Object's conversion call does not imply that it supports `new`. Known conversion-only objects such as `uint8` or a structural Composite type reject ordinary construction early, including as the target or newTarget of a proved `Reflect.construct`. Class and array constructors keep their actual construction capability; `const T: type = C` does not stop a class constructor from supporting `new T()`. Established aliases preserve the selected value's capability. An annotation of `type` alone establishes neither answer, and an unknown identity or `any` remains dynamic. Placement construction keeps its separate rules.

[Callable member membership](callable-member-membership.md) uses each function value's effective result, including a published inferred return. A syntactic untyped marker does not erase that result at a structural boundary.

## Generic expression checking

See [generic expression checking](generic-expression-checking.md) for argument admission and failure timing when an interface, alias or class is applied as a value.


### Reflection of constructed refinements

A refinement is a `parameterized` node with `base` and `metadata`, including one introduced by source `where`. Its top-level `metadata.where` is the original admitted unary function. Reflection returns that same function value and reconstruction retains it, so an unchanged round trip preserves Type Object identity. The function is not cloned, frozen or exposed as a syntax tree.

Use `value => condition(value)` for a supplied callback. Source `this` is supplied by its declaration's unary bridge; a supplied arrow's lexical `this` is not rebound. Admission rejects invalid callbacks without executing them. An always-false predicate is valid and remains a distinct refinement rather than becoming `never`.

This function exception applies only to the outer string key `where`. Other metadata fields, nested records, lists and range endpoints still reject functions. See [dependent record types](dependentrecordtypes.md#constructing-refinements-with-reflectmaketype).
