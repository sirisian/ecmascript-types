# What a construction gives

A constructor can return an object of its own, and `new` then gives that object. Two idioms use this. A singleton returns the instance that it made earlier, and a class with a proxy returns `new Proxy(this, handler)`. Both still give an instance of the class. A wrapper that returns its argument doesn't.

```js
class Wrapper { constructor(o) { return o; } }
const w = new Wrapper({ v: 1 });    // the object literal, not a Wrapper
w.v;                                // 1

class Config {
  static #one = null;
  constructor() {
    if (Config.#one) { return Config.#one; }
    Config.#one = this;
  }
  get(key: string): string { return key; }
}
const c = new Config();             // a Config
const port: uint8 = c.get('port');  // TypeError before the program runs
```

The type of `new C()` is the union of what can come out. The class is part of it if some path through the constructor returns nothing, or an instance: `this`, a value that is no object, a construction of the same class, a proxy of an instance, or a private field or variable that nothing but instances is ever stored to. Every other returned expression adds its type. If that type isn't known, as for the untyped parameter of `Wrapper`, nothing is known of the construction either, and `w` is `any`.

A class that extends another one adds what the constructor of its base can return. A base that only a call at run time supplies, as in `extends mix(Base)`, can return anything, unless the class has checked code of its own. A typed class has no such question, because its constructor may only `return this`.

A typed place still checks what it is given: `const w: Wrapper = new Wrapper({ v: 1 })` throws a TypeError.

## What type does `new C()` have if a constructor can return something else?

| Must hold | The class | Unknown | The class, checked at the `new` | The class and what the constructor returns |
| --- | --- | --- | --- | --- |
| `const w = new Wrapper({ v: 1 })` runs | No | Yes | No | Yes |
| A singleton and a proxy complete as their class | Yes | No | Yes | Yes |
| A wrong use of a returned object with a known type is refused early | No | No | No | Yes |
| `const w: Wrapper = new Wrapper(o)` throws for a foreign object | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The union of the class and the other objects that its constructors can return** | Singletons and proxies stay their class, and `new Wrapper(o)` is as open as `o` | Rust has no constructors: `fn new() -> Self` says what it returns, and may return a `Result` or an `Arc` instead | None: decided while checking | Says what can come out, and nothing else. No reference changes its owner | **Chosen.** |
| The class | Completion is always there, and the program above throws where `w` is stored | TypeScript, which refuses a constructor whose returned value doesn't fit the class | A conversion at each store | Wrong for `Wrapper` | Rejected. |
| Unknown, for every class with such a constructor | A singleton loses all completion | None found | None | Sound | Rejected, as runner-up. |
| The class, and `new` throws for any other object | An error in the right place, for a program that is valid JavaScript | A typed class here, whose constructor returns only `this` | A test at each such `new` | Sound, but plain classes stop working | Rejected for a class without typed fields. |
