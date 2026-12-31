# The subclasses of a sealed class

A sealed class can be extended only in the file that declares it, so that file says what the subclasses are. The checker reads them from there, and an importer knows them before anything runs:

```js
// shapes.js
export sealed abstract class Shape { }
export class Circle extends Shape { r: float64 = 1; }
export class Square extends Shape { w: float64 = 1; }

// main.js
import { Shape, Circle, Square } from './shapes.js';
export function area(s: Shape): float64 {
  switch (s) {
    case Circle: return s.r * s.r * Math.PI;
    case Square: return s.w * s.w;
  }                                             // both cases are there, so nothing is missing
}
```

A renamed import, a namespace, a re-export and a copy in a `const` do the same, since they [denote](denoted-declarations.md) the same class. A cycle of imports has an answer too.

Every class in the file that extends the sealed one counts, whatever it looks like: a class expression, a class in a function, one that a factory returns. A `case` can name `const Hidden = class extends Shape { }` by its variable. Nothing can name the class of `() => class extends Shape { }`, so with that in the file a `match` needs a `default`, and the message says that a class without a name is missing.

Of a generic class, only the subclasses of the tested type count. `class Num extends Result.<uint8>` is no case of a `Result.<string>`.

## When does an importer know the subclasses?

| Must hold | When modules are linked | After the module has run | A `permits` list | Never |
| --- | --- | --- | --- | --- |
| The example loads | Yes | Yes | Yes | No |
| A missing case is an early error | Yes | No, it arrives late | Yes | No |
| A cycle of imports has an answer | Yes | No | Yes | Yes |
| Adding a subclass takes one edit | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **From the exporting module's source, when modules are linked** | A covering `switch` works before anything runs, and a missing case names the class | Rust lists the variants in the enum. Imported enums already work this way here | One list per sealed class, made once | Sound if every subclass in that source is counted, or else noticed when it runs (next question) | An editor can offer the missing cases | **Chosen** |
| After the exporting module has run | The same, but errors arrive late | None found | A check at each import | The set is only known once every factory has run | Checking would depend on the order of evaluation | Rejected |
| A `permits` list on the class | One more list to keep up to date | Java has it, and needs it only across files. Kotlin and Scala do without | The same list, written by hand | Sound | The file already fixes the set | Rejected |
| Never: an importer always writes a `default` | The feature stops at the module's edge | None found | Nothing to keep | Contradicts what `sealed` promises | A new subclass goes unnoticed in every importer | Rejected |

## Which labels test for a class, and what do they have to cover?

```js
function draw(s: Shape | null): void {
  if (s instanceof Circle) { return; }
  switch (s) {
    case Square: fill(s.w); break;    // the same test as without the line above
    case null: break;                 // without it: TypeError, "null" is missing
  }                                   // `Circle` can't get here, so nothing asks for it
}

function feed(pet: Cat | Dog): void { // two classes that extend nothing
  switch (pet) { case Cat: return; }  // TypeError: no cat is the class `Cat` itself. `match` and `is` test for one
}
```

A label that names a class tests for its instances where the value can be an instance of a sealed class. The type alone decides that. A test before the `switch` that leaves some of the subclasses doesn't change it, and neither does `null` beside the class. Everything else is compared, as in `switch (s.constructor)`.

Without a `default`, the labels have to cover what is left. The subclasses are the cases, and so are the class itself where it can be instantiated, `null` and `undefined`. A label for a class covers its subclasses too, so `case Shape` covers all of them.

| Must hold | Where the value can be an instance of a sealed class | Where the type is exactly a sealed class | Where it can be an instance of any class | Never |
| --- | --- | --- | --- | --- |
| The first example of this page loads | Yes | Yes | Yes | No |
| A test before the `switch` doesn't change what its labels mean | Yes | No | Yes | Yes |
| `Shape \| null` works with a `case null` | Yes | No | Yes | No |
| No label matches nothing without a message | Yes | No | Yes | Yes |
| `switch (s.constructor)` compares, as in JavaScript | Yes | Yes | Yes | Yes |
| Every type that a label can test for is a closed set | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Where the value can be an instance of a sealed class. Over other classes such a label is an error** | The labels mean the same after a test and beside `null`. The message for an open class names `match` and `is` | A Rust `match` over an `Option<Shape>` has the variants and `None` to cover. [Kotlin](https://kotlinlang.org/docs/compatibility-guide-17.html) asks a `when` over a sealed type or an enum for each case, `null` included. [Java](https://openjdk.org/jeps/441) has a `case null`, and throws where it is missing | One test for each label, chosen while checking | Follows from the type, and not from a fact that other code can end | `switch` keeps to closed sets and to comparing, and `match` has the patterns | **Chosen** |
| Where the type is exactly a sealed class | After `if (s is Circle) return;` the labels match nothing, without a message | None found | The same | A test that only narrows changes what the code after it does | - | Rejected |
| Where it can be an instance of any class | `case Cat` works too | Java, C#, Kotlin, Dart and Swift test for any type in a `switch` | The same | Sound | A label for an interface or a `uint8` would be the next question, and `match` has the answers. Such a label is an error now, so this can come later | Rejected, as runner-up |
| Never: `match` does it | A sealed class loses the statement form | Rust has one form, `match` | None | Sound | The README's example has to change | Rejected |

## What about a subclass that a `case` can't name, or that the checker didn't see?

A mixin makes a subclass of whatever class it is given, and `Object.create(Shape.prototype)` makes an object that passes for a `Shape`. No list has them. So a `switch` that covers a sealed class by its labels throws a `TypeError` for a value that none of them takes, exactly as a `match` does.

| Must hold | Refuse to create it | Count it, and throw if no clause ran | Count it only | Always ask for a `default` | Leave it |
| --- | --- | --- | --- | --- | --- |
| A mixin or a factory can extend the class | No | Yes | Yes | Yes | Yes |
| A function that promises a `uint8` never gives `undefined` | No, for `Object.create(Shape.prototype)` | Yes | No | Yes | No |
| No other clause runs by accident | No | Yes | No | Yes | No |
| A covering `switch` needs no `default` when every subclass has a name | Yes | Yes | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Count every class in the source text that extends it. Ask for a `default` if one of them has no name. Throw a TypeError at the end of a covering `switch` if no clause ran** | The message can point at the unnamed class. A covering `switch` stays short | Java throws a `MatchException` in that case. Rust needs neither, because an enum can't gain a variant while it runs | One branch at the end of a covering `switch`, normally never taken | `match` throws already, so both forms agree. The throw belongs to the `switch` and not to the function's end, because a `switch` nested in another one would run the outer one's next case | - | **Chosen** |
| Refuse to create it | Simple to explain, and it rules out mixins | Java and Kotlin refuse local and anonymous subclasses | A test at each class definition | An object from `Object.create` still slips through | - | Rejected |
| Count it, without the throw | The same early errors | None found | Nothing when it runs | Whatever the checker can't see stays unsound | - | Rejected |
| Ask for a `default` in every `switch` | The author learns about a new subclass only when it runs | C# | Nothing extra | Sound | Gives up what sealed classes are for | Rejected |
| Leave it | `undefined` where a number was promised | None | Nothing extra | Unsound | - | Rejected |

## When is a sealed class of a Script closed?

A Script is a file like any other here: its sealed classes are closed where its text ends. A later Script, a module and any `eval` that extend one get a `TypeError`.

| Must hold | Never | At the end of its Script | `sealed` refused in Scripts | A Script's class never counts as covered |
| --- | --- | --- | --- | --- |
| A covering `switch` in a Script is safe | No | Yes | Yes | Yes |
| The same source means the same in a Script and in a module | No | Yes | No | No |
| Nothing outside the file can break it | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **At the end of its source text. A later Script, a module or any `eval` that extends it gets a TypeError** | One sentence covers both kinds of file | Java, Kotlin and Scala tie the set to a file, a package or a module. In Rust it is the `enum` itself | One comparison when a class with a sealed base is defined | The set that the checker used is the set that exists | Code split over several Scripts must keep the hierarchy in one of them | **Chosen** |
| Never | A covering `switch` can run no clause | None found | The same | Contradicts the point of `sealed` | Only the throw above would notice | Rejected |
| Refuse `sealed` in a Script | Clear, but a small page can't use the feature | None found | Nothing to do | Sound | Modules only, without a reason in the feature itself | Rejected |
| Allow it, and never treat it as covered | Works, and always asks for a `default` | None found | Nothing to do | Sound | One word with two meanings | Rejected |
