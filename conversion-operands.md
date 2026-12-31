# What a conversion converts

A conversion takes a value and gives one of another type. Its operand is typed on its own first, in both spellings:

```js
function half(x: float64): float64 { return x / 2; }
const x: float64 = 300.7;

uint8(Math.round(x));                        // 45: rounds the float64 to 301, and converts that
uint8(half(x));                              // 150
half(x) := uint8;                            // 150, the same conversion
```

The type converted to is read in one case: where the operand has no type without it.

```js
function f(): uint32 { return 10; }
function f(): string { return "10"; }
uint32(f());                                 // 10: only the result tells the two apart
f() := string;                               // "10"

function read<T: type>(v: any): T { return v; }
uint8(read(5));                              // 5: nothing else gives T

uint64(9007199254740993);                    // a written number keeps its digits
```

It is no context for anything else. `f() := uint8` is ambiguous, as neither result is a `uint8`, and `read` with a default, `<T: type = float64>`, takes the default.

## Should the type converted to be the context of the operand?

Every other place that asks for a type is one: `const n: uint8 = half(x)` is refused because `half` gives a `float64`. A conversion used the same rule, so `uint8(half(x))` was refused too, and a program had to name the value first: `const h = half(x); uint8(h)`.

A solution must meet all of these:

1. A value of any type that converts can be converted where it is made, without a name.
2. `T(v)` and `v := T` accept the same programs and give the same value.
3. Naming the operand first changes nothing, where it has a type.
4. `uint32(f())` still selects among results that nothing else tells apart.
5. A written number keeps its digits, and a literal fills its target.

| Direction | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| The context, always | No | Yes | No | Yes | Yes |
| The context, and the operand on its own where that fails | Yes | Yes | No | Yes | Yes |
| No context at all | Yes | Yes | Yes | No | No |
| For literals alone | Yes | Yes | Yes | No | Yes |
| **On its own, and the target where it has no type** | Yes | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| The context, always | A cast is refused because the value is not of the type cast to, which is why it was written | None. TypeScript's `as` gives a context, but it converts nothing | None | Contradicts what a conversion is for | Rejected: what it was |
| The context, and the operand on its own where that fails | Works, but which overload runs depends on the cast: with `half(x: float64)` and `half(x: uint8)`, a wrong guess is not reported | Swift solves the overloads of an initializer and of the call inside it together, and can find the pair ambiguous | None at run time. The checker tries twice | A cast would change what its operand computes | Rejected |
| No context at all | Refuses `uint32(f())`, and rounds `uint64(9007199254740993)` | C, where a literal has its own type before the cast | None | Loses digits that the program wrote | Rejected |
| For literals alone | Predictable. A result that only its use selects needs an annotated `const` | Rust: `as` is a hint for a literal, and `"5".parse().unwrap() as u32` asks for an annotation | None | Sound | Runner-up: `f()` with two results has one use in the README, and this is it |
| **On its own, and the target where it has no type** | A cast never changes its operand. Completion shows the operand's own type inside the parentheses | Rust's hint, extended to results, which Rust cannot overload | None: decided while checking | A type that the operand has always wins, so no program changes its meaning by a cast | **Chosen** |

The run time follows the same order for a call that the checker could not settle: the arguments select first, and the type converted to only where they leave several.

Specification `sec-contextual-types` and `sec-overloading-on-return-type` have the exact rules.
