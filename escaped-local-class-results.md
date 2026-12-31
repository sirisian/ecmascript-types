# Classes that a function makes again at each call

A class that lies in a function or in a loop is made anew each time that code runs. Its values leave the function, and their class has no name out there:

```js
function currency(code: string) {
  class Money {
    static code = code;
    amount: uint32;
    constructor(amount: uint32) { this.amount = amount; }
  }
  return (amount: uint32) => new Money(amount);
}
const euro = currency('EUR'), dollar = currency('USD');

function wallet() {
  let coins = [euro(3)];     // [].<Money>
  coins.push(dollar(5));     // a Money as well
  return coins;
}
```

The type that is worked out for `coins` names `Money` by its declaration, and by its type arguments where it has some. It can't tell which call made the class, because the checker knows nothing of calls. So a check of such a type asks what the type says: is the class of this value made by that declaration, with those type arguments? It is found by the value's prototype object. `constructor` is an ordinary property, which a program can change.

- An instance of another class is refused, also of a nearer one that is called `Money` too.
- A class that a generic function made with another type argument is another type: an instance from `make.<uint8>()` is none where one from `make.<string>()` was promised.
- `instanceof` still tells the classes of two calls apart.
- A name that a program writes means the class in scope, and no other. In `currency` itself, `(m: Money) => m.amount` takes the money of the same call only.
- A class that code can make only once is one class, so nothing changes for it.

## What does a check compare the instance with?

| Must hold | By name | A record of the class on every route | A record, else the type | The type alone | Any class of that declaration | No check |
| --- | --- | --- | --- | --- | --- | --- |
| A value passes wherever its own type is worked out, as through `let`, a field, `match`, `find`, a generator or a spread | No | Only on the routes that carry it | Yes | Yes | Yes | Yes |
| What the checker accepts without `any` doesn't throw here | No | No | No | Yes | Yes | Yes |
| Another class of the same name is refused | No | Yes | Yes | Yes | Yes | No |
| A class made with another type argument is refused | Yes | Yes | Yes | Yes | No | No |
| The answer doesn't depend on the route the value took | No | No | No | Yes | Yes | Yes |
| Nothing extra travels with a value | No | No | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The type alone: the instance's class has to come from the declaration that the type names, with the same type arguments. No scope is searched** | Always works, and an unrelated class is still refused. The message can name the declaration | Rust tells `Point<u8>` from `Point<String>` this way, by definition and arguments. Java has one class for a local class, whichever call made the instance. C++ makes one local class for each instantiation of a function template | One comparison, no lookup, and nothing stored beside a value | The check and the checker agree, since both go by the type. The value never supplies the type it is checked against | **Chosen.** |
| A record of the class that travels with the value where a route carries it, else the type | As the first, but `coins.push(dollar(5))` throws, with a message that says a `Money` isn't a `Money` | None found | A side table for values that pass through | Stricter than the type, by accident of the route | Rejected, as runner-up. |
| A record on every route that a value can take | A new kind of expression without the record throws a ReferenceError | None found | A side record on each value that passes through | Never complete, and stricter than the type | Rejected. It was the decision before. |
| The type itself names the call | The checker could refuse `coins.push(dollar(5))` early | Scala's path-dependent types, Rust's branded lifetimes | Nothing when the program runs | Precise, but two calls of one factory would rarely mix, even where that is meant | Rejected: a new kind of type, with messages that a beginner can't follow. |
| Look the class up by its name | Valid programs throw, and a class of that name in another scope is taken for it | None found | A scope lookup at each such check | An equal spelling is no evidence | Rejected. |
| Accept any class of that declaration | Always works | Java, whose generics leave no trace when the program runs | One pointer comparison | An instance made by `make.<uint8>()` passes where one of `make.<string>()` was promised | Rejected. |
| Skip the check | Always works | TypeScript checks nothing when the program runs | Nothing | A wrong result goes unnoticed | Rejected. |
| The type alone, and a written name means that too | One rule for every class type | None found | As the first | Private members belong to one class. A method could take an instance from another call, and then throw where it reads one | Rejected: where a class has a name, its scope says which one is meant. |

## Which class does such a type stand for, where the class itself is needed?

A check needs the type only. A conversion, `new T()` and a static member need one class:

```js
let price := euro(3);
price = 5;                    // 5 euros

function another<T: type>(x: T): any { return new T(1); }
another(dollar(3));           // 1 dollar
```

It is the class of the value that the type was worked out from: a variable's first value, or the argument that gave `T`, also an argument that holds the value, as a list does. The same value gives that class where it is typed `any`. Where no value has one, the type has no class, as an interface has none. Then a conversion throws a TypeError, and `T` is a type and no constructor.

| Must hold | The class made last | A record that travels | The class of the value | No class | Refuse the call |
| --- | --- | --- | --- | --- | --- |
| `another(dollar(3))` works | Yes | Where there is a record | Yes | No | No |
| `price = 5` gives euros | No, dollars | Yes | Yes | Refused | Refused |
| `T` is the same class as for the same value typed `any` | No | Where there is a record | Yes | No | No |
| Calls elsewhere don't change the answer | No | Yes | Yes | Yes | Yes |
| Nothing extra travels with a value | Yes | No | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The class of the value that the type was worked out from** | Generic helpers work with every value, and `new T()` makes one of the same kind | In Rust and C++ a type that nobody can name still passes through `T` as the real type | One look at the prototype, at a generic call with such an argument | The check compares types all the same, so a value never decides whether it passes | **Chosen.** |
| A record of the class that travels with the value | `price = 5` works, and `another(dollar(3))` depends on the route | None found | A side table for values that pass through | The record that the first question removes | Rejected. |
| The class that was made last | The wrong currency, without a message | None found | One field for each declaration | Depends on unrelated calls | Rejected. |
| None: a conversion is refused, and `T` is a type only | Clear, but `new T()` works for an `any` and not here | Java, whose `T` leaves no trace when the program runs | Nothing | Sound | Rejected, as runner-up: it takes away a conversion that works. |
| Refuse a generic call that would need it | The program can't write `T` either, because the class has no name there | None found | Nothing | Sound | Rejected. |

`T` stands for a type, so a field typed `T` takes a value of the other call too. `new Cell(euro(3))` and `new Cell(dollar(3))` make two classes, as `new T()` has to differ in them, and their values mix as the values themselves do.

Specification `sec-dependent-result-instantiation` has the exact rule.
