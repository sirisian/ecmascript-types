# The value of a generic alias

A type alias is a binding, and so is a generic one. Its value is the declaration before it is applied:

```js
type Pair<T: type> = [T, T];

Pair.<uint8>;                  // the type [uint8, uint8]
const P = Pair;                // P.<uint8> is the same type
all.push(Pair);                // for an all: [].<type>
function twice<F<_>: type, T: type>(pair: F.<T>): T { return pair[1]; }
twice.<Pair, uint8>([1, 2]);

Pair = 5;                      // TypeError, as for an alias without parameters
let x: Pair;                   // TypeError: Pair needs its argument
```

It can be exported, imported and read from a namespace like any other binding, and a `Pair` in an inner scope hides an outer variable of that name.

## Does a generic alias have a value?

| Must hold | No binding | A binding that holds the declaration | A binding, but a bare use is an error | A function that applies it |
| --- | --- | --- | --- | --- |
| `Pair.<uint8>` works in an expression | No | Yes | Yes | Yes |
| It can be exported, imported and read from a namespace | No | Yes | Yes | Yes |
| It can be passed to a higher-kinded parameter and reflected on | No | Yes | Needs exceptions | No |
| `Pair` never finds an outer variable of that name | No | Yes | Yes | Yes |
| Interfaces, classes and aliases follow one rule | No | Yes | No | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Yes: an immutable binding that holds the unapplied declaration** | It can be reflected on, applied, passed on and exported, as a generic interface can. A store is refused where it is written | C# has `typeof(List<>)` for an unapplied generic type. In Rust a bare `Vec` names nothing | One binding, made with the scope, as for any alias | One rule for every kind of type declaration, and what applied and imported aliases already assume | A program that never reads it pays nothing, since an engine can make it on demand | **Chosen** |
| No | `Pair` in an expression finds an outer `Pair`, or throws | TypeScript (2693) and Rust (E0423) refuse it, but in neither is a type a value | Nothing to make | Contradicts the rules for applied and imported aliases | - | Rejected |
| Yes, but a bare use is an error | `Pair` alone is refused and `Pair.<uint8>` is not | None found | As the first | Needs exceptions for reflection and higher-kinded arguments | The message could say "apply it" | Rejected |
| The value is a function that takes the arguments | `Pair(uint8)` works like a call | Zig's generic types are functions | A function object for each alias | Two ways to apply a type | A call and an application would have to agree for ever | Rejected |
