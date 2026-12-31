# The closed set of an enum

The members of an enum are the ones its declaration lists. Its type object takes no further member, nothing extends it, and its enumerators never change. `switch` and `match` already use this to check coverage. The same fact decides a read, a conversion, an update and a deletion.

```js
enum Color { Red, Green }

function a(): Color { return Color.Gren; }                  // TypeError: "Gren" is not an enumerator of "Color"
function b(c: Color): boolean { return c === Color.Gren; }  // TypeError. It was false for every c
function c(c: Color): any {
  return match (c) { when Color.Gren: 1; default: 0; };     // TypeError. It matched nothing
}
const { Gren } = Color;                                     // TypeError. It was undefined

function d(): Color { return Color(7); }                    // TypeError: 7 is not the value of an enumerator of "Color"
function e(): Color { return Color('Green'); }              // TypeError: "Green" is a name. Color.Green reads it
function f(c: Color): void { c++; }                         // TypeError: the result is an int32
function g(): void { delete Color.Red; }                    // TypeError: an enumerator is a constant of the program
```

A program that wants to ask has a form for it, and each of these still runs.

```js
'Gren' in Color;                                    // false
const { Gren = Color.Red } = Color;                 // the default says what to use where there is none
function read(k: string): any { return Color[k]; }  // undefined where there is nothing
function from(n: int32): Color { return Color(n); } // throws where no enumerator has the value
```

## Reading a member

The read is judged where its key is established: a written name, a literal, a constant, or a finite set of keys none of which is there. What an enum has is its enumerators, their positions, and the members of %Enum.prototype%, %Type.prototype% and %Object.prototype%.

An index is a position. On `enum Sparse: uint8 { A = 10, B = 20 }`, `Sparse[10]` asks for an eleventh enumerator, and `Sparse(10)` finds `Sparse.A` by its value. The message says so, since this is the slip a reader of the declaration makes.

The receiver has to be the enum: its own name, or an import, a copy in a `const` or a member that can't change, as [Which declaration does an expression stand for?](denoted-declarations.md) says. A name that something assigns and a decorated declaration are left alone. A member that a program adds to `Object.prototype` is read through a receiver of type `any`, as it is called through one.

A read of an imported enum is reported when the modules are linked, before any of them runs. A conversion needs the enumerators' values, so it is reported after the exporting module has run and before the importing one does.

### What does reading an undeclared enumerator mean?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| It yields `undefined` | Completion lists the right names. A wrong guess fails later at a boundary, or never. | Plain JavaScript objects. | An ordinary lookup that misses. | A store to `Color.Gren` and `case Color.Gren:` are errors while the read is not. | Rejected. |
| **It is a type error at the read** | The error is on the misspelled name. | Rust E0599 for an undeclared variant. TypeScript 2339. | A set lookup while checking. An accepted read is a constant. | The type object cannot gain the member and has no subclass, so neither reason for allowing the read of an undeclared class member applies. | **Chosen.** |
| It has the static type `undefined` and is judged where it is used | `return Color.Gren` reports a wrong type in place of a wrong name. A position of type `any` reports nothing. | None found. | The same lookup. | A declared enumerator read has no static type of its own, so the misspelled one would have more type than the correct one. | Rejected. |
| It is judged only where a declared type receives it | Misses `c === Color.Gren` and `when Color.Gren`, which fail silently. | None found. | The same lookup. | Agrees with how a declared enumerator is judged at a boundary, and not with the `switch` rule. | Rejected. |

The chosen rule also refuses a deliberate probe, `Color.Gren ?? 1`. Its answer is the same in every run, and `'Gren' in Color` asks the question directly.

## Converting a value

`Color(v)` and `v := Color` are one conversion. The value is received at the underlying type, as a binding of that type receives it, and compared with each enumerator's value. So `S(5)` finds the `A` of `enum S: string { A = '5' }`, and `U(257)` finds nothing for a `uint8` enum, since a `uint8` binding does not wrap.

Where all the values the operand can have are known, so is the answer. They are known of a constant expression, a named constant, an enumerator, and an operand whose type is a literal or a union of literals. The conversion is refused when none of them finds an enumerator. An operand whose type does not convert to the underlying type, such as a `string` for `Color`, is refused as it is for `int32` itself.

### When is a conversion refused early?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Never | `Color(7)` waits for its line to run. | C# converts any value of the underlying type and never fails. | The lookup runs each time. | `let c: Color = 7` and `int32('Green')` are early errors, and this is the same fact. | Rejected. |
| **When every possible value of the operand is known and none is an enumerator's** | Only a conversion that cannot succeed is refused. | TypeScript 2322 refuses `const c: Color = 7`. | An accepted constant conversion can be replaced by its enumerator. | The checker takes the steps the conversion takes when it runs, so the two cannot disagree. | **Chosen.** |
| Unless the operand is proved to be an enumerator's value | Every `Color(id)` needs a test or a cast first. | Rust E0605 refuses `7u8 as Color` whatever the value. | Same as the chosen direction. | `Color(n)` is the deliberate, validated step, and this removes it. | Rejected. |
| It yields `undefined` in place of throwing | Every caller has to test the result. | Swift's `Color(rawValue: 7)` is `nil`, and Rust's `TryFrom` gives a `Result`. | Every use carries the test. | Changes what a conversion to an enum does. | Rejected. |

## A `switch` over a value that may be missing

```js
function paint(c: Color | null): string {
  switch (c) {
    case Color.Red: return 'red';
    case Color.Green: return 'green';
    case null: return 'none';       // without it: TypeError, "null" is missing
  }                                 // nothing is left, so no `return` has to follow
}
```

An optional field, a parameter with `?` and `Map.get` all give such a value. `null` and `undefined` are then cases like the enumerators, for `switch` as they are for `match`. `default: break;` says that nothing is to be done for the rest.

| Must hold | Every enumerator, and the missing value | Every enumerator | Nothing, but labels for all of them count as covered | Nothing |
| --- | --- | --- | --- | --- |
| Adding an enumerator surfaces the `switch` over an optional one too | Yes | Yes | No | No |
| A forgotten `case null` is found | Yes | No | Where a result depends on it | Where a result depends on it |
| Labels for every value need no `default` and no `return` after them | Yes | Yes | Yes | No |
| `switch` and `match` ask for the same cases | Yes | No | No | No |
| Making a field optional never turns the check off | Yes | Yes | No | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Every enumerator, and `null` or `undefined` where the type has it** | One more line, and the message names what is missing | Rust's `match` over an `Option<Color>` needs a `None`. [Kotlin](https://kotlinlang.org/docs/compatibility-guide-17.html) asks for a `null` branch, in a statement too. Java throws where a `case null` is missing | One more entry in the jump table | The type says which values there are. An operator asks for the same test ([Values that may be missing](missing-values.md)) | **Chosen.** |
| Every enumerator. The missing value is optional | A missing value runs no clause, and nothing says so | None found | The same | Knows of a case and stays silent | Rejected. |
| Nothing is asked for, but labels for all of them count as covered | A function that returns a value is checked, and one that doesn't isn't | TypeScript | The same | The same `switch` is checked or not by what stands around it | Rejected, as runner-up. |
| Nothing. A union with `null` is no enum | The labels above still need a `return` after them, which never runs | None found | The same | One `?` turns the check off | Rejected. |

## Updating and deleting

`c++` for a `c: Color` computes an `int32`, which is not a `Color`, so storing it back fails for the reason `c += 1` does. The declared type of the binding decides. `let n = Color.Red; n++` counts, because nothing declares `n` a `Color`, and `n = Color(n + 1)` is the update that stays in the enum.

An enumerator is a constant of the program, so `delete Color.Red` is refused as a store to it is.

See the [enum section](README.md#enum-type) for the declaration and the rest of the enumeration surface.
