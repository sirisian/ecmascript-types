# Testing a class whose superclass isn't known

A checker often can't tell what a class extends. Every mixin is written that way, and so is a base that a condition or a call picks.

```js
const Named = (Base) => class extends Base { };
class Shape { x: uint8 = 1; }
class Circle extends Named(Shape) { r: uint8 = 1; }

function radius(s: Shape): uint8 {
  if (s is Circle) { return s.r; }
  return 0;
}
```

A `Circle` is a `Shape` here, but nothing in the types says so. An unknown superclass proves nothing in either direction. So the test may succeed and may fail, `if (c is Shape)` for a `c: Circle` may as well, and neither branch is dead code. The same holds for `instanceof`, for a clause of a `match`, for a label of a `switch`, and for `s === c`.

Two classes whose superclasses are known are told apart as before. A test of a `Shape` for a class that extends nothing is refused, since JavaScript has single inheritance and no value can be an instance of both.

## What type does the value have in the branch?

It's a `Shape`, and it has passed the test for a `Circle`.

| Must hold | `Shape` | `Circle` | `Shape & Circle` | `any` | A mixin with declared types |
| --- | --- | --- | --- | --- | --- |
| The example loads | Yes | Yes | Yes | Yes | Only if the mixin is annotated |
| `s.r` completes and is checked | No | Yes | Yes | No | Yes |
| The members of `Shape` still complete | Yes | No | Yes | No | Yes |
| `s` can still be passed where a `Shape` is wanted | Yes | No | Yes | Yes | Yes |
| A test against a class that is surely unrelated is refused | Yes | Yes | Yes | Yes | Yes |
| The type gets simpler once the base is known | No | Yes | Yes, it becomes `Circle` | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **`Shape & Circle`** | Members of both complete, and hovering shows what was tested | TypeScript uses an intersection when neither class is known to contain the other. Rust has one tested type at a time, since its structs have no subclasses | Two known shapes. The test runs once, and reads after it need no other | Keeps both facts. A test of other types already ends in an intersection | A type written `Shape & Circle` is allowed too | **Chosen** |
| `Circle` | `s.r` works, but passing `s` on as a `Shape` is refused | Rust's `downcast_ref::<Circle>()` gives only the tested type | One known shape | Drops what was known before the test | - | Rejected, as runner-up |
| `Shape`, unchanged | The test teaches nothing, so a wrong use of `s.r` goes unnoticed | None found | A read of `r` stays generic | Drops a fact that the test proved | - | Rejected |
| `any` | Nothing is checked or completed | JavaScript | Every read stays generic | Loses the types | - | Rejected |
| Ask the author to type the mixin, as `(Base: class) => class extends Base` | One annotation in the mixin, and an error that names it | TypeScript's mixins need a typed constructor parameter | As `Circle` | Precise where it is written. A base picked by a condition still has no answer | Worth having for better types, but not as a condition for a valid test | Rejected as the answer here |

The members of an intersection are views of one object. So a store has to fit what each of the two types says about the member, and a member that one of them calls `readonly` can't be stored:

```js
function rename(s: Named & Shape) {
  s.name = 5;     // a type error: Named says that it is a string
}
```
