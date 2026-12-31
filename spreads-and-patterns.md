# Spreads and array patterns

An array pattern and a spread have the types that a loop has:

```js
function totals(orders: Map.<string, [].<float64>>): string {
  let report = '';
  for (const [customer, prices] of orders) {      // string and [].<float64>
    const total: float64 = prices.reduce((sum, price) => sum + price, 0);
    report += `${customer}: ${total};`;
  }
  return report;
}

function split(point: [float32, float32], ids: Set.<uint32>): void {
  const [x, y] = point;                           // two float32
  const sorted = [...ids].sort();                 // [].<uint32>
  // const label: string = x;                     // StaticTypeError: x is a float32
}
```

This holds for an array, a tuple, a string, a `Map`, a `Set` and their iterators, wherever such a value is spread or taken apart: in a declaration, a loop, an assignment, a parameter, an array literal or the arguments of a call.

A program can replace the iterator of an array. So the types are taken for what they are, and nothing is proved by them, as for [the methods of an array](array-methods.md):

- Where the file itself replaces a `Symbol.iterator`, or an earlier script has replaced how a built-in is iterated, they say nothing. The names are then of any type.
- Where other code replaces one later, a wrong value is found at the next place with a type. No check is left out because of these types.
- A name that finds no element is `undefined`. No test for that is called dead, so `value ?? 'none'` and `value === undefined` can be written for a `const [key, value] = line.split('=')`.

```js
function first(ids: [].<uint32>): string {
  ids[Symbol.iterator] = function* () { yield 'one'; };   // this file has its own
  const [id] = ids;                                       // so nothing is said about id
  return id;
}
```

An annotation makes a contract of it. The names of `const [x, y]: [float32, float32] = point` are checked where they are bound.

## Can a pattern go by what the value holds?

| Must hold | As a loop does, without proof | Nothing is known | The iterator of a typed array can't be replaced | `T \| undefined` for the names of an array | Only with an annotation |
| --- | --- | --- | --- | --- | --- |
| `key` and `value` complete in `for (const [key, value] of map)` | Yes | No | Yes | Yes | With one in each loop |
| `prices.reduce((sum, price) => sum + price, 0)` runs after it, for a `float64` | Yes | No, the 0 stayed a Number and the sum threw | Yes | Yes | With one |
| `[...ids]` is a `[].<uint32>` | Yes | No | Yes | Yes | With one |
| `const [key, value] = line.split('=')` needs no test before `key.trim()` | Yes | Yes | Yes | No | Yes |
| A missing element can be tested for | Yes | Yes | Yes | Yes | No, the binding throws |
| A file that replaces an iterator isn't judged by the old one | Yes | Yes | There is none | Yes | Yes |
| JavaScript can replace an iterator | Yes | Yes | No | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **As a loop does, without proof** | The names of a loop over a map are what a program uses most, and they complete. A wrong use is reported where it is written | TypeScript goes by the declared type. In Rust `for (key, value) in &map` and `let [x, y] = point` have the types of the parts | None. No guard is needed, since nothing is left out for it | Every place with a type still checks what it is given. The names are copies, so references are not affected | **Chosen.** |
| Nothing is known | No completion, no error, and a number beside such a name has the wrong type | None found | A check at each use | Exact, and silent about nearly every program | Rejected: what it was. |
| The iterator of a typed array can't be replaced | The simplest to explain | Rust, C#, Java | The best: no guard anywhere | Refuses libraries that patch it. It can come later, together with the methods | Rejected, as runner-up. |
| `T \| undefined` for the names of an array | A test for each part of a `split`, while `parts[0]` needs none | TypeScript with `noUncheckedIndexedAccess`, which does it for `parts[0]` too. Rust asks for an `else` where a slice can have another length | None | Finds a missing element early | Rejected here, where an index has the type of the elements. A tuple says how many there are. |
| Only with an annotation | `const [x, y]: [float32, float32] = point` for a `point` that says it already | None found | A check at each name | Sound, and the check is wanted sometimes, so it stays | Rejected as the only way. |

A spread doesn't say how many values it gives, unless it is of a tuple. So `area(...box)` is checked position by position for a `box: [float32, float32]`, and `Math.max(...ids)` only by the type of the elements. Between the fixed parts of a tuple type a spread fills the rest: `['a', ...ids, 'z']` fits a `[string, ...[].<uint32>, string]`, and its last value is judged as the last one.
