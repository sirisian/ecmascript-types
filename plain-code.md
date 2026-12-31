# Code without types

A program that uses none of this proposal's syntax runs as it does today. Nothing in it is refused, checked or converted, whatever a checker can find out about it:

```js
(function () { })(30);                       // an argument that nobody takes
function f() { return 1; } f = null;
function* g() { return (yield) ? 1 : 2; }
function last() { const xs = ['a', 'b']; return xs.at(-1).length; }

const clock = (() => { const now = () => Date.now(); return { now }; })();
Date.now = () => 'noon';
clock.now();                                 // 'noon'
```

The other case is a plain function, script or module that uses typed code. What the typed code declares holds for it too, and a mistake is an error before the program runs:

```js
// use(x: uint8): void, first(): uint8 and class P { x: uint8 = 1; } are typed code.
use('a');                                    // StaticTypeError
const u = use; u(300);                       // the same function
[1].forEach(() => use('a'));
const p = new P(); p.x = 'a'; p.y = 1;       // the type of a field, and a member that P lacks
```

What this proposal adds to a form that JavaScript already has is a different matter. Plain code meets it when the line runs, as it meets a TypeError today:

```js
for (const x of first()) { }                 // TypeError when it runs: a uint8 is not iterable
first() + 300;                               // RangeError when it runs
if (first() === 'a') { }                     // false
(function () { })(first(), 2);               // fine
```

So two questions decide whether plain code is refused: is the rule about a declared type or about a name that this proposal adds, and does the construct use something that typed code declares? The checker answers the second one by following a value through plain code to where it comes from: a name to its initializer and to every store, an import to the exporting module, a member to its literal or class, a call to what the function returns, and a function that is passed on to the parameter that receives it. A type that it only worked out from plain code is not a declared one. Specification `sec-type-rule-applicability` lists the steps.

## Which rules reach plain code?

| Must hold | A gate on the rule and the type | A gate on the rule | Repairs, rule by rule | Checked code only | Whole files | A directive |
| --- | --- | --- | --- | --- | --- | --- |
| A script without new syntax runs as before | Yes | No, `f = null` is refused | Only where someone found it | Yes | Yes | Yes |
| A plain call that breaks a written type is refused early | Yes | Yes | Yes | No | No | No |
| What is added to an existing form stays silent in plain code | Yes | Yes | Only where someone found it | Yes | Yes | Yes |
| A plain function can stand beside a typed one in one file | Yes | Yes | Yes | Yes | No | No |
| A rule that is added later can't leak | Yes | No | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| **One gate for every rule. It asks for the family of the rule, and whether the types it uses come from checked code or from a name that this proposal adds** | Old programs load. A plain call that breaks a written type gets the same message as a typed one | Rust checks all code, but the new rules of an edition reach only a crate that opts in. TypeScript lists the checks that apply to JavaScript files | Work for the checker only | Holds for every rule by construction | **Chosen.** |
| The same gate, for the family alone | Assigning to a plain function `f` stays an error, about a contract that nobody wrote | None close | The same | Treats an inferred type as a declared one | Rejected. |
| Repair each rule that leaks | The programs found so far work, and a wrong guess about the others breaks a page | TypeScript keeps its list by hand | The same | The next rule can leak again | Rejected. |
| Every rule in checked code only | A plain file learns that it calls a typed function wrongly when it runs, and its editor shows nothing | TypeScript checks a `.js` file only when asked | The same | Loses the errors about declared types | Rejected. |
| Skip a source text without new syntax, and check all of the others | One annotation turns on errors in every other function of the file | Flow's `@flow` comment | Fast to decide | Adding a type breaks code that nobody touched | Rejected. |
| A directive such as `"use types"` | One more line in each file, and silence where it is forgotten | `"use strict"`, whose successors TC39 has avoided since | Fast to decide | Code is already classified by its syntax | Rejected. |

## Can plain code pass arguments by name?

`f(...options)` with an object that has no iterator throws a TypeError today. This proposal binds the object's properties to the parameters of those names, where a typed call or a typed function is involved:

```js
function area(w: uint32, h: uint32) { return w * h; }
function plain(w, h) { return w * h; }
const size = { h: 2, w: 3 };

area(...size);                               // 6, from any file
plain(...size);                              // TypeError in plain code, as today
Math.max(...{});                             // TypeError in plain code, as today
function typed(o: any) { return plain(...o); }
typed(size);                                 // 6: the call is in typed code
```

A plain call that spreads an object by mistake, say a parsed `{}` where a list was expected, keeps failing where it stands. And the parameter names of plain code are nobody's interface: a minifier shortens them, so a call that found them by name would break in the shipped file only.

| Must hold | Where the call, the function or its declared type is checked code | Everywhere | Where the call is checked code | Where the function is checked code | A second spread operator |
| --- | --- | --- | --- | --- | --- |
| A script without new syntax runs as before | Yes | No, `Math.max(...{})` is `-Infinity` | Yes | Yes | Yes |
| A typed function takes its arguments by name from any file | Yes | Yes | No, the plain line beside its declaration throws | Yes | No, plain code can't write it |
| Typed code can name the parameters of a function that has no types | Yes | Yes | Yes | No | Yes |
| Shortening the names in a plain file changes nothing inside it | Yes | No | Yes | Yes | Yes |
| An ordinary call pays nothing | Yes | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Where the call, the called function or the type it is called through is checked code** | An editor completes the names in `area(...{` in every file. A wrong guess about a plain function gives today's message | Kotlin refuses named arguments for Java functions, whose names are no part of their interface. Rust has no arguments by name, and a struct is the usual stand-in | Decided on the path that throws today, after the iterator is found missing | One rule with the rest of this page. A reference run is passed on as before, whatever the call | **Chosen.** |
| Everywhere | One rule to learn, but a wrong object passes silently in old code | PHP 8.1 unpacks string keys as names in every call | The same | Breaks the promise that code without new syntax runs as it does today | Rejected. |
| Where the call is checked code | The line under `function area(w: uint32, h: uint32)` throws until some type is added near it | None close | The same | The same call means two things by what else its file contains | Rejected. |
| Where the function is checked code | `plain(...o)` in a typed file needs an annotation in a file that may not be yours | Kotlin, for Java functions | The same | Loses a call that the typed file writes on purpose | Rejected. |
| A second spread operator, as in `f(**options)` | Nothing to guess, and one more operator to know. The spread that JavaScript programmers try first stays an error | Python and Ruby separate `*` and `**` | The same | Sound, but plain code gains nothing and `...{}` in a typed call needs a rule anyway | Rejected. |

## Which values give a function a result type?

An inferred result is enforced where the function returns, so this question is about what can throw. In checked code, evidence is what the program writes: an annotation, a conversion, the construction of one of its classes, and the result of anything that this proposal types. An operator, a read and a call pass it on. A `const` without an annotation follows the same list.

```js
function wrap() { return first(); }          // uint8, from first
function makeDog() { return new Dog(); }     // Dog
function sum(a: uint8) { return a + a; }     // uint8
function now() { return Date.now(); }        // nothing: as open as Date.now itself

const t = Date.now();
const s: string = t;                         // still an error: t is known to hold a number
```

The last two lines show the difference between the two uses of a type. `t` completes as a number, and a mistake with it is found early. Nothing is checked where `t` is initialized, so a test can install its own `Date.now` and no caller of it throws.

| Must hold | What the program writes | Annotations only | Everything the checker knows | Never enforce |
| --- | --- | --- | --- | --- |
| Replacing a built-in in a test breaks no caller | Yes | Yes | No | Yes |
| `const d = makeDog()` has the type `Dog` | Yes | No | Yes | Yes |
| There is one list, and a reader can apply it | Yes | Yes | No | Yes |
| A `const` and a result follow one rule | Yes | No | Yes | No |
| A result that the program relies on is checked | Yes | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **What the program writes, and what passes it on** | `makeDog()` completes. A function that returns `Date.now()` stays open | Rust asks for every result to be written, so nothing there is guessed. TypeScript infers all of them and enforces none | One check at a return that has evidence, none elsewhere | A built-in that can be replaced promises nothing. References are not affected: a result by reference is written `ref` | **Chosen.** |
| Annotations only | `makeDog()` completes nothing until someone annotates it | Rust, for functions | The fewest checks | Loses results that the program does declare, by its class | Rejected. |
| Everything the checker knows | The best completion. A mocked `Date.now` or `parseInt` throws in its caller, far from the mock | TypeScript, without the checks | A check at nearly every return | Turns a replacement that JavaScript allows into a TypeError | Rejected. |
| Infer for tools, and never enforce | The same completion, and a wrong value passes on unnoticed | TypeScript | None | A published type would be a claim that nothing verifies | Rejected. |

## What is a type parameter that plain code can't write?

`new Registry.<string>()` is new syntax, so a file without types can't write it. The values that such a file passes bind what they say. What is left takes any value, and a constraint still holds:

```js
// Registry<T: type>, Table<R: type extends { id: uint32 }> and Store<S: type>(s: S) are typed code of another file.
const r = new Registry();                    // Registry.<any>
r.add(5); r.add('a');
class Users extends Registry { }             // the same
new Table().add({});                         // TypeError: an id is required

const n = new Store(5);                      // Store.<number>
n.set('a');                                  // TypeError
const s = new Store(null);                   // Store.<any>: null doesn't say what comes later
s.set(5);

// fold<T: type, A: type>(xs: [].<T>, start: A, f: (acc: A, x: T) => A): A
fold([3, 5], null, (best, x) => (best === null || x > best ? x : best)); // 5
```

A function without types says as little as `null` does: what it returns is checked when it returns. A file that uses any type at all can write the argument, so there `new Registry()` stays an error, and `new Store(null)` is a `Store.<null>`.

| Must hold | In a file without types the constraint, or `any` | An error, as in typed code | In each function without types | Always `any` | The first use decides |
| --- | --- | --- | --- | --- | --- |
| A plain file can use every generic class and function | Yes | No | Yes | Yes | Yes |
| What the declaration asks of its types holds | Yes | Yes | Yes | No | Yes |
| A typed file is told where it forgot a type | Yes | Yes | No, not at its top level | Yes | Yes |
| `new Store(5)` refuses a string | Yes | Yes | Yes | No | Yes |
| An object has one type from its construction on | Yes | Yes | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **In a file without types, the constraint, and `any` without one** | Moving a library to types breaks no plain file that uses it. An editor completes the members that the constraint has | TypeScript gives `any` to the type parameters that a `.js` file leaves out, for `new`, `extends` and calls. Java has raw types. Rust has no plain callers | One specialization, made once and shared by all plain files | A store of a wrong type is still refused, by the constraint or by the typed code that reads it. References are not affected | **Chosen.** |
| An error, as in typed code | The message asks for syntax that turns the file into typed code | Rust and C++ ask for the argument, and all of their code can write it | None | Sound, and a typed library loses its plain users | Rejected here, kept for typed files. |
| The same for each function or top level without types | A forgotten argument beside the class itself gives a `Registry.<any>` in silence | None found | The same | Hides in a typed file what this proposal exists to find | Rejected. |
| `any` for every type parameter, whatever is passed | No conversions: `new Store(5)` takes a string | Java's raw types | The same | Loses what the values do say | Rejected. |
| The first use decides, as `r.add(5)` | Reads well in a line, and an `add` in another file changes the type | Rust, within one function | A guard at each use until then | An object would change its type after its construction | Rejected. |
| A default that the declaration has to give, as `T: type = any` | Works today, where the author of the library thought of it | None found | None | Sound, and most declarations have none | Rejected as the only way. |
