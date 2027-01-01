# Counts

Every count that a container reports is a Number: the `length` of an array, a tuple, a window or a String, a `capacity`, the `size` of a `Map` or `Set`, a `byteLength`, and the index that a callback receives. The type that all counts have is called the *index type*, and it is `number`. Counts of any two containers can therefore be compared, added, divided and passed to `Math`.

```js
function describe(a: [].<uint8>, text: string, seen: Map.<string, uint8>): string {
  if (a.length === text.length && seen.size < a.length) { return 'same'; }
  const middle = Math.floor(a.length / 2);            // 1 for three elements
  const step = 100 / a.length;                        // 33.333333333333336
  for (let i = a.length - 1; i >= 0; i--) { }         // ends, also for an empty array
  return a.map((v, i) => i < a.length - 1).join();
}

const n: uint32 = uint32(items.length);               // a sized integer is a conversion, as for every Number
```

A count is a whole number from 0 to `2^53 - 1`. What accepts one checks it:

```js
a.length = 3;
// a.length = -1;            // StaticTypeError, and a RangeError when only the running program knows the value
// a.length = 1.5;           // the same
// a.reserve('4');           // StaticTypeError, or a TypeError when it runs: a count is checked and not coerced
```

So does an index. An array with an element type has no element at -1, at 0.5, at `NaN` or past its end, and reading one throws a RangeError, as storing to one of the first three does. Reading or storing at `undefined` or `null` throws a TypeError, because a missing index is what a search leaves that [finds nothing](searches.md). An ordinary Array still answers `undefined`. On a typed array, a store to `"-1"` fails before any inherited setter can run, including through `Reflect.set`. A name like `"01"` is an ordinary property key.

Plain JavaScript that receives an array with an element type can loop over it, divide its length and compare it with other lengths, because its counts are what they are for every other array.

## Which type do counts have?

These lines have been part of JavaScript programs for a long time. With `a` of type `[].<uint8>` and `s` a String:

| | `uint64` | `int64` | `number` |
| --- | --- | --- | --- |
| `a.length === s.length` | Always false | Always false | Works |
| `i < a.length && i < s.length` | Throws | Throws | Works |
| `a.length - 1` of an empty array | 18446744073709551615 | -1 | -1 |
| `for (let i = a.length - 1; i >= 0; i--)` | Never ends | Works | Works |
| `i / 2`, `100 * i / a.length`, `Math.sqrt(a.length)` | Cut to an integer | Cut to an integer | Works |
| `Math.random() * a.length`, `total += a.length` with a Number | Throws | Throws | Works |
| `new Map([[3, 'x']]).get(a.length)` | `undefined` | `undefined` | Works |
| `buffer.byteLength / Vertex.byteLength` | Throws | Throws | Works |
| `new Uint8Array(3).length === a.length` | Always false | Always false | Works |
| `const n: uint32 = a.length` | Refused | Refused | Refused |

| Must hold | `number` | `uint64` for typed containers | `int64` for typed containers | `uint64` in all typed code | `int64` in all typed code | `uint64`, compared by value |
| --- | --- | --- | --- | --- | --- | --- |
| Compares with every other count in the language | Yes | No | No | In typed code | In typed code | Yes |
| Subtracting never wraps | Yes | No | Yes | No | Yes | No |
| Division and `Math` give the usual answers | Yes | No | No | No | No | No |
| Mixes with a Number, as in `Math.random() * a.length` | Yes | No | No | No | No | No |
| Existing library code can loop over a typed array | Yes | No | No | Yes | Yes | Yes |
| Every count that a container can reach is exact | Yes | Yes | Yes | Yes | Yes | Yes |
| Reading a count needs no box in unoptimized code | Yes | No | No | No | No | No |
| There is one rule for all counts | Yes | Yes | Yes | No | No | Yes |
| A counter mixes with integers of its own type | No | Yes | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **`number`, for every count and index that the language hands out** | Every line above works. Completion shows `length: number`. A program that wants a sized integer writes `uint32(a.length)` | Rust counts in one type, `usize`, so that all counts agree. JavaScript already has such a type. TypeScript has `number` | What engines are tuned for: a small integer in the read, in the comparison and in the inline cache. A counter of a C-style loop proves no bound in any type, so a sized one saves no check | A Number holds every count exactly, since ECMAScript limits a buffer to `2^53 - 1` bytes. A count keeps no reference alive | **Chosen.** |
| `int64` in all typed code, for strings, plain arrays and `Map`s too | Nothing wraps. `a.length / 2` is cut, and `total / a.length` needs a conversion | Swift, Go, Java and C# count in a signed integer, and [AssemblyScript](https://www.assemblyscript.org/stdlib/array.html) too | A 64-bit integer that carries its type needs a box when it leaves optimized code. The length of a String is converted at each read | A count that plain code hands over is still a Number, so the two kinds meet anyway | Rejected, as runner-up. |
| `int64`, for typed containers only | Repairs the wrap, and nothing that meets a Number | The same | The same | Consistent inside typed containers | Rejected. |
| `uint64` in all typed code | `a.length - 1` of an empty array is 18446744073709551615 | Rust has one `usize` for every container, and a debug build panics on the wrap | As `int64` | Rust's safety net is missing here | Rejected. |
| `uint64`, for typed containers only | A count never equals the length of a string | Rust's `usize` | As `int64` | An array that typed code adopted in place would change its length's type for its plain owner | Rejected. |
| `uint64`, where `===` and `<` compare different numeric types by value | Loops and tests work. `a.length - 1`, `/` and `Math` don't | `1n == 1` is true today, and `1n === 1` is false | One more case in every `===` | Values of different numeric types differ everywhere else, and `Map` keys would disagree with `===` | Rejected. |
| `uint32` or `int32` | As `int64` | AssemblyScript's `length: i32` | A small integer fits without a box | A view over a large buffer has more elements | Rejected. |
| An index type per array, `[].<T, uint32>` | Every signature has to carry it | Pascal and Ada index by a type | As the type chosen | Counts of two arrays wouldn't compare | Rejected. |

## Which type does a counter take?

A `let` that starts with a numeric literal takes the type of the typed values it is compared with ([Counters](README.md#counters)). A length is such a value, so the counter of `for (let i = 0; i < a.length; ++i)` is a `number`, as it is a `uint32` beside a `uint32`.

| Must hold | The type of the other operand, `number` included | The type of the other operand, unless it is `number` | `number`, only beside a count |
| --- | --- | --- | --- |
| The usual loop needs no annotation | Yes | Yes | Yes |
| `i = 'x'` is refused in every such loop | Yes | No | Beside a count |
| The rule has no exception for one numeric type | Yes | No | No |
| `ids.push(i)` into a `[].<uint32>` is written without a conversion | No | Yes, with a check | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The type of the other operand, whichever numeric type it is** | `i` completes as a `number`. Storing it in a sized integer is written `uint32(i)` | Rust types the literal by its uses, and needs `as u32` in the same place. TypeScript types `let i = 0` as `number` | The same | One rule. The counter keeps no reference alive | **Chosen.** |
| The type of the other operand, unless it is `number` | The most common loop would be the one whose counter stays open | None found | The same | A mistake with `i` shows when the program runs | Rejected, as runner-up. |
| `number`, only beside a count | `i < n` for `n: number` differs from `i < a.length` | None found | The same | Two rules for one type | Rejected. |

## Does a value parameter decide it?

```js
class Grid<N: uint32> {
  cells: [N].<uint8>;
  sum(): uint32 {
    let i = 0;
    let sum: uint32 = 0;
    while (i !== N) sum += uint32(this.cells[i++]); // i is a uint32, so the loop ends
    return sum;
  }
}
```

A count that starts as a Number is never equal to a `uint32`. If the test left `i` alone, this loop would run past the end of `cells`.

| Must hold | The parameter decides its domain | The parameter reads as a literal | It decides nothing, and `i !== N` is refused |
| --- | --- | --- | --- |
| `while (i !== N)` ends | Yes | Only if `N` turns into a Number there | It doesn't compile |
| `N: uint32` behaves like `n: uint32` | Yes | No | No |
| One check of the body holds for every argument | Yes | No, whether a literal fits its context depends on the value | Yes |
| `sum += i` works for an unannotated `sum` | No, as for every sized counter | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The parameter decides its domain** | The loop works with any test. A sum needs the annotation that it needs beside `n: uint32` | Rust infers `usize` for `i` from `i != N` with `const N: usize`. In Swift, `let N: Int` is an `Int` | `i` is an integer in a register, and the test compares two integers | The type of a parameter is its domain everywhere in the body. Nothing is kept alive | **Chosen.** |
| The parameter reads as a literal | `i < N` works, and `const x: uint8 = N` would too, until an argument doesn't fit | C++ converts, and checks each instance of a template | The same once specialized | A body would need a check for each argument, which generic code here never gets | Rejected. |
| It decides nothing, and `i !== N` is refused | A message instead of an endless loop, but only for `===` and `!==` | None found | A Number is compared with a `uint32` in each round | The counter stays open although its test has a type | Rejected. |
