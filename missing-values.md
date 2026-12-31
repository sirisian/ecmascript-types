# Values that may be missing

In typed code an operator takes no value that may be `undefined` or `null`, until the program has tested it. The checker already asks for that test before the value is passed on and before a member is read.

```js
const prices: Map.<string, number> = new Map();

function total(key: string, count: number): number {
  // return prices.get(key) * count;          // StaticTypeError: the price may be missing
  return (prices.get(key) ?? 0) * count;
}

interface User { name: string; age?: uint8 }

function canBuy(user: User): boolean {
  // if (user.age < 18) return false;         // StaticTypeError: the age may be missing
  if (user.age === undefined || user.age < 18) return false;
  return true;
}
```

The rule covers arithmetic, bitwise and shift operators, `<`, `<=`, `>` and `>=`, `++` and `--`, compound assignments, and an index in brackets. It also covers the numbers that a built-in function requires: the arguments of `Math`, the first argument of `splice`, `toSpliced`, `at` and `with`, and that of `charAt`, `charCodeAt`, `codePointAt`, `repeat`, `padStart` and `padEnd`.

Optional chaining guards the receiver or method. The arguments still have to work when the call is taken. Spreads count where their elements land.

```js
function remove(xs: [].<uint8> | undefined, i: number | undefined) {
  // xs?.splice(i, 1);        // StaticTypeError when i may be missing
  // xs?.splice(...[i], 1);   // the same first position
  if (i !== undefined) xs?.splice(i, 1);
}
```

These stay as they are:

- A declared operator that takes the value. It is looked for first, and its operand is an argument.
- `+` with a String, and a template, because a message may show that something is missing.
- `===`, `??` and a truth test, which are the tests.
- A value that is always `undefined` or `null`, as in `users.at(undefined)`.
- An optional position, such as the start of `slice`, because functions pass their own optional parameters on.
- Values of unknown type, and code without types.

## What goes wrong without the test

| Written | With a missing value | What goes wrong |
| --- | --- | --- |
| `prices.get(key) * count` | NaN | The sum of a whole cart is NaN |
| `cart.items++` | NaN is stored | The cart never counts again |
| `users.splice(users.indexOf(u), 1)` | Position 0 | The first user is removed |
| `if (user.age < 18) return false; return true;` | False for `undefined`, true for `null` | `canBuy` says yes. With `null` it says no |
| `if (user.age >= 18) return true; return false;` | False | The same rule, written the other way round, says no |
| `if (price < best) best = price;`, from `let best: number \| undefined` | Never true | The lowest of 5, 3 and 9 is `undefined` |
| `if (price > best) best = price;`, from `let best: number \| null = null` | True for a price above 0 | The highest of -5 and -3 is `null` |
| `for (let i = 0; i < options.limit; i++)` | False at once | Without a limit the loop does nothing |
| `items.sort((a, b) => a.rank < b.rank ? -1 : 1)` | False both ways round | One item without a rank leaves the others unsorted |
| `if (temperature > 30) warn();` | False | Nothing. The comparison is the whole test |

Nothing goes wrong in the last row, and the rule asks for one more test there: `if (temperature !== undefined && temperature > 30)`, or `(temperature ?? 0) > 30`.

A clause follows the same rule. `where x > 5` for an `x: uint8 | null` is refused where it is written, and `where x === null || x > 5` says what is meant.

## What may an operator do with a value that may be missing?

| Must hold | Refuse it until it is tested | The same, but not in `<` and `>` | As in JavaScript | Refuse only `undefined` | Throw when it runs | The result may be missing too |
| --- | --- | --- | --- | --- | --- | --- |
| A missing value never gives a wrong number or a wrong branch without a message | Yes | In arithmetic | No | No | Yes | In arithmetic |
| The mistake is found before the program runs | Yes | In arithmetic | No | Partly | No | Partly |
| An operator asks for the same test as an argument or a member | Yes | Except in `<` and `>` | No | No | No | No |
| `age < 18` and `age < minAge`, for a `uint8`, agree | Yes | No | No | No | Yes | Yes |
| An operator keeps its meaning | Yes | Yes | Yes | Yes | No | No |
| A union of numeric types is judged as before | Yes | Yes | Yes | Yes | Yes | Yes |
| A message can still show a missing value | Yes | Yes | Yes | Yes | Yes | Yes |
| Compiled arithmetic needs no test for a missing value | Yes | Yes | No | No | No | No |
| `if (temperature > 30)` is enough of a test | No | Yes | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Refuse it until the program has tested it, in arithmetic, as an index, as a position and in `<`, `<=`, `>` and `>=`** | Write `prices.get(key) ?? 0`, or test it first. People who come from TypeScript expect it | Rust has neither arithmetic nor `<` between an `Option<u8>` and a number. TypeScript, Kotlin and Swift refuse both. Swift had `<` for optionals, and [took it out](https://github.com/apple/swift-evolution/blob/master/proposals/0121-remove-optional-comparison-operators.md) for version 3. Python did the same in [version 3](https://docs.python.org/3/whatsnew/3.0.html) | Both operands are known to be there | One rule for operators, members and arguments. No operator changes its result, and none keeps a reference alive | **Chosen.** |
| The same, but `<` and `>` count as tests themselves | `if (temperature > 30)` is enough, and so is `list?.length > 0`. The other branch gets the missing value too, as in `canBuy` | C# lifts `<` to a nullable value, and [answers false](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/nullable-value-types) | As chosen | Arithmetic asks for a test, and a comparison doesn't | Rejected, as runner-up. |
| As in JavaScript | Loads, and goes wrong later, somewhere else | JavaScript | A test for a missing value stays in each operator | Lets `undefined` through, which can only give NaN | Rejected. |
| Refuse only `undefined` | `null * 2` is still 0 | None found | As in JavaScript | Two rules for the two missing values | Rejected. |
| Throw when it runs | The error comes at the right line, but only on the day that a value is missing | Python with `None + 1`. Java when it unboxes `null` | A test in each operator | Changes what an operator does with a value that JavaScript accepts | Rejected. |
| The result may be missing too, so `i + 1` is a `uint8` or `undefined` | One test at the end is enough for a long expression. A comparison is false | [C#'s lifted operators](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/nullable-value-types), SQL | A test in each operator | Gives the operators a new meaning | Rejected. |
| Every alternative of every union must fit | `a * b` is refused for two `uint8 \| uint16`, although it is right whenever they match | TypeScript for a `string \| number` | As chosen | The rule for calls. Two numeric types that differ throw, so nothing goes wrong without a message | Rejected. |
| A missing number counts as 0 | Sums look right, and products and averages don't | `null` in JavaScript, awk | None | Hides the mistake better than NaN does | Rejected. |
