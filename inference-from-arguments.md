# Inference from arguments

A call of a generic function finds its type arguments from what it passes. That has to work for the types that programs use: values that may be missing, results that are one of two shapes, classes that fit an interface, maps, literals, and callbacks.

```js
function need<T: type>(x: T | null | undefined): T {
  if (x == null) throw new Error('missing');
  return x;
}
const ages = new Map.<string, uint8>([['ann', 41]]);
need(ages.get('ann'));        // T is uint8

type Result<T: type, E: type> = { ok: true, value: T } | { ok: false, error: E };
function unwrap<T: type, E: type>(r: Result.<T, E>): T {
  if (r.ok) return r.value;
  throw r.error;
}

interface Named<T: type> { name: T; }
function nameOf<T: type>(x: Named.<T>): T { return x.name; }
class User { name: string = 'ann'; age: uint8 = 41; }
nameOf(new User());           // T is string

function map<T: type, U: type>(xs: [].<T>, f: (x: T) => U): [].<U> { return xs.map(f); }
const users: [].<User> = [new User()];
map(users, (u) => u.age);     // T is User and U is uint8

function first<T: type>(xs: [].<T>): T { return xs[0]; }
const names: [].<string> = ['ann', 'bo'];
const n: string | null = first(names);       // T is string
const k: uint8 | null = first([1, 2]);       // T is uint8

function getOr<K: type, V: type>(m: Map.<K, V>, key: K, other: V): V { return m.get(key) ?? other; }
getOr(ages, 'ann', 0);        // V is uint8, and so is the 0
```

The checker and the run time bind the same types.

## What does the `null` of an argument say of `T | null`?

| Must hold | Nothing, since both have it | It belongs to `T` | The author says so, `T extends object \| string` |
| --- | --- | --- | --- |
| The result of `need` can be used | Yes | No, it may still be `null` | Yes |
| `need(null)` has a type | `null`, since nothing else supplies `T` | `null` | A type error |
| `T \| string` works like `T \| null` | Yes | No | No |
| A value that `T` doesn't admit is never typed as one | Yes, the formal has the `null` | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **What both have says nothing of `T`** | `need`, `orElse` and `present` read as they do in other languages | TypeScript infers so. An `Option<String>` passed for an `Option<T>` gives `String` in Rust, as a `String?` does for a `T?` in Swift and Kotlin | None. It is decided once for a call | What is set aside is an alternative of the formal, so the argument still fits it | **Chosen.** |
| It belongs to `T` | `need(x).length` is refused, and so is every other helper for missing values | None found | The same | Sound, and of no use | Rejected. |
| The author says so with a constraint | Each helper carries a constraint that lists what isn't missing | Kotlin's `T : Any` keeps `null` out of `T` and isn't needed for this | The same | Sound | Rejected. |

Each other alternative of the argument goes to the one that it fits. So a `Result.<string, uint8>` gives `unwrap` both of its types, and a `[].<uint8>` for `x: T | [].<T>` gives `uint8`.

## What does a literal supply?

The bound `object` leaves the properties of a fresh argument available to inference. In this call the editor can offer `"name"` as the key. The empty list of required properties on the bound would yield `never` if substituted for the argument. A constraint that actually requires properties still checks them.

<!-- run -->
```js
function prop<T: type extends object, K: type extends keyof T>(o: T, k: K): T[K] {
  return o[k];
}
if (prop({ name: 'Ann' }, 'name') !== 'Ann') throw Error();
```

```js
interface Item<T: type> { value: T; tags: [].<T>; }
function valueOf<T: type>(item: Item.<T>): T { return item.value; }
valueOf({ value: 'ann', tags: [] });      // T is string

function toMap<K: type, V: type>(entries: [].<[K, V]>): Map.<K, V> { return new Map(entries); }
toMap([['ann', 41], ['bo', 36]]);         // K is string and V is number

function indexBy<T: type, K: type>(o: { items: [].<T>, key: (x: T) => K }): Map.<K, T> {
  return new Map(o.items.map((x) => [o.key(x), x]));
}
indexBy({ items: users, key: (u) => u.name });   // u is a User, and K is string
```

An empty array has no element type, and neither has what plain code returns. An array literal can become an array or a tuple.

| Must hold | Each part of it supplies what it would alone | Its type as a whole | Its type, with `any` for what is unknown |
| --- | --- | --- | --- |
| `valueOf({ value: 'ann', tags: [] })` gives a String | Yes | No, the literal has no type, and `'ann'` was refused | Yes |
| `valueOf({ tags: [], value: 'ann' })` gives the same | Yes | No | Only if `any` counts for nothing in each order |
| `toMap([['ann', 41]])` fits a `Map.<string, number>` | Yes | No, both parameters were `number \| string` | No |
| The callback of `indexBy` is checked | Yes | No | No, `u` is `any` |
| `f({ kind: 'a' })` binds a `K extends 'a' \| 'b'` | Yes | No, `kind` is a String | No |
| What is passed is still checked | Yes, against the types that the call binds | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Each part supplies what it would alone** | A literal works as its parts do | Rust, Swift and TypeScript type the parts of a literal against those of the parameter. `("ann", 41)` gives a Rust `(T, U)` two types | None where the checker sees the call. Otherwise the run time reads the elements of an array that it would convert next | The bound types are the ones that the parts are converted to | **Chosen.** |
| Its type as a whole | One empty array makes a call an error, or takes the types from it | None found | None | Sound, and refuses what fits | Rejected: what it was. |
| Its type, with `any` for what is unknown | Tuples and callbacks need annotations | None found | None | An `any` can hide a type that is known | Rejected. |

A parameter that names values, as `K extends 'a' | 'b'` or `N: uint32` do, keeps the literal that is written. Any other takes the type of the part, so that a `T` found from `{ value: 'ann' }` is `string`.

Beside a value for the same parameter, a literal is of the type of that value, if this type can hold it. It is the rule for [numbers beside the values that they replace](numbers-beside-values.md):

```js
function same<T: type>(a: T, b: T): boolean { return a === b; }
function clamp<T: type>(x: T, low: T, high: T): T { return x < low ? low : x > high ? high : x; }

function check(level: uint8, rate: float32): void {
  same(level, 3);             // T is uint8, so this compares two of them
  clamp(rate, 0, 1);          // T is float32
  same(level, 300);           // T is uint8 | number. No uint8 is 300
}
```

The `T` of the first call was `uint8 | number`, and `same(level, 3)` was false for a level of 3.

A construction binds in the same way: `new Pair(['ann', 41])` is a `Pair.<string, number>` for a `constructor(p: [T, U])`. What counts is the type of the expression, whatever value it has. For an `x: Shape`, `new Box(x)` is a `Box.<Shape>`, also when `x` is a `Circle`, and it can hold another shape later. Where the type of an argument isn't known, as for an `any`, the run time reads it from the value. A `null` or an `undefined` that it finds there says nothing, and the parameter is `any`. Only a parameter that nothing can supply is an error.

## What if a value and a container supply one parameter?

```js
function add<T: type>(list: [].<T>, item: T): void { list.push(item); }

function fill(notes: [].<string | null>, rates: [].<float32>): void {
  add(notes, 'paid');         // T is string | null
  add(rates, 1);              // T is float32, and so is the 1
  // add(notes, 5);           // StaticTypeError: 5 is no string | null
}
```

`'paid'` is a String, and `notes` is no `[].<string>`. An array, a map or an object that has a type can't become one of another type, while a value fits each type that is wider than its own.

| Must hold | The value, and the container where that doesn't fit | The value alone | The container | Both, joined | Whichever comes first | The caller writes it |
| --- | --- | --- | --- | --- | --- | --- |
| `add(notes, 'paid')` and `add(rates, 1)` are accepted | Yes | No, the array was refused | Yes | No, `rates` is no `[].<float32 \| number>` | Only with the array first | With `add.<float32>` |
| The mistake in `add(notes, 5)` is reported at the 5 | Yes | No, at `notes` | Yes | No, at `notes` | Only with the array first | Yes |
| `const s: string = tap('ann', (x: string \| null) => {})` for a `tap` that gives its value back | Yes | Yes | No, it gives a `string \| null` | No | Only with the value first | Yes |
| `has(ids, maybe)` for `ids: Iterable.<uint32>` and `maybe: uint32 \| null` | Yes, `T` is `uint32 \| null` | Yes | No | Yes | Only with the value first | Yes |
| `item: T, list: [].<T>` binds as `list: [].<T>, item: T` does | Yes | Yes | Yes | Yes | No | Yes |
| No type comes about that no argument has | Yes | Yes | Yes | No | Yes | Yes |
| A call that was accepted before keeps its types | Yes | Yes | No | No | No | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The value binds the parameter. Where a container doesn't fit that, and its type fits every argument, the container does** | Helpers for lists, maps and stores can be written and called, and a wrong value is what is reported | In Rust the `f32` of a `Vec<f32>` is the only `T` there is, and a literal takes it. C# has [exact and lower bounds](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/expressions#1263-type-inference) for the same two roles. Kotlin and Swift accept these calls as well | None. It is decided once for a call | It only accepts calls that were refused, with a type that each argument has. A reference still fixes the type of its location first | **Chosen.** |
| The value alone | A generic `add` is of no use for an array of a union or of sized numbers | None found | None | Sound | Rejected: what it was. |
| The container always | A callback that takes more than it is given makes a result wider | C# for the parameters that a lambda declares | None | Sound | Rejected. |
| Both, joined | An error names a type that is nowhere in the program | TypeScript looks for one of the candidates that the others fit, and doesn't join them | More union types | Sound, and refuses nearly every such call | Rejected. |
| Whichever comes first | The order of the parameters decides | Rust checks the arguments in their order, so a coercion only helps from the second on | None | Sound | Rejected. |
| The caller writes it | A type argument for most calls of such helpers | None found as a rule | None | Sound | Rejected. |

A container is what has the parameter within its type: an array, a window, an iterable, a map, a promise, an instance of a generic class, an object with such a member, or a callback that declares the types of its parameters. So `on(5, (id: uint8) => {})` binds a `T` to `uint8`. An array literal has no type of its own, and takes its elements at the type that the call binds. A [Composite key](dependent-overload-inputs.md) stays apart: it is made or tested at the type of the value beside it.

A `null` or an `undefined` says nothing of the values that aren't missing. So beside a container that has it among others, it is the container that binds the parameter: in `fold(list, (best: uint32 | null, x) => best === null || x > best ? x : best, null)` the accumulator is a `uint32 | null`.

The run time does the same with what it finds: an array, a map, a set and an instance of a generic class know their types. A promise, a tuple and an object of a structural type don't, so a caller without types has to write the type argument for those.

## What does an argument of a rest parameter supply?

```js
function list<T: type>(...items: [].<T>): [].<T> { return items; }
function push<T: type>(to: [].<T>, ...items: [].<T>): void { to.push(...items); }

function collect(bytes: [].<uint8>, rates: [].<float32>, level: uint8): void {
  list(bytes)[0].length;      // T is [].<uint8>
  list(1, 2).push(3);         // T is number
  list(level, 'none');        // T is uint8 | string
  push(rates, 1, 2);          // T is float32
}
```

| Must hold | What it would for an `item: T` | The array of them | The first one alone |
| --- | --- | --- | --- |
| `list(bytes)[0]` is a `[].<uint8>` | Yes | Yes | It was taken for a `uint8` |
| `list(1, 2)` takes a 3 | Yes | No, `T` was `1 \| 2` | Yes |
| `list(level, 'none')` binds as `pair(level, 'none')` does for two parameters | Yes | Yes | No |
| `push(rates, 1, 2)` is accepted as `add(rates, 1)` is | Yes | No, `T` was `float32 \| 1 \| 2` | Yes |
| A callback in the rest is given its types | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Each argument supplies what it would for a parameter of the element type** | One rule for a parameter and for any number of them | C# reads an argument for a `params T[]` against `T`, and TypeScript one for a `...items: T[]`. Rust has no such parameters, and the elements of a `vec![1, 2]` have one type | None. It is decided once for a call | Each element is checked against the type that the call binds | **Chosen.** |
| The array that they make supplies its type | A call with literals gets a type that takes only those | None found | More union types | Sound, and refuses what fits | Rejected: what it was. |
| The first one decides | The order of the arguments matters | None found | None | Sound only if the others are checked | Rejected. |

A tuple gives each position its own type, so `pair('a', 5)` gives both types of a `...parts: [T, U]`. A pack `...parts: Ts` still collects the types of all of them.

## What if the type of an argument isn't known?

```js
function pick<T: type>(first: boolean, a: T, b: T): T { return first ? a : b; }

function plain(v) {
  return pick(true, v, null); // what v holds, whatever it is
}
plain(5);                     // 5

function typed(v: any, level: uint8): uint8 {
  return pick(true, v, level); // T is uint8, and v is checked against it
}
```

The literal of an array or an object is a literal here, and so is a constant made of one: for `wrap<T: type>(a: T, more: [].<T>)`, the call `wrap(v, [1, 2])` takes a `v` of any numeric type. A `bytes: [].<uint8>` has a type, so `add(bytes, v)` checks that `v` is a `uint8`.

What a call or a construction gives has `any` in the place of what isn't known. For `chunks<T: type>(xs: [].<T>, size: uint32): Map.<uint32, [].<T>>` and a `rows: any`, `const r = chunks(rows, 2)` is a `Map.<uint32, [].<any>>` to the checker, and the constant takes the `Map.<uint32, [].<Row>>` that it gets: such an `any` is no type that a program wrote, so nothing is compared with it. A callback in such a call has the result that its body gives, and that is checked when it returns. A constraint that is worked out from such a type, as in `K: type extends keysOf(T)`, is worked out by the call.

| Must hold | A literal leaves it to the call, a type doesn't | What is known decides | The call decides |
| --- | --- | --- | --- |
| `plain(5)` gives 5 | Yes | No, 5 was refused as no `null` | Yes |
| `pick(true, v, 'none')` gives each `v` back as it is | Yes | No, a 5 came back as `'5'` | Yes |
| `add(v, 1)` takes each `v` that is an array of numbers | Yes | No, a `[].<float32>` was refused | Yes |
| `typed` has a result with a type | Yes | Yes | No |
| `wrap(v, [1, 2])` takes a `v` that is a `uint8` | Yes | No, `T` was `number` | Yes |
| Plain code is never converted to the type of another argument | Yes, the call decides there | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Beside a literal the call decides. Beside a value with a type, that is the type, except in plain code** | A generic function can be called from plain code. In typed code an `any` is converted where it meets a type, as everywhere | Rust has no such values | A call from plain code reads the types of its values, as it does without any type | The value is checked against the type that is bound, whoever binds it | **Chosen.** |
| What is known decides | A literal says what an unknown value has to be | None found | None | Sound, and converts or refuses good values | Rejected: what it was. |
| The call decides | An `any` takes the type from the result, so a misuse shows late | C# binds a call with a `dynamic` argument when it runs. In TypeScript the result is `any` | A check for each use of the result | Sound | Rejected for typed code. |

## When is a callback read?

In `map(users, (u) => u.age)` the parameter `u` has no type of its own.

| Must hold | After the other arguments | In the order written | With its parameters unknown |
| --- | --- | --- | --- |
| `u.age` completes and is checked | Yes | Only where `users` comes first | No |
| `U` is found from the result | Yes | Only where `users` comes first | `any` |
| A callback gives the next one its types, as in `pipe(user, (u) => u.name, (s) => s.length)` | Yes | Yes | No |
| Evaluation keeps its order | Yes, reading a function runs nothing | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **After the other arguments, then from left to right** | Where the callback stands doesn't matter | Rust checks the arguments that aren't closures first. TypeScript and C# also infer from callbacks last | None. The call runs as before | The callback is checked against the types that the call binds | **Chosen.** |
| In the order written | `later((u) => u.age, user)` needs an annotation | None found | The same | The same | Rejected. |
| With its parameters unknown | No completion, and `U` is `any` | None found | A check for each value | Sound, since `any` is checked where it is used | Rejected. |

What the body of a callback returns is the last thing that a call asks for:

```js
function make<K: type, V: type>(m: Map.<K, V>, key: K, create: (key: K) => V): V {
  const value = create(key);
  m.set(key, value);
  return value;
}
make(ages, 'bo', () => 0);              // V is uint8 from the map, and the 0 is one
// make(ages, 'bo', () => 'none');      // StaticTypeError: 'none' is no uint8

function fold<T: type, U: type>(list: [].<T>, step: (sum: U, x: T) => U, first: U): U {
  let sum = first;
  for (const x of list) sum = step(sum, x);
  return sum;
}
const sizes: [].<uint8> = [200, 100];
fold(sizes, (sum: uint32, x) => sum + uint32(x), 0);     // U is uint32
```

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **A body binds what nothing else does. A type that the callback writes, of a parameter or of its result, is evidence like that of any argument** | The number that a callback returns takes the type of the map, and a wrong result is reported where it is returned | Rust checks the body of a closure against what the other arguments say, and an integer literal takes that type | None. It is decided once for a call | The body is checked against the type that the call binds | **Chosen.** |
| A body says as much as an argument | `() => 0` made `V` a `uint8 \| number`, which is nowhere in the program, and the map was refused | None found | None | Sound | Rejected: what it was. |
| Only a written result counts | `map(users, (u) => u.age)` needs an annotation | Java, for a method reference with overloads | None | Sound | Rejected. |

## What does a generic function supply?

```js
function apply<T: type, U: type>(list: [].<T>, f: (x: T) => U): U { return f(list[0]); }
function same<T: type>(x: T): T { return x; }
function boxed<T: type>(x: T): [].<T> { return [x]; }

function run(bytes: [].<uint8>): void {
  const a: uint8 = apply(bytes, same);          // U is uint8
  const b: [].<uint8> = apply(bytes, boxed);    // U is [].<uint8>
  // const c: string = apply(bytes, same);      // StaticTypeError
}
```

`same` doesn't say of what type its `x` is. It takes the type that it gets, so what it gives here follows from `bytes`.

| Must hold | At the types that it gets | Its own parameters count as types | It supplies nothing |
| --- | --- | --- | --- |
| `apply(bytes, same)` is accepted, and gives a `uint8` | Yes | No, `T` was the `uint8 \| T` of both functions | With `apply.<uint8, uint8>` |
| The name of a type parameter doesn't matter | Yes | No | Yes |
| `pipe(level, boxed, head)` passes each result on | Yes | No | No |
| A constraint of the function is checked where it is passed | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **It is the application of itself at the types that the call gives its parameters, and supplies its result with those** | Small helpers can be passed as they are | In Rust each mention of a generic function has type arguments of its own, which the call decides, as in `.map(Some)`. C# [infers the result of a method group](https://learn.microsoft.com/en-us/archive/blogs/ericlippert/c-3-0-return-type-inference-does-not-work-on-method-groups) once the types of its parameters are known | None. It is decided once for a call | The function is checked at the type that the call binds, as `const f: (x: uint8) => uint8 = same` is | **Chosen.** |
| Its own type parameters are types like others | Such a call was refused, or threw when it ran | None found | None | Wrong: they mean nothing outside the function | Rejected: what it was. |
| It supplies nothing | `apply(bytes, (x) => same(x))`, or two type arguments | None found | One more call for the arrow | Sound | Rejected. |
| The result of the call becomes generic too | `compose(boxed, boxed)` could be used for every type | [TypeScript](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-4.html#higher-order-type-inference-from-generic-functions), for a call that gives a function | None there, since its types are gone when the program runs | The function that `compose` makes has one type when it runs, and here a type can be read | Rejected. |

Where nothing says what the function gets, as in `compose(boxed, boxed)`, that is `any` like for any other parameter.

## What if the position of a call wants another type than its arguments give?

A declared result `Box.<T>` has the same family as the only present alternative of `Box.<uint8> | null`. This lets the position suggest `uint8` for `T`. Neither `null` nor `undefined` constructs a box. A direct `T` can itself include those values and keeps the full destination. Two specializations of the same family leave the choice open for both calls and constructions. Write the type argument to choose one.

<!-- run -->
```js
class Box<T: type> {
  value: T;
  constructor(value: T) { this.value = value; }
}
function box<T: type>(v: T): Box.<T> { return new Box.<T>(v); }
const found: Box.<uint8> | null = box(1);
if (String(found is Box.<uint8>) !== "true") throw Error();
```

`const n: string | null = first(names)` wants a `string | null`, and `names` is a `[].<string>`.

| Must hold | The position proposes, and an argument can contradict it | The position decides | The arguments decide |
| --- | --- | --- | --- |
| `const n: string \| null = first(names)` | Yes, `T` is `string` | No, a `[].<string>` is no `[].<string \| null>` | Yes |
| `const k: uint8 = first([1, 2])` | Yes, the literals take `uint8` | Yes | No, they are Numbers |
| `const b: [].<string \| null> = [].concat(first(names))` keeps the type of its position | Yes | Yes | Yes |
| `const l: [].<string \| null> = wrap('ann')`, for a `wrap` that gives a `[].<T>` | Yes, `T` is `string \| null` | Yes | No, `[].<string>` doesn't fit |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The position proposes, and an argument can contradict it** | Each of the four calls works | Rust takes the expected type as a hint for the arguments. Swift solves both together | None. It is decided once for a call | The result is checked against the position in any case | **Chosen.** |
| The position decides | An annotation that allows `null` breaks a call | It is the rule for `new Box(1)`, whose result has no other type | The same | Sound | Rejected. |
| The arguments decide | Numeric literals need a conversion at each call | TypeScript, which has one numeric type | The same | Sound | Rejected. |

## Is a type found through the members of an interface?

`nameOf(new User())` passes a class that has a `name` and doesn't declare `Named`.

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Yes, as the value is accepted for its members** | What can be passed can be inferred | TypeScript, and [Go since 1.21](https://go.dev/doc/go1.21#language) for the methods of an interface | None. It is decided once for a call | The same members decide whether the argument fits | **Chosen.** |
| Only through a declaration | `nameOf.<string>(new User())` for the same call | Rust, where a type fits a trait only by declaring it | The same | Sound | Rejected here, where a type fits without declaring it. |
| By the position of the type arguments | `Pair.<uint8, string>` for a `Named.<T>` would give the `uint8` of an unrelated parameter | None found | The same | Wrong. The checker then takes a String for a `uint8` | Rejected. |

An index signature takes the type of the properties that it covers, and an iterable what it iterates, so a `Map.<string, uint8>` gives an `Iterable.<T>` the pair `[string, uint8]`.

## What is checked where nothing supplies a parameter?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Everything else, with `any` for the parameter** | `map(5, f)` is an error where it is written, and `map([], f)` can be called | TypeScript, with `unknown` for the parameter | None | It is what the run time checks | **Chosen.** |
| Nothing until the call runs | The error shows when the program runs | None found | The same | Sound | Rejected. |
| The call is refused | `map([], f)` needs a type argument | Rust and Swift ask for an annotation | The same | Sound | Rejected. An empty array is common, and its elements are checked where they are used. |
