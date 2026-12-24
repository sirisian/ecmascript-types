# Hooks a class never declares

An instance of a typed class is sealed. A member no class of its chain declares cannot be added to it later, and `v.normalize()` is refused for that reason. The language calls members too. `for (const e of v)` calls `v[Symbol.iterator]()`, and `using r = v` calls `v[Symbol.dispose]()`. The same fact refuses those.

```js
value class Vec { x: float32 = 0; y: float32 = 0; }

function f(v: Vec): void {
  const [x, y] = v;                     // TypeError: a value of "Vec" is not iterable
  for (const e of v) {}                 // TypeError
  const copy = [...v];                  // TypeError
  using r = v;                          // TypeError: "Vec" declares no [Symbol.dispose] method
  v[Symbol.iterator]();                 // TypeError: not a member of "Vec"
}
```

The first line is the slip this is for. A class of coordinates looks like a tuple, and the pattern that reads it is `{ x, y }`, which the message gives.

## Which consumer needs which hook

| Consumer | Hook | Also satisfied by |
| --- | --- | --- |
| `for`-`of`, an array spread, `yield*` | `Symbol.iterator` | Nothing |
| An array pattern in a declaration, an assignment or a parameter | `Symbol.iterator` | A conversion to a tuple type that a class of the chain declares |
| `for await`, `yield*` in an async generator | `Symbol.asyncIterator` | `Symbol.iterator` |
| The source of a typed array or a keyed collection | `Symbol.iterator` | Nothing. A nullish seed asks for none |
| `using` | `Symbol.dispose` | Nothing. A nullish resource asks for none |
| `await using` | `Symbol.asyncDispose` | `Symbol.dispose` |
| `v[Symbol.iterator]()`, written out | The member itself | `v[Symbol.iterator]?.()`, which tests first |

A union follows its consumer. Iteration and disposal are refused where every alternative fails, and a written call where any alternative lacks the member.

`g(...v)` spreads a value with no iterator by the names of its members, and a `match` clause with an array pattern does not match one. Neither is a failure, so neither is refused.

### Which receivers are judged?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The receivers a member call is judged for** | `v.next()` and `for (const e of v)` get one answer for one reason. | Rust E0277 refuses `for e in v` for a type that is no iterator. TypeScript 2488 refuses the pattern, the loop and the spread. | A lookup in the member lists the checker has built. Accepted programs run as before. | One set of receivers and one set of exclusions. | **Chosen.** |
| Only receivers whose exact class is known | A parameter of an open class is never judged, and that is where the slip is written. | None found. | The same lookup. | The member-call rule considered this and rejected it for that reason. | Rejected. |
| The chosen receivers, functions, and built-in instances such as a `Promise` | Also catches `for (const x of promise)`. | TypeScript. | The same lookup. | A program may add `Symbol.iterator` to `Promise.prototype`. | Rejected. |
| The chosen receivers, interfaces and object types | Refuses every shape that does not mention the hook. | TypeScript. | The same lookup. | A shape says what a value has and not what it lacks. | Rejected. |

Three kinds of working program are refused, the ones the member-call rule already refuses, and the remedies are the same.

- A subclass declares the hook and the receiver is typed as the base. Narrow it with `is`, declare the hook abstract in the base, or type the parameter `Iterable.<T>`.
- A written call stands behind a separate test of the member. Write `v[Symbol.iterator]?.()`.
- The program adds the hook to `Object.prototype`. Use a receiver of type `any`.

A class with an instance member under a computed name the checker cannot establish is left alone for every key, since that member may be the one asked for.

### Which consumers are judged?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| The written call only | `v[Symbol.iterator]()` is refused and `[...v]` is not. | None found. | One fact gets two answers. | Rejected. |
| **Each consumer where an absent hook always throws, with that consumer's own fallbacks** | A program is refused where it would fail, and nowhere else. | TypeScript refuses every one of them. Rust judges all iteration by one trait, `IntoIterator`. | Keeps the tuple conversion, the synchronous fallback of `for await`, and the optional call. | **Chosen.** |
| Every construct that looks a hook up | Also refuses `g(...v)` and a `match` clause with an array pattern, which run. | None found. | Contradicts the named spread. A clause that does not match has not failed. | Rejected. |

See [class behavior](README.md#class-value-type-and-reference-type-behavior) for the rule on a written call.
