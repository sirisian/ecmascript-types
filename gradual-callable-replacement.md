# Gradual callable replacement

A library can annotate a base method’s result before it has types for every argument. A subclass can continue to use a function stored in a field or returned by a getter. The type of each participating parameter determines what a base-typed caller can rely on.

```js
class Handler {
  handle(x: any): string { return "base"; }
}
class TextHandler extends Handler {
  handle: (x: string) => string = (x: string): string => x;
}
const h: Handler = new TextHandler();
h.handle("ok");  // "ok"
h.handle({});    // TypeError before the replacement body runs
```

An `any` parameter leaves admission of the actual argument to the called function. An omitted by-value parameter annotation has the same effect here. The field has the ordinary callable type a program could also use in a variable. For a getter, compare the function it returns. An explicitly `any` field or getter result defers even callability. Reading, saving or calling a replacement performs ordinary property lookup. The call retains its actual receiver and evaluates the arguments once. A saved function keeps its identity.

## What a concrete promise adds

Suppose a grandparent declares `handle(x: Dog): string`, and the intermediate class adds `handle(x: any): string`. Both arms are visible. A field or getter supplying only `(x: string) => string` would turn a promised call with a `Dog` into a parameter failure. Refuse the replacing declaration. The answer also holds with the two declarations in a single overload group. An intervening ordinary JavaScript replacement which ends overload inheritance changes the effective group.

| Situation | Consequence |
| --- | --- |
| A base parameter is `any`, with another concrete parameter, a required result, or another overload | Only the gradual position is deferred. Check the other established parts by the ordinary function-signature rules. Reference positions keep their permission and target requirements. |
| The replacement explicitly requires `this` | The actual instance must meet the receiver requirement. A function with no receiver requirement can be called as a member. Reading through a base method type retains that view’s extraction rules. |
| The descriptor has a setter but no getter | Reading it supplies `undefined`. It cannot meet a participating method’s call requirement. A getter/setter pair supplies the getter’s result. A later effective method and an own storage field keep their normal precedence. |
| The type of the whole read is `any` | The actual value can be a function or a noncallable. An unannotated storage slot imposes no new callable boundary. If an erased replacement returns a `Cat`, receiving the result as `Dog` fails. Receiving the result as `any` can expose the `Cat`. |
| A generic or imported base supplies a parameter | Complete the class arguments and preserve producer identities. A method promising `<T>(x: T) => T` needs a callable supporting that generic signature. Its own `T` is already bound even if the enclosing class also takes arguments. A closed contradiction is a static error. An erased application may throw before static initialization. A later valid specialization of the same family remains available. |
| A partial adds the promised method | Check the first affected field or getter when the two declarations meet. A typed replacement also has to preserve a method that arrives later. Source-known conflicts can be diagnosed before evaluation. Across separately evaluated modules, the second publication fails. Sibling methods in a failed partial stay uninstalled. |

## Alternatives and design criteria

| Criterion | Consequence |
| --- | --- |
| Usefulness and expressiveness | An adapter can expose the same callback through a field, a lazy getter or an ordinary typed binding. A base author who needs to guarantee a domain to a caller can name it, or declare distinct concrete overloads alongside a gradual fallback. |
| Ergonomics and tooling | Signature help can show every inherited concrete arm and identify the one a replacement fails. A parameter spelled `any` explains why a call can reach the narrower implementation. The help text can distinguish that case from a read whose whole type is `any`. |
| Correctness and safety | Checking every visible arm catches a concrete promise hidden by the nearest declaration. Checking both module orders prevents a bad registration from succeeding because the subclass loaded first. Receiving a result at its declared destination preserves the existing boundary for an erased call. |
| ECMAScript compatibility and adoption | Requiring every `any` parameter to accept every JavaScript value would reject existing partly typed adapters, even those used only with strings. Eagerly reading a getter at class definition could throw or perform work before there is an instance. Wrapping each read would change equality and saved callbacks. The selected rule keeps those observations. |
| Coherence and composition | Apply the same signature relation used for function values, with the receiver supplied by a member call. Array rests, omissions, independent arms and generic arguments retain their own obligations. A setter-only property has the same read outcome it has in JavaScript. |
| Prior art and limits | Python’s gradual typing distinguishes consistency with `Any` from subtyping. Dart normally requires a sound override parameter and offers explicit covariant checks. TypeScript documents compatibility choices that admit some unsafe function assignments. These are alternatives for describing an argument boundary. JavaScript getters, partial registration and evaluated class identities add observable requirements here. |
| Production performance and resources | Use the declared member types and effective keys at class or partial publication. A reverse link needs the affected key and type obligation. It need not retain the descendant instance or run user code. Calls keep their ordinary cost. At 64 valid and 64 invalid calls, the getter runs 128 times and the replacement body runs 64 times. The equivalent field adds no getter calls. These are invocation counts. |
| Specification, evolution and other consequences | Treating `any` as permission to discard the whole method would allow a separate concrete overload to disappear. Banning all replacements would remove lazy access and stored callbacks. A distinct future type promising acceptance of every value would have to work through function assignment and later field writes as well as inheritance. |

The callable comparison and the read operation have separate precedents. [Python’s gradual consistency relation](https://peps.python.org/pep-0483/#summary-of-gradual-typing) | [Dart override parameter types](https://dart.dev/language/type-system#use-sound-parameter-types-when-overriding-methods) | [TypeScript function compatibility](https://www.typescriptlang.org/docs/handbook/type-compatibility.html#comparing-two-functions) | [ECMAScript OrdinaryGet](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget)
