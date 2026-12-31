# Defaults of methods

A method's default is an ordinary default. It runs at each call that leaves the argument out, in the method's own scope, whatever types the method declares:

```js
class Query {
  #limit: uint8 = 10;
  where(filter = {}): Query { return this; }            // a new object for each call
  take(n: uint8 = this.#limit): Query { return this; }
}
class Stack {
  items: [].<uint8>;
  constructor(items: [].<uint8> = []) { this.items = items; }
}
```

The value is checked against the parameter's type, so `take(n: uint8 = 500)` is still refused where it is written.

A default in a *type* is another thing. Every use of `type Log = (text: string, level: uint8 = 1) => void` shares it, and the call supplies it, because the function behind the type may not have one. So its value has to be known while compiling, and has to copy. An interface's methods and an `abstract` method follow this rule as well: an abstract method has no body in which a default could run.

```js
interface Log { write(text: string, level: uint8 = 1): string; }
class Console implements Log {
  write(text: string, level: uint8): string { return `${level}: ${text}`; }
}
const log: Log = new Console();
log.write('ready');                                    // '1: ready', whatever object log holds
new Console().write('ready');                          // StaticTypeError: Console asks for a level
```

## Which methods need a default that is known while compiling?

| Must hold | Every method | A conversion's constructor | No method with a body | Evaluated once, at the class |
| --- | --- | --- | --- | --- |
| Plain JavaScript keeps its defaults | No | Yes | Yes | No, objects would be shared |
| A method and a function follow one rule | No | No | Yes | No |
| Adding a parameter never changes whether another default is allowed | Yes | No | Yes | Yes |
| A caller of an abstract method can supply its default | Yes | Yes | Yes | Yes |
| A conversion can pick its constructor without running code | Yes | Yes | Yes, it only looks at the parameters | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **None that has a body. The default runs at each call, as in a function. An abstract method keeps the limits of a written type** | One rule for functions and methods. A wrong default is still marked where it is written | JavaScript, TypeScript, Kotlin and C++ run a default at each call | The same code as a function's default. A call that passes the argument pays nothing | Its value is checked against the parameter's type. The limits stay where one default is shared | A partial class and a generator method follow the same rule | **Chosen** |
| Only a constructor that a conversion can choose needs one | `Stack` above stays refused, and a second required parameter would lift the limit | C# allows constants only, for every method | The same | Nothing is gained: a conversion picks its constructor without running a default | - | Rejected |
| Every method | `where(filter = {})` is refused | C# allows only constants. Rust has no default parameters, so a builder or an `Option` stands in | A constant is cheapest | The limit exists because uses of a type share its defaults. A method has one owner | - | Rejected |
| Every method, and the value is made once when the class is defined | `where(filter = {})` shares one object between all calls | Python, where this is a well-known trap | One value for each class | Changes plain JavaScript | - | Rejected |
