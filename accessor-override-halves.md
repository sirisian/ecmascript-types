# Accessor overrides that drop a half

A getter and a setter written in one class are two halves of one property. A subclass that declares either of them declares a whole new property, so the half it leaves out is gone, and code that goes by the base class breaks on it.

```js
class Shelter {
  get resident(): Animal {}
  set resident(value: Animal) {}
}
class Kennel extends Shelter {
  get resident(): Dog {}                     // TypeError: Kennel has no setter
}
function rehome(s: Shelter, a: Animal) {
  s.resident = a;                            // would throw for a Kennel
}
```

The other half fails more quietly. A subclass with only a setter reads as `undefined` where the base promises an `Animal`.

The fix is one line, which the message shows.

```js
class Kennel extends Shelter {
  get resident(): Dog {}
  set resident(value: Animal) { super.resident = value; }
}
```

## What an override has to keep

It has to keep a setter where the inherited accessor has one. It has to keep a getter where the inherited read cannot be `undefined`. The variance rules then apply to the halves it does declare: its getter may narrow the type, and its setter may widen it. An `accessor` field declares both halves, and a `readonly accessor` declares only the getter.

An abstract class is where the rule helps most, since a subclass can do exactly what it is told and still lose something.

```js
abstract class Sensor {
  get level(): uint8 { return 0; }
  set level(v: uint8);                       // no body, so a subclass supplies it
}
class Probe extends Sensor {
  set level(v: uint8) {}                     // TypeError: Probe drops the getter
}
```

An inherited half with no body is already an obligation, and leaving it out is reported as one.

The comparison is with the nearest class of the chain that declares the accessor, however far up it is. A chain the checker cannot see, through a call, a value of type `any`, a decorator that may replace a class, or a computed name that may be the nearer half, is left to the run time. So are static members and private names, which a subclass does not inherit in this sense, and a pair of classes with no proposal syntax in either.

### What happens to an override that drops a half?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Decision |
| --- | --- | --- | --- | --- | --- |
| Leave it to the run time | The class is accepted, and code written against the base fails somewhere else. | TypeScript accepts the class. | Nothing. | Breaks the contravariant setter: a setter that is not there accepts nothing. | Rejected. |
| **Refuse the override** | One message on the class, with the line to add. | Rust E0046: an `impl` supplies every item of its trait. Swift: a read-write property cannot become read-only. Kotlin: a `val` cannot override a `var`. | One comparison for each accessor while checking. | The same treatment as a method over a writable accessor, and as a half with no body. | **Chosen.** |
| Take the missing half from the base | Nothing to write. | C# does this. | Copies a descriptor each time a class is defined, and ties the subclass's shape to the base's. | An own descriptor hides the inherited one, and checked code adds type errors without changing what a class definition does. | Rejected. |
| Accept the class, but not as a subtype of its base | The error moves to every use of the class as its base. | None found. | Another test in each subtype judgment. | Nominal subtyping follows the declared heritage. | Rejected. |
| Refuse a lost setter only | A lost getter still reads `undefined` where the type says `Animal`. | Kotlin has no write-only property, so the case does not arise. | The same comparison. | Leaves the case that puts a wrong value at a declared type. | Rejected. |

### When is a lost getter an error?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| Always | The easiest rule to state. | Rust asks for every item of a trait, even one that returns an `Option`. Swift asks for both halves. | Refuses a class that keeps every promise its base makes, where the base reads `Animal \| undefined`. | Rejected. |
| **Where the base's read type does not admit `undefined`** | The exception is rare, and a message is never needed for it. | None found. | The covariant getter rule, applied to the type a property with only a setter already has. | **Chosen.** |

### Which members are judged?

| Direction | Ergonomics | Prior art, including Rust | Correctness | Decision |
| --- | --- | --- | --- | --- |
| **Instance members with String and Symbol keys, where either declaration is checked code** | One scope for every rule about a member along a class chain. | TypeScript 2610 and 2611 are the model for that scope. | The scope the member-kind rule has. | **Chosen.** |
| Static members as well | Finds a store through a constructor held as `any` earlier. | A Rust `impl` supplies associated functions too, and Swift judges `class` properties as it does instance ones. | Static members are not inherited in this sense. | Rejected. |
| Every class, checked or not | Reports JavaScript that works. | None found. | Checked code is where a rule about an existing form applies. | Rejected. |

See [accessors](README.md#accessors) for the variance rules.
