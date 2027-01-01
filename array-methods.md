# Methods of typed arrays

The type of an array gives its methods their signatures. This holds in a function as at the top of a file, for every element type, and whatever other code runs in between:

```js
interface User { name: string; boss: User | null }

function report(sizes: [].<uint8>, users: [].<User>): any {
  // sizes.push(300);                          // StaticTypeError: 300 is not in the range of uint8
  // return users.map((u) => u.boss.name);     // StaticTypeError: boss may be null
  return users
    .filter((u) => u.boss !== null)            // u is a User, and so are the elements of the result
    .map((u) => u.name);                       // [].<string>
}
```

A method of an array can be replaced, and JavaScript code does that. So the signature is taken for what the method is, and nothing is proved by it:

- Where the file itself replaces a method of that name, or an earlier script has done it, the method has no signature. Its arguments and its result are then `any`.
- Where other code replaces it later, a wrong result is found at the next check of it. No check is left out because of such a signature, and no test is called dead.

```js
const ids: [].<uint32> = [1, 2];
ids.includes = function (x) { return 'maybe'; };   // this file has its own `includes`
const found: any = ids.includes('a');              // so nothing is said about the argument
```

Three kinds of answers still need a proof that the method is the original one: that a call can never change the length of an array of fixed length, that a test is dead, and that a check can be left out.

A callback's parameter has the type of the elements inside the callback. That type converts nothing: a value that got into an untyped array by another way reaches the callback as it is.

A written number that `concat` joins takes the type of the elements, so `sizes.concat(1)` is a `[].<uint8>`.

The array that `map` returns is new, and takes its type where it goes, as an array literal does. That gives a type to the numbers that the callback writes, and a length:

```js
function levels(sizes: [3].<uint8>): any {
  const rates: [].<decimal128> = sizes.map((s) => 0.1);   // the decimal 0.1, three times
  const doubled: [3].<uint16> = sizes.map((s) => uint16(s) * 2);
  // const two: [2].<uint8> = sizes.map((s) => s);        // StaticTypeError: there are three
  const names = sizes.map((s) => 'size');                 // [].<string>, with nothing around it to say more
}
```

A generic function can be the callback, as in `sizes.map(identity)` for `function identity<T: type>(x: T): T`. It is taken at the type of the elements, and ignores the index and the array that the method also passes.

`filter`, `find` and `findLast` give the elements that a callback lets through, and what it tests is then known of them:

```js
function present(names: [].<string | null>): any {
  const some = names.filter((n) => n !== null);     // each element is a String
  const sizes = some.map((n) => n.length);
  some.push('bo');                                  // still so
  some.push(null);                                  // its type is still [].<string | null>
  // some.map((n) => n.length);                     // StaticTypeError: an element may be null again
  return names.find((n) => n !== null)?.length;
}
```

## What may the checker assume about a method that it can't prove to be the original?

| Must hold | The signature of the type, without proof | The signature, and nobody can replace it | Proof for all | Proof for some, the name for others | The name for all | The author annotates |
| --- | --- | --- | --- | --- | --- | --- |
| `sizes.push(300)` is refused in a function | Yes | Yes | No | No | Yes | No |
| `users.map((u) => u.boss.name)` is refused there | Yes | Yes | No | No | Yes | Where annotated |
| `users.filter(…).map(…)` keeps its types | Yes | Yes | No | No | Yes | No |
| `map` and `find` follow one rule | Yes | Yes | Yes | No | Yes | Yes |
| One unknown call elsewhere changes nothing | Yes | Yes | No | No | Yes | Yes |
| A file that replaces `map` isn't judged by the old signature | Yes | There is none | Yes | For some | No | Yes |
| Libraries may still patch arrays | Yes | No | Yes | Yes | Yes | Yes |
| A method that was replaced unseen lets no wrong value through | Yes | Yes | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The signature that the array's type gives, without proof. It doesn't count where the file writes a member of that name, or where an earlier script has replaced the method** | Arguments are judged, callbacks complete, and a chain keeps its types, wherever the code stands | TypeScript goes by the declared type `Array<T>`, and Kotlin and Swift by theirs. In Rust a method belongs to its type, and nobody can replace it | A check stays where the proof is missing. An engine that finds the original `map` at the call knows the element's type and can leave it out | What is declared gives a type, and only proof leaves out a check. If a replaced method gives something else, the check at its use finds it. No reference is kept alive by a signature | **Chosen.** |
| The signature, and the methods of a typed array can't be replaced | The simplest to explain | Rust, C#, Java | The best: a call needs no guard | Refuses `ids.includes = …` and every library that patches arrays. It can come later for typed arrays, if they are to be closed | Rejected, as runner-up. |
| Proof for all | `map` and `find` lose their types in every function, because a later script could replace them before the function runs | None found | None | Exact, and silent almost everywhere | Rejected. |
| Proof for some, and the name for others | The same line is judged at the top of a file and not in a function | None found | None | Two rules for one family of methods | Rejected. |
| The name for all | Right in nearly every program | None found | None | A file that replaces `map` is judged by a signature that it doesn't use | Rejected. |
| The author annotates the callback, as in `(u: User) => …` | One more thing to write at every call, and silence where it is forgotten | Rust's closures need none, because the method's signature is known | None | Does nothing for `push` and for results | Rejected. |

Specification `sec-intrinsic-array-contracts` has the exact rule.

## What is known of the elements that `filter` keeps?

| Must hold | What was tested, beside the element type | A new element type | A new element type for the checker alone | The element type | What the callback declares, `(n): n is string` |
| --- | --- | --- | --- | --- | --- |
| `names.filter((n) => n !== null).map((n) => n.length)` is accepted | Yes | Yes | Yes | No | No |
| `names = names.filter((n) => n !== null)` is accepted for a `[].<string \| null>` | Yes | No, a `[].<string>` is another type | No | Yes | Yes |
| `some.push(null)` and `some.includes(names[0])` are accepted | Yes | No | No | Yes | Yes |
| After `some.push(null)`, an element may be `null` | Yes | There is no such store | There is no such store | Yes | Yes |
| `const all: [].<string> = names.filter((n) => n !== null)` is accepted | Yes, since each element is a String | Yes | Yes | No | Yes |
| The array has the type that the program shows | Yes | Yes | No | Yes | Yes |
| The storage of the array doesn't depend on what the checker finds in a callback | Yes | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The array is of the type of the one that it comes from. What the callback tests is known of its elements beside that, until a value is stored that isn't like them** | Chains work without a declared guard, and so does storing the result where the first array was | None found for an array. It is what a test does to a member of an object here | None. The array has the storage of the first one | A store through another name is found by the check where an element is used. No test is called dead because of it | **Chosen.** |
| A new element type, which is that of the array too | Storing the result back needs a conversion, as arrays of different types don't fit each other | TypeScript [since 5.5](https://devblogs.microsoft.com/typescript/announcing-typescript-5-5/) finds the guard in the callback, and its arrays fit each other. Swift's `compactMap`, Kotlin's `filterNotNull` and Rust's `flatten` and `filter_map` say it by their name | A narrower storage, which another callback for the same call doesn't get | Sound. The type of an array then changes with the body of a callback, and a callback of plain code gives another one | Rejected. |
| A new element type for the checker alone | As above | TypeScript, which has no types at run time | None | The array takes a `null` that the program was told it can't hold | Rejected. |
| The element type | Every chain needs a `for` loop with a test | Rust's `filter` keeps the item type | None | Sound | Rejected: what it was. |
| What the callback declares | Each such callback writes `(n): n is string` | TypeScript before 5.5 | None | Sound | Rejected alone. A declared guard counts too. |

An element that `find` or `findLast` gives is a new value for the program, so what was tested simply narrows it. The helpers of iterators follow the same rule, and there nothing can be stored.

A store through an index, `push`, `unshift`, `splice` or `fill` keeps what is known only for a value that is known to be like the elements, and a call of a function that makes such a store does the same. `slice`, `toSorted`, `toReversed`, `concat`, `with`, `toSpliced` and a spread hand on what they copy.

A type parameter stands for the type of the array: `first(some)` binds a `string | null`. The value that it gives is still checked where it goes, so `const n: string = first(some)` is accepted.

`every` isn't read as such a test. The array isn't a new one then, so other parts of the program may hold it and store into it.
