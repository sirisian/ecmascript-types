# Numbers beside the values that they replace

A number that is written where it can replace a value takes the numeric type of that value:

```js
const stock: Map.<string, uint32> = new Map([['pen', 2]]);

function add(name: string, more: uint32): uint32 {
  const n = stock.get(name) ?? 0;            // n is a uint32, and so is the 0
  return n + more;
}
add('pen', 5);                               // 7
add('ink', 5);                               // 5

function area({ width = 1, height = 1 }: { width?: uint8, height?: uint8 }) {
  return width * height;                     // uint8
}

function find(xs: [].<uint32>, k: uint32) {
  for (const x of xs) if (x === k) return x;
  return 0;                                  // the function returns a uint32
}
```

Arithmetic has had this rule from the start: a literal takes the type of the other operand. It now holds in these places too:

- the right side of `??`, `||` and `&&`
- the arms of `? :` and of `match`, and the values of a `do` expression
- a default in a pattern
- the results of a function without a result type
- the arguments of a call for one type parameter, as in `same(level, 3)` for a `same<T: type>(a: T, b: T)` ([Inference from arguments](inference-from-arguments.md#what-does-a-literal-supply))

The type is the one numeric type that the other values have, apart from `undefined` and `null` and without metadata. The rule reads a number, a constant that names one, and arithmetic over these, such as `60 * 60`. It never converts a value that already has a type. A type that the place itself asks for comes first, as in `const n: uint64 = c ? 1 : 2`.

A number that the type can't hold stays a Number, so `i ?? -1` is possible for an unsigned `i`. The result is then a `uint32 | number`, and the first use that needs one type is refused.

## What type does a written number take beside the value that it can replace?

| Must hold | The type of the other side, if it fits | The same, but only after `??` and in a pattern | None of its own | Refuse the mixture | Convert it at its use |
| --- | --- | --- | --- | --- | --- |
| `add('ink', 5)` gives 5 | Yes | Yes | No | No | Yes |
| `const n = …` holds the same value as `const n: uint32 = …` | Yes | Yes | No | No | No |
| A `uint32` parameter takes `n` | Yes | Yes | No | No | Yes |
| `b ? x : 0` follows the same rule as `x ?? 0` | Yes | No | Yes | Yes | Yes |
| `i ?? -1` stays possible for an unsigned `i` | Yes | Yes | Yes | No | Yes |
| A value that has a type of its own is never converted | Yes | Yes | Yes | Yes | No |
| Plain code and values of unknown type are left alone | Yes | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **It takes the numeric type of the other side, if that type can hold it** | `?? 0` does what it looks like, and completion shows `n: uint32` | In Rust's `unwrap_or(0)` the 0 is a `u32`, and in `if b { x } else { 0 }` as well. `x ?? 0` has the type of `x` in C# and Swift | None: decided while checking | The rule that arithmetic already has for a written number. References are not affected | **Chosen.** |
| The same, but only after `??` and for a default in a pattern | `b ? x : 0` still throws on one side only | None found | None | Two rules for one idea | Rejected, as runner-up. |
| It has no type of its own | Works until a value is missing | JavaScript | None | Fails far from its cause | Rejected. |
| Refuse the mixture | `?? uint32(0)` at every place | In Kotlin, a `UInt?` needs `?: 0u` | None | Loud, and refuses `i ?? -1` as well | Rejected. |
| Convert it where it is used | `n + more` works | None found | A test at each use | By then a written 0 and a computed one look the same | Rejected. |

Specification `sec-numbers-beside-values` has the exact rule.
