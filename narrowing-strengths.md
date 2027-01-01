# Two strengths of a fact

A test or a store tells something about a value. Two questions depend on what it tells: which type a later use of the value has, and whether a later test is dead code. They need different evidence.

```js
class Player {
  pos: Point | null = null;
  move(): void {
    if (this.pos === null) { return; }
    console.log('moved');
    this.pos.x += 1;
    if (this.pos === null) { }
  }
}
```

After `console.log`, nobody can prove that `this.pos` is still a `Point`: another piece of code may have replaced the method, and the replacement may reach the player. The program is still written as if it were one, and it nearly always is. So the use of `this.pos.x` has the type `Point` and is checked when it runs, and the second test is not called dead.

Each fact therefore *types* its place, and some are *proved* as well. Only the declared types and proved facts decide that a test can't succeed or can't fail, that an arm, a label or a `default` can't be reached, and that a check may be left out. The rules are those of `sec-narrowing-flow` and `sec-narrowing` in the specification. This page weighs the five questions behind them.

## What ends a fact about a value that other code can change?

| Must hold | Any store to a member, and any call | A store to a member of that name, and any call | Only a store to the place itself | Nothing: the fact loses its proof | The same, but a store that is seen ends it | Such values have no facts |
| --- | --- | --- | --- | --- | --- | --- |
| Two stores in a row, `this.pos.x = 0; this.pos.y = 0;`, after one test | No | Yes | Yes | Yes | Yes | No |
| A call between the test and the use | No | No | Yes | Yes | Yes | No |
| A loop that waits for a member that its body changes through a call | Yes | Yes | No | Yes | Yes | Yes |
| `if (v !== null) { clear(); v.x = 0; }` is refused early, where `clear` sets `v` to `null` | Yes | Yes | No | No | Yes | Yes |
| A store that nobody sees can't put a wrong value in a typed place | Yes | Yes | No | Yes | Yes | Yes |
| A second test after a call isn't called dead | Yes | Yes | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **A store to the place, or to an object on its path, ends the fact, and so does a call of a function that is seen to make such a store. Any other call, and a store to a member of the same name elsewhere, only take away its proof** | Code works as people write it, and a forgotten test after `clear()` is still found early | Flow's rule for variables: a call [doesn't end a refinement](https://flow.org/en/docs/lang/refinements/) unless the function visibly touches the variable | A check stays after a call, which is one test of a type | Sound: the check, or JavaScript's own TypeError for `null.x`, stops what nobody saw. A fact never keeps a reference alive | **Chosen.** |
| Nothing ends it but a store to the place. The fact only loses its proof | The same, but `clear(); v.x = 0;` fails only when it runs | None found | The same | Sound, and simpler, because no function's body is read | Rejected, as runner-up. |
| Nothing but a store to the place, and the fact stays proof | The same | TypeScript, which [weighed both ways](https://github.com/microsoft/TypeScript/issues/9998) and chose this one | No check | A hidden `null` gets into a typed place | Rejected. |
| A store to a member of that name, and any call | Two stores in a row load, and a call asks for a copy | Flow, for [members](https://flow.org/en/docs/faq/) | No check | Sound | Rejected. |
| Any store to a member and any call | Refuses two stores in a row | None found | No check | Sound | Rejected. |
| A member has no facts, nor has a variable that a function writes | A copy for every use | Kotlin, whose smart casts [never apply](https://kotlinlang.org/docs/typecasts.html) to a `var` property. Rust's borrow rules make such a store impossible while `if let` holds the value | No check | Sound | Rejected. |

A function is seen to store where the source says which one the call runs: a function declaration, a function that a `const` holds, a constructor, a method, a getter or a setter of the receiver's class. The arguments stand for the parameters, so `clear(player)` is seen to store to `player.pos` if `clear` stores to its parameter's `pos`. Reading a body that is in the same file is cheap, and nothing outside it changes the answer of a later version of the program elsewhere.

## Which facts does the body of a function start with?

A function runs later than the line that makes it. `let open: boolean = false;` followed by two functions that share `open` is the usual way to keep state, and the first value says nothing about it when one of them runs.

| Must hold | Those where it is written | Those that can't change any more, and all of them in a callback that runs at once | Those that can't change any more | Those of a `const` | None | Those at every call |
| --- | --- | --- | --- | --- | --- | --- |
| State that two functions share can be tested in both | No | Yes | Yes | Yes | Yes | Yes |
| After `if (u === null) return;`, a callback may use the `const u` | Yes | Yes | Yes | Yes | No | Yes |
| The same for a parameter or a `let` whose last store comes before the callback | Yes | Yes | Yes | No | No | No |
| After `if (this.log === null) return;`, `lines.forEach((l) => this.log.write(l))` loads | Yes | Yes | No | No | No | No |
| `later(() => this.log.write('x'))` there is refused early, because `this.log` can be `null` by then | No | Yes | Yes | Yes | Yes | Yes |
| A function declaration, which can run before the lines above it, takes nothing from them | No | Yes | Yes | Yes | Yes | Yes |
| An `export` or a call elsewhere doesn't change whether the body loads | Yes | Yes | Yes | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **A variable or a member keeps a fact in a function if nothing can store to it after the function is made. Otherwise it has its declared type there. A callback that an array runs during the call is checked like the body of a loop at that place** | State works. A callback that runs at once may use every test before it, and one that runs later has to ask again or use a copy | TypeScript [since 5.4](https://devblogs.microsoft.com/typescript/announcing-typescript-5-4/) looks for the last assignment and leaves out hoisted functions. Kotlin checks a lambda that an inline function [calls in place](https://kotlinlang.org/docs/k2-compiler-migration-guide.html) where it stands, and a Swift closure doesn't outlive the call unless its parameter says so | None: decided while checking | Sound: a fact that stays can't become false. In a callback that runs at once it isn't proved, because the built-in may have been replaced | **Chosen.** |
| The same, without the exception for callbacks that run at once | `lines.forEach(…)` after a test of `this.log` needs a copy in a `const`, and the same loop written with `for` doesn't | TypeScript since 5.4 | None | Sound | Rejected, as runner-up. |
| The exception for every function whose parameter says that it runs the callback during the call | Helpers such as `batch(() => …)` work too, once somebody has written the mark | Swift, and Kotlin's contracts. TypeScript has [an old proposal](https://github.com/microsoft/TypeScript/issues/11498) for such a mark | None | Sound only if the function's own body is checked against the mark | Left open. It could be added beside the chosen rule. |
| The facts where the function is written | Refuses the usual way to keep state | None found | None | Judges a body by a value that it may never see, and lets mistakes through | Rejected. |
| Only the facts of a `const` | A parameter that got a default two lines above has to be copied before a callback can use it | TypeScript before 5.4. Kotlin does [almost the same](https://kotlinlang.org/docs/typecasts.html) for a variable that a lambda changes | None | Sound | Rejected. |
| No facts | A tested `const` has to be tested again in each callback | Rust's closures borrow a variable with its full type, and `if let` makes a new, narrower one | None | Sound | Rejected. |
| The facts that hold at every call of the function | Best where all calls are seen, and nothing for a callback | None found | The checker follows each call into the body | Sound, but a new `export` turns a working body into an error, or the other way round | Rejected. |

The methods that run their callback during the call are `every`, `filter`, `find`, `findIndex`, `findLast`, `findLastIndex`, `flatMap`, `forEach`, `map`, `reduce`, `reduceRight`, `some`, `sort` and `toSorted` of an array or a tuple. An async callback is left out, because the rest of it runs later.

## What may a test decide that a program could have replaced?

`instanceof` runs `Symbol.hasInstance`, and `Array.isArray` and `Object.is` are properties that any code can store to.

```js
function area(x: Circle | Square): float64 {
  return x instanceof Circle ? x.r * x.r : x.s * x.s;
}
```

| Must hold | It needs the proof that nothing replaced it | It narrows, and refusals need the proof | It narrows and is trusted | Judge both ways | The hooks can't be replaced | Only `is` narrows |
| --- | --- | --- | --- | --- | --- | --- |
| `area` loads, whatever else the file contains | No | Yes | Yes | Yes | For typed classes only | No |
| A test that lies can't put a wrong value in a typed place | Yes | Yes | No | Yes | Yes | Yes |
| A branch that a replaced hook can reach isn't called dead | Yes | Yes | No | Yes | Yes | Yes |
| A wrong use of `x.r` in the branch is refused early | Only with the proof | Yes | Yes | No | For typed classes only | No |
| JavaScript can still replace a hook or a built-in | Yes | Yes | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **It narrows, unless this file replaces the hook or the class declares one. The proof is needed only to call a test impossible and to leave out a check** | Guards work as people know them, and the branch completes `Circle`. No line elsewhere in the file can take that away | TypeScript narrows on `instanceof`, and [by the hook's own promise](https://devblogs.microsoft.com/typescript/announcing-typescript-5-3/) where a class has one. Python's checkers [narrow on `isinstance`](https://mypy.readthedocs.io/en/stable/type_narrowing.html), which a metaclass can override. Rust's `downcast_ref` tests an identity that nothing can replace | A typed place in the branch keeps its check, which is one shape test. With the proof it goes away | Sound: a value that a lie let in is caught where it is used as a `Circle` | **Chosen.** |
| It needs the proof | A `console.log` or an `export` turns a working guard into an error | None found | The proof reads the whole file and every module it imports | Refuses a valid program for want of a proof | Rejected. |
| It narrows and is trusted, checks included | The same as the first | TypeScript, which has no checks to leave out | Nothing to check | A replaced hook puts a `Square` where a `Circle` was promised | Rejected. |
| Judge both ways, and report only what is wrong whether or not the test told the truth | The guards load, but a wrong use of `x.r` shows only when it runs | None found | As the first | Sound | Rejected, as runner-up. |
| The hook of a typed class and the built-in tests can't be replaced | Guards work for typed classes, and plain classes still need the proof | Hardened JavaScript freezes the built-ins | Nothing to check | Sound, and breaks mocks and polyfills | Rejected. |
| Only `is` narrows, and the message suggests it | Everyone who writes `instanceof` gets an error first | Rust and Kotlin have one form of test each | Nothing | Sound, and gives up the form that JavaScript has | Rejected. |

## What does a store tell where the place or the value isn't proved?

```js
class Report {
  rows: [].<uint8> | null = null;
  get(): [].<uint8> {
    if (this.rows === null) { this.rows = load(); }
    return this.rows;
  }
}
```

| Must hold | Nothing | What the value is declared to be | The same, and it is trusted | That the place is as unknown as the value | That it isn't `null` | Facts for variables only |
| --- | --- | --- | --- | --- | --- | --- |
| `o.v = 1; return o.v;` loads for an `o: { v: uint8 \| null }` | No | Yes | Yes | Yes | Yes | No |
| `s ??= t.trim(); return s;` loads for an `s: string \| null` | No | Yes | Yes | Yes | Yes | No |
| After `let s: string \| null = JSON.parse(x);`, `s.length` is refused early | Yes | Yes | Yes | No | No | Yes |
| A getter that lies, or a replaced `trim`, can't put a wrong value in a typed place | Yes | Yes | No | Yes | Yes | Yes |
| A later test that such a getter can satisfy isn't called dead | Yes | Yes | No | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **What the value is declared to be. For a built-in, that is what its specification says it returns. An `any` tells nothing. The fact is proved only if both the place and the value are** | Filling a member when it is needed works everywhere, and the `null` that the author wrote for `JSON.parse` still asks for a test | TypeScript [narrows on assignment](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#assignments), members included, and takes the results of built-ins from its library file. C# follows [an assignment](https://learn.microsoft.com/dotnet/csharp/nullable-references) in the same way. Rust's [`get_or_insert_with`](https://doc.rust-lang.org/std/option/enum.Option.html) returns the value itself, as `return this.rows ??= load();` does | A check stays where the proof is missing | Sound: the check stops a value that isn't what it was declared to be | **Chosen.** |
| Nothing | A copy in a local variable for each such member, and a conversion around each built-in | None found | No check to add | Refuses valid programs for want of a proof | Rejected. |
| The same as the first, and it is trusted | The same | TypeScript, which has no checks to leave out | No check | A replaced built-in puts a wrong value in a typed place | Rejected. |
| The place is as unknown as the value | Everything loads, and a forgotten test after `JSON.parse` shows only when it runs | None found | The same as the first | Sound | Rejected, as runner-up. |
| It isn't `null` or `undefined`, whatever the value is | The same | None found | The same | Says something false about `JSON.parse('null')` | Rejected. |
| Facts for variables only | `this.rows` always needs a copy | Kotlin, whose smart casts [never apply](https://kotlinlang.org/docs/typecasts.html) to a `var` property | None | Sound | Rejected. |

What the built-in functions return is listed in [standardlibrary.md](standardlibrary.md#results-of-built-in-functions).

## What does a value take along into a `const` or a result?

```js
interface Order { note: string | uint8; }
function label(order: Order, log: () => void) {
  if (typeof order.note !== 'string') { return 'none'; }
  log();                      // can store to order.note
  const note = order.note;    // string | uint8, and known to be a string
  return note;                // so label returns string | uint8
}
```

A `const` without an annotation has the type of its value, and a function without one has a result type. Both are enforced when the value arrives. If the fact about `order.note` decided the type, a number that `log` stored there would be converted to a string, in a function that nowhere asks for one.

| Must hold | The proved type, and the rest as a fact | The type that the fact gives | The proved type alone | Nothing |
| --- | --- | --- | --- | --- |
| `const s: string = note;` loads | Yes | Yes | No | Yes |
| `const n: boolean = note;` is refused early | Yes | Yes | Yes | No |
| A value that `log` put there is neither converted nor refused | Yes | No | Yes | Yes |
| `typeof note === 'number'` isn't called dead | Yes | No | Yes | Yes |
| What the result type promises a caller holds | Yes | No | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The type is what is proved of the value. What else is known of it is a fact about the `const`** | `note` can be used like `order.note`. A caller of `label` sees `string \| uint8`, and `: string` on the function asks for a check there | None found with both parts. TypeScript gives `note` the narrowed type and enforces nothing | A check only where a type is promised | Sound. The copy keeps no reference alive | **Chosen.** |
| The type that the fact gives | The same, and a shorter type for `label` | TypeScript | The same check, for a promise that nobody made | Converts or refuses values in code without annotations | Rejected. |
| The proved type alone | A copy of `order.note` forgets the test above it, and a use of `order.note` itself doesn't | Rust, where a copy has the declared type, and a borrow keeps the value from changing at all | The same as the first | Sound | Rejected, as runner-up. |
| Nothing: such a `const` is `any` | No help after a call | `let` without an annotation, here | None | Sound | Rejected. |

The same goes for the names in a pattern and for a loop variable. The initializer of a [field without an annotation](fields-without-annotations.md) is one of the things that is known and not proved.
