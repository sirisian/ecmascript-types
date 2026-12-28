# Stores to immutable bindings

A [memo](reactivity.md#lazy-declarations) is an immutable `const`. Ordinary assignment, update and rebinding restrictions apply. There is no addressable result slot for `ref`. Invalidation only discards a cached outcome.

JavaScript throws when a line that assigns a `const` runs. In typed code the mistake is reported where it is written, since the declaration a name belongs to is known without running anything.

```js
const limit: uint8 = 1;
function raise() {
  limit = 2;                                 // TypeError: limit is declared const
}
```

## What is covered

Each of these bindings throws on every store today, so each is refused.

| Binding | To assign it |
| --- | --- |
| `const` | Declare it `let`. |
| `const ref` | Declare it `let ref`, which stores to what it refers to. |
| `using` | Nothing, as the resource is disposed through it. |
| An import, a module namespace included | Export a function that assigns it. |
| A type alias | Nothing. Its value and its type would disagree. |
| The name of a class, inside the class | Use another variable. |
| The name of a function expression, inside the function | Use another variable. |
| A `const` in a `match` pattern | Write `let` in the pattern. |
| A name an `is` pattern binds, with either keyword | Copy it to a `let`. |

A store is an assignment, a compound or logical assignment, `++` or `--`, a target of a destructuring assignment, or the head of a loop such as `for (limit of values)`. Changing the value a `const` holds is not one, so `position.x = 4` and `items.push(1)` are as they were.

Code without types is not judged. `with` and a sloppy `eval` can put a nearer variable of the same name in the way, and the run time decides there.

The names a class, an `enum` and an `interface` declare around them are ordinary variables that can be assigned, and this rule leaves them alone.

## Questions

Every direction below costs one name lookup for each store while checking, and nothing in compiled code.

### Where does the rule apply?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| Leave it to the run time | The mistake waits for the line to run. | Plain JavaScript. | A `const` is held to less than a generic parameter, though both are immutable bindings. | Rejected. |
| Make it a Syntax Error in all code | Reported everywhere. | Rust E0384 is an error in every program, and Rust has no older programs to keep running. | `try { c = 1 } catch {}` runs today. | Rejected. |
| **Make it a type error in typed code** | One message where the store is written. The fix is usually one keyword. | TypeScript 2588 covers every `const`. | The scope of every rule about an existing form of the language. | **Chosen.** |
| Judge a `const` with an annotation only | `const x = 1` and `const x: uint8 = 1` differ for no visible reason. | None found. | A second classification beside typed code. | Rejected. |

### Which bindings does it cover?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| The ones declared with `const` | A `using` name or an import fails later with the same message. | None found. | Two bindings with one behaviour get two answers. | Rejected. |
| **Every binding a name is known to resolve to that is immutable** | One rule to learn: what always throws is refused. | Rust refuses any binding not declared `mut`. TypeScript refuses constants, imports and class names. | The wording of the rule for generic parameters. | **Chosen.** |
| Those, and the names an `enum`, an `interface` and a class declare around them | What a reader expects of an `enum` name. | Rust and TypeScript refuse all three. | These bindings can be assigned, so it would refuse a program that runs. | Rejected. |

### What about a store through a `ref` alias?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| Leave it to the run time | `r = 2` fails far from the `const` that forbids it. | Plain JavaScript. | Leaves a store that is known to fail. | Rejected. |
| Refuse `let ref r = x` for a `const x` | An alias that is only read is refused too. | Rust E0596 refuses `&mut x`. There the borrow states that it will write, and `ref` states nothing. | A `const` and a `readonly` member can be borrowed today. | Rejected. |
| Add a read-only reference type | Another type to learn and to see in completion. | Rust `&T`. | [References](references.md) add none. | Rejected. |
| **Refuse the store where the alias is known to refer to an immutable binding** | The message is on the line that stores, and names the binding. | The rule for an alias of a `readonly` member. | An alias that may refer to one is refused, one that was moved to a `let` is not, and what another function does with a `ref` argument is left to the run time. | **Chosen.** |

### Which compound assignments are stores?

A class can declare `operator+=`, which updates the value in place and assigns nothing. That is why `position += step` works on a `const`.

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| All of them | Easy to state. | TypeScript 2588. | Refuses `position += step`. | Rejected. |
| None of them | `limit += 1` waits for the run time. | None found. | Without a declared operator the sum is assigned. | Rejected. |
| **All but the ones that may call a declared operator** | `limit += 1` is refused and `position += step` is not. | Rust refuses `a += b` for an `a` not declared `mut`, since `AddAssign` borrows it mutably. | The value picks the operator, so a subclass may declare one that its base does not. A target typed as a class or as `any` is left to the run time. | **Chosen.** |

`a++` and `--a` are always refused, since a declared `operator++` gives a new value and that is assigned.

### And `??=`, `||=` and `&&=`?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| Refuse them all | Easy to state. | TypeScript 2588. | A store that is skipped is not a store in the rules for `readonly` members and built-in properties. | Rejected. |
| Refuse one that is known to store | `a \|\|= 2` is accepted and throws when `a` is 0. | None found. | Weaker than the rule for a `readonly` member. | Rejected. |
| **Refuse one unless it is known to be skipped** | `a \|\|= 2` is refused where `a` might be 0. | None found. Rust has no such operator. | The rule for a `readonly` member. | **Chosen.** |

See [variable declarations](README.md#variable-declaration-with-type) for the summary.
