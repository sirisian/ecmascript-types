# Which declaration does an expression stand for?

A type is a value, so a program can keep one in a `const`, export it, or read it from a class. The copy is judged as the name of the declaration is:

```js
enum Color { Red, Green }
const K = Color;

function f(c: Color): uint8 {
  switch (c) { case K.Red: return 1; case K.Green: return 2; }   // covers the enum
}
K.Gren;                       // TypeError: "Gren" is not an enumerator of "Color"
K.Red = 5;                    // TypeError: an enumerator is a constant of the program
let x: K.Gren = Color.Red;    // TypeError
const { Red } = Color;        // Red is the enumerator, so `case Red` counts too
```

An expression *denotes* a declaration when no step between the two can change. These are the steps:

- a name of the declaration, and an import of it under any name,
- a `const` without an annotation, with `: type`, or declared with `:=`,
- a name that a `const` pattern takes from such a value, without a default,
- a member of a module namespace, and a `static readonly` field of a class, inherited or not,
- a type alias without parameters.

They combine freely: `const { Paint: P } = Car` is `Color` for a `class Car { static readonly Paint = Color; }`. A `let`, a parameter, a member of an ordinary object, a getter, an element, a call and a `?:` can all change, so an expression with one of them denotes nothing. Nothing is refused because of that. `limits.top` in the next section is an example.

A missing member and an unresolved lookup have different consequences in a type name. For a module namespace, the checker can report the first missing or ambiguous export without evaluating an export. For an ordinary object, the checker needs evidence that the property is absent, including from the prototype chain, and that no intervening operation can supply it.

<!-- run: static -->
```js
class Box {}
const shapes = { Box };
function unpack(box: shapes.Bix) {}
```

Writing `shapes.Box` fixes the spelling. A `const` binding alone leaves its object mutable, so later writes, accessors and uncertain lookups can require evaluation. An existing member can denote a singleton value, as in `limits.top` for `const limits = { top: 42 }`.

The same rule answers for classes and aliases:

```js
class S { v: uint8 = 1; constructor(v: uint8 = 1) { } }
class Car { static readonly Engine = S; }
new Car.Engine('x');                      // TypeError, as for new S('x')
const e: Car.Engine = new S();

type Pair<T: type> = [T, T];
const P = Pair;
const p: P.<uint8> = [1, 300];            // TypeError: 300 is not a uint8

const T := S;                             // a `type`
let c := Color.Red;                       // a `Color`
```

## When does an expression denote an enum?

| Must hold | Direct names only | A `const` too | Everything that can't change | A type of its own | By value only |
| --- | --- | --- | --- | --- | --- |
| `case K.Red` counts toward a covering `switch` | No | Yes | Yes | Yes | No |
| `const { Red } = Color; case Red` counts | No | No | Yes | Yes | No |
| `K.Gren` is refused, also through a readonly `Car.Color` | No | Only `K.Gren` | Yes | Yes | No |
| Enums, classes, aliases and array types follow one rule | No | No | Yes | Yes | No |
| A parameter `E: type` stays open | Yes | Yes | Yes | Yes | Yes |
| No new kind of type | Yes | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **When every step from the expression to the declaration can't change. One operation answers this for every kind of type** | `K` behaves as `Color` does, in completion and in errors, however it was reached | In Rust `use Color as K` and `type K = Color` give equal names, and `K::Red` is a pattern. TypeScript accepts `case K.Red` and refuses `K.Gren` (2551) | Settled while checking. A `case` compiles to the same constant | The evidence that already counted for a copied class | Values of `type`, generic aliases and array types in expressions use the same operation | **Chosen** |
| Follow a `const` and nothing else | `K.Red` works. `const { Red } = Color` doesn't | None close | The same | The same evidence, cut short | - | Rejected |
| Direct names only | A valid `case` is refused, and a misspelt member is `undefined` | None found | The same | Consistent, though a conversion `K(7)` already followed the copy | - | Rejected |
| Give the enum object a type of its own, such as `typeof Color` | The same as the first row, and also through a parameter that is annotated with it | TypeScript | The same | A new kind of type in every relation | It can be added later, and would then use the same operation | Rejected for now, as runner-up |
| Compare by value when it runs, and count nothing | The `case` works, and every such `switch` needs a `default` | JavaScript | A comparison for each `case` | Sound | The next question uses this for labels that nobody can follow | Rejected as the only answer |

## What does a label mean when the checker can't tell what it holds?

A label can also be an ordinary value, and then it may hold an enumerator when it runs:

```js
function rank(c: Color, limits: { top: Color }): uint8 {
  switch (c) {
    case limits.top: return 9;    // compared when it runs. It covers nothing
    case Color.Red: return 1;
    default: return 0;            // so this is needed
  }
}
```

| Must hold | Refuse it | Allow it, and count nothing | Allow it, and trust it |
| --- | --- | --- | --- |
| A label that can be right loads | No | Yes | Yes |
| A label that is surely wrong is refused | Yes | Yes | No |
| A covering `switch` covers | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **An enumerator counts, anything known to be something else is refused, and an unknown label is allowed and covers nothing** | The `switch` then asks for a `default`, and says which label it couldn't follow | TypeScript does this. A Rust pattern must be a constant | One comparison when it runs | A judgment that lacks a proof is no proof of failure | A test against a class with an unknown superclass gets the same treatment | **Chosen** |
| Refuse every label that isn't an enumerator | The author must write the enumerator out | Rust, for patterns | A jump table is always possible | Refuses a program without proof that it is wrong | - | Rejected |
| Allow it, and let it cover | Nothing is asked | None | One comparison | A covering `switch` could run no clause | - | Rejected |

`case 0`, `case 'Red'`, `case Tone.A` of another enum and `case n` for an `n: uint8` stay errors, since none of them can hold a `Color`.
