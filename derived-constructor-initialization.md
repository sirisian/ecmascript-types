# Derived constructors and `super()`

The constructor of a derived class has no `this` until `super()` makes one. Every mistake with that throws a ReferenceError, "`this` has not been initialized", at a `new` that can be far from the constructor and may take a particular argument to reach. In typed code the constructor itself is judged.

```js
class Shape { name: string = ''; }
class Circle extends Shape {
  radius: float32 = 0;
  constructor(radius: float32) {
    this.radius = radius;                    // TypeError: this is used before super()
    super();
  }
}
```

## What is refused

A constructor is refused if a path through it does one of these.

| The path | For example |
| --- | --- |
| Ends, or reaches `return;`, without having called `super()` | `if (c) super();` |
| Uses `this` or a `super` member before it has | `super(this.radius)`, or `constructor(r = this.radius)` |
| Calls `super()` where every path has called it already | `super(); super();` |

The paths are the ones that decide whether a function needs a `return` at its end. A `throw` ends one, and so does a call whose result is `never`. A `switch` over every enumerator has no path past it. The parameters come before the body, and a default may or may not be evaluated.

Four things are left alone.

- A constructor that calls `super()` in an arrow function, or that has a direct `eval`. Either can run at any time.
- A constructor that throws or never ends, which is how an abstract class is often written without `abstract`.
- A second call in a `catch`, as in `try { super(a); } catch { super(b); }`. The first may have failed.
- `return` with a value in a class that isn't typed, which hands back another object and needs no `this`.

A typed class's constructor may return only `this`. That rule now reaches a class typed by a field it inherits, wherever its base is known.

```js
class Square extends Shape {
  constructor() { super(); return {}; }      // SyntaxError: Square inherits name, so it is typed
}
```

## Questions

### How much has to be proved?

These nine constructors separate the directions. A bold cell is a wrong answer, either a constructor that fails and is accepted or one that works and is refused.

| Constructor | When it runs | Run time | Every path | Certain failures | Contains `super()` |
| --- | --- | --- | --- | --- | --- |
| `() { }` | Throws | **Accepts** | Refuses | Refuses | Refuses |
| `() { this.y = 3; super(); }` | Throws | **Accepts** | Refuses | Refuses | Refuses |
| `() { super(); super(); }` | Throws | **Accepts** | Refuses | Refuses | **Accepts** |
| `(n = this.y) { super(); }` | Throws without an argument | **Accepts** | Refuses | Refuses | Refuses |
| `(c) { if (c) super(); }` | Throws if `c` is false | **Accepts** | Refuses | **Accepts** | **Accepts** |
| `(c) { if (c) super(); this.y = 3; }` | Throws if `c` is false | **Accepts** | Refuses | **Accepts** | Refuses |
| `() { throw new Error('abstract'); }` | Throws on purpose | Accepts | Accepts | Accepts | **Refuses** |
| `() { const init = () => super(); init(); }` | Works | Accepts | Accepts | Accepts | **Refuses** |
| `(c) { if (c) super(); if (!c) super(); }` | Works | Accepts | **Refuses** | Accepts | Accepts |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Leave it to the run time | The error is at a `new`, far from the constructor. | Plain JavaScript. | Every `this` of a derived constructor keeps its check. | Leaves failures that are certain. | Rejected. |
| **Every path has to be right** | The message points at the path that misses the call. | Rust judges `let x;` this way, with E0381 for a use some path reaches first. Swift requires `super.init` on every path. | A constructor that is judged needs no check on `this`. | The analysis and the standard of the rule for a missing `return`. | **Chosen.** |
| Refuse certain failures only | Says nothing about `if (c) super();`. | None found. | Keeps the checks, since some accepted constructors still fail. | Asks for more proof than the rule for a missing `return` does. | Rejected. |
| Require a `super()` somewhere in the constructor | Refuses a constructor that only throws, and one that calls it from an arrow function. | TypeScript 2377 and 17009. | Keeps the checks. | Refuses programs that work and accepts ones that fail. | Rejected. |

The chosen direction is wrong about the last constructor, which has to be rewritten with an `else`. Rust refuses the same shape for `let x;`.

A field its constructor has to assign isn't judged by following the paths, because a method the constructor calls may assign it. Only the constructor's own text can call `super()`, so here the paths say everything.

### Which kind of error is it?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| A SyntaxError | Matches the rule for `return` beside it. | JavaScript, for `super()` in a class without `extends`. | Being typed code adds type errors only, and this rule depends on it. | Rejected. |
| **A TypeError in typed code** | Matches the rule for a field no constructor can reach. | TypeScript. Rust reports E0381 after type checking and not while parsing. | The scope of a rule about an existing form of the language. | **Chosen.** |

### Which classes are judged?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| Typed classes | Annotating a field changes whether a missing `super()` is reported. | None found. | Another class in typed code fails the same way. | Rejected. |
| **Every derived class whose constructor is typed code** | One rule for every constructor in the file. | TypeScript judges every derived class. Rust's E0381 covers a binding of any type. | A `return` of another object is handled path by path. | **Chosen.** |
| Those, and an untyped subclass of a typed class | Also reports `class D extends Shape { constructor() {} }`. | None found. | Code without types keeps what JavaScript does. | Rejected. |

See [derived constructors](README.md#derived-constructors) for the summary.
