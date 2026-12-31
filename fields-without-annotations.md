# Fields without an annotation

```js
class Loader {
  #cache = null;
  #hits = 0;
  label = 'loader';

  get(): any {
    if (this.#cache) { this.#hits += 1; return this.#cache; }
    this.#cache = {};
    return this.#cache;
  }
}
```

A class can type some of its fields and leave others as they are, and a plain class often stands in a file whose functions are typed. A field without an annotation has no declared type, as a `let` without one has none. Every value can be stored to it, and no store is checked or converted.

A read still has a type, the one that the initializer has: `this.#hits` is a `number` and `this.label` a `string`, so `const n: uint8 = this.label` is refused before the program runs and an editor can complete `this.label.`. That type says what the field starts with. It is not proof of what the field holds, because a store may have put something else there. Three things follow:

- No test of the field is dead code. `if (this.#cache)` above is the usual way to fill a field on its first use, although the initializer is `null`.
- A test or a store says more than the initializer does. After `this.label = 5` the field is a `number`, and in the branch of `if (typeof this.label === 'number')` too.
- What takes the value takes it as it is. A `const`, a name in a pattern, a loop variable and the inferred result of a function have a type that is enforced, so they take only what is [proved](narrowing-strengths.md). `label() { return this.x; }` returns a stored `5` as `5`, whatever `x` started with.

An initializer of `null` or `undefined` says that the value comes later and nothing about it, so such a field reads as `any`. A `readonly` field that no constructor stores to keeps its first value and is typed by it for good.

A class satisfies an interface with such a field if the value of the initializer fits. `class Row implements Named { name = 'x'; }` is fine for `name: string` and for `name: string | null`, since the field takes the `null` that the interface lets others store. It is an error for `name: uint8`.

## What does the initializer say about the field?

| Must hold | A type for reads, and no proof | The declared type of the field | Nothing | The union of every store in the class |
| --- | --- | --- | --- | --- |
| `#cache = null` can be tested and filled later | Yes | No | Yes | Yes |
| A plain class works as before when a function beside it gets a type | Yes | No | Yes | No |
| `const n: uint8 = this.label` is refused early | Yes | Yes | No | Yes |
| `this.label.` completes in an editor | Yes | Yes | No | Yes |
| `class Row implements Named { name = null; }` works for `name: string \| null` | Yes | No | Yes | Only with a store of a string |
| A value stored from outside the class is neither refused nor converted | Yes | No | Yes | No |
| The rule for stores is the one for `let` | Yes | No | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **It types reads until a test or a store says more, and proves nothing** | Mistakes with the usual value are found early, and patterns that fill a field later work | No language found that types a read and leaves the store open. TypeScript reads an initial `null` as [`any`](https://www.typescriptlang.org/docs/handbook/type-checking-javascript-files.html) in a JavaScript file | An ordinary property. A typed place that takes the value checks it, as it would for `any` | Sound: every typed place that takes a read has its check. Holding the value keeps no reference alive | **Chosen.** |
| It is the field's declared type, which stores are checked against | A useful default for `count = 0`. `#cache = null` can never hold anything else | TypeScript, Kotlin and Swift. Rust asks for the type of every field | A typed slot, with a check at each store | Sound, but it refuses stores that run today, and an annotation elsewhere in the file turns it on | Rejected. Writing `count: uint32 = 0` asks for it. |
| It says nothing, and the field is `any` | No help for the most common fields | `let` without an annotation, here | The same as the first | Sound | Rejected, as runner-up. |
| The union of the initializer and all stores in the class | `x = 0; reset() { this.x = 'none'; }` reads as `number \| string` everywhere, so most uses need a test | TypeScript, for a property that only the methods of a JavaScript class assign | The same as the first | A store from outside the class makes it wrong | Rejected. |
