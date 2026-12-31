# Searches

A search gives a position, and in typed code it gives `undefined` when it finds nothing, as `find`, `at` and `Map.get` do:

```js
function remove(users: [].<User>, u: User): void {
  const i = users.indexOf(u);               // number | undefined
  // users.splice(i, 1);                    // StaticTypeError: i may be undefined
  if (i !== undefined) users.splice(i, 1);
}

function plugin(id: string): string {
  return id.slice(0, id.indexOf('/') ?? id.length);
}
```

That is so for `indexOf`, `lastIndexOf`, `findIndex` and `findLastIndex` of an array, a tuple, a window or a `Uint8Array` and its kind, and for `indexOf`, `lastIndexOf` and `search` of a String, and for `RegExp.prototype[Symbol.search]`. A caller outside typed code still sees -1. Typed code is [checked code](README.md#checked-code): a function, a class or a file that uses syntax of this proposal, with everything inside it.

What decides is the code that calls, and not the container. A plain library function gets -1 from a `[].<User>` as from any other array, so its test for -1 stays right. A typed function gets `undefined` from a plain array too.

```js
export function removePlain(xs, v) {        // no types: unchanged
  const i = xs.indexOf(v);
  if (i !== -1) xs.splice(i, 1);
}
```

A test for -1 finds no miss in typed code, so it is an error there: `=== -1`, `!== -1`, `< 0`, `<= -1`, `~i` and `case -1`, on the call and on a variable that can hold its result. Where the checker doesn't know what `xs.indexOf` is, the call throws a TypeError if it turns out to be a search. It does so for a hit too, and the first run shows the mistake. A class with an `indexOf` of its own keeps its result, whatever that is.

```js
function removeAny(xs, v: any): void {
  const i = xs.indexOf(v);                  // TypeError if xs is an array or a String
  if (i !== -1) xs.splice(i, 1);
}
```

A built-in that calls a search for the program passes on who asked. `users.indexOf.call(users, u)`, `Reflect.apply`, a bound function and `keys.map(names.indexOf, names)` agree with a direct call.

A test for -1 follows the result through `call`, `apply`, `Reflect.apply` and a bound function. This includes calls through an alias or a computed name, even if the result is explicitly declared `number | undefined`. A test of the array returned by `map` says nothing about its callback's return values. An implicit getter call in plain JavaScript keeps plain behavior even when typed code calls the enclosing function.

## What does a search give when it finds nothing?

A forgotten test loads today, and goes wrong without a message. `users.splice(users.indexOf(u), 1)` removes the last user, `id.slice(0, id.indexOf('/'))` drops the last letter, and `uint32(users.indexOf(u))` is no position at all.

The first column of the table is the chosen rule. The two after it keep -1, and the others name what else could decide that a miss is `undefined`.

| Must hold | The code that calls | -1 | -1, shown in the type | The array | The array, in typed code only | The checker | The wanted type | A type argument | A new name |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A forgotten test can be found before the program runs | Yes | No | Partly | For arrays | For arrays | Yes | Yes | Yes | Yes |
| Typed code is protected without asking | Yes | No | Partly | For arrays | For arrays | Yes | No | No | No |
| A library without types keeps working with a typed array | Yes | Yes | Yes | No | Yes | Yes | Yes | Yes | Yes |
| A test for -1 never takes the wrong branch without a message | Yes | Yes | Yes | No | Yes | Yes | Yes | Yes | Yes |
| The answer depends neither on how the array was made nor on what the checker can prove | Yes | Yes | Yes | No | No | No | No | Yes | Yes |
| Arrays with and without an element type, and strings, follow one rule | Yes | Yes | Yes | No | No | Yes | Yes | Yes | Yes |
| A miss reads as it does for `find` and `at` | Yes | No | No | Yes | Yes | Yes | Yes | Yes | Yes |
| It has the name that everyone knows | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The code that calls decides: in typed code a miss is `undefined`, whatever is searched** | `users.indexOf(u) ?? 0` works at once, and completion shows `number \| undefined`. The first type in a function turns its old tests for -1 into errors, and each error names the new test | Rust's [`position`](https://doc.rust-lang.org/std/iter/trait.Iterator.html#method.position) gives an `Option<usize>`. Rust has also let the calling code decide: [`array.into_iter()`](https://doc.rust-lang.org/edition-guide/rust-2021/IntoIterator-for-arrays.html) means something new in the 2021 edition, and a crate of an older edition keeps the old meaning | Known when the call is compiled. Through `call` or `bind` the search asks who called, and only after a miss | The answer changes exactly where the checks are on. A position keeps no reference alive | **Chosen.** |
| A type argument asks for it, as in `users.indexOf.<uint32>(u)`. Without one, a miss stays -1 | The call shows what a miss gives. A program that doesn't ask isn't protected | Rust's [`parse::<u32>()`](https://doc.rust-lang.org/std/primitive.str.html#method.parse) names the wanted type at the call | As chosen | The call carries the type, so it means the same everywhere. It can be added later, for a position in another type | Rejected, as runner-up. |
| The whole file decides, from its first type on | A plain helper changes together with the rest of its file | Python's [`from __future__ import division`](https://peps.python.org/pep-0238/) changes `/` in a whole module | As chosen | No check is on in a plain function, so an old test there goes wrong without a message | Rejected. |
| The array decides, for every caller | The same in new code | Swift's own arrays give an Optional from [`firstIndex(of:)`](<https://developer.apple.com/documentation/swift/array/firstindex(of:)>), and `NSArray` keeps `NSNotFound`. Julia kept the name when `findfirst` went from 0 to `nothing`, and [people wrapped it to get the 0 back](https://discourse.julialang.org/t/the-new-output-of-findfirst-is-dangerous/9131) | As chosen | Goes wrong without a message in plain helpers, and for the owner of an array that typed code adopted in place | Rejected. |
| The array decides, in typed code only | What a miss gives depends on how the array was made, and a String still gives -1 | None found | As chosen | The checker can take a plain array for a typed one, and promise `undefined` where the call gives -1 | Rejected. |
| The checker decides, where it knows the type | As chosen, until a type gets lost | None found | None | The answer depends on what the checker can prove | Rejected. |
| The wanted type decides, as in `const i: uint32 \| undefined = users.indexOf(u)` | Reads well in a declaration. In `show(users.indexOf(u))` the call doesn't show it | Rust's `parse` can take the type from the destination too | As chosen | `number \| undefined` has to keep -1, because every optional parameter has that type | Rejected. |
| -1 stays, and the type shows it: `index \| -1` | Refuses `users[users.indexOf(u)]`, and every `xs.splice(xs.indexOf(v), 1)` with it | None found. TypeScript's result is `number` | None | After `+ 1` the -1 can't be seen anymore | Rejected. |
| A new name, such as `position` | Two names for one thing, and people type `indexOf` first | Rust and Swift. [ReScript](https://rescript-lang.org/docs/manual/latest/api/core/array) has `indexOfOpt` beside `indexOf` | As chosen | A new member of `Array.prototype` can clash with one that a page has added | Rejected. |
| A miss throws | Every ordinary miss needs a `try` | Python's `list.index`. Its `str.find` gives -1 | None | Loud, but a miss is often no mistake | Rejected. |
| The length stands for a miss | `slice(0, i)` then works | C++ gives the end iterator | None | The length is a valid place to insert at, so a forgotten test adds an element | Rejected. |
| A tagged result, such as an `Option` | Every use has to unwrap it. `??` and `?.` don't work on it | Rust, Swift, Zig, Haskell | An object for each call, unless the engine removes it | A position is never `undefined`, so a tag adds nothing here. The library already uses `undefined` for `find` and `at` | Rejected. |
