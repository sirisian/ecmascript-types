# Construction effects and native error subclasses

Constructing an ordinary error subclass with a literal message preserves what the checker already knows about the constructor used by a later class. The check belongs at the construction expression. Real message conversion, cause lookup, instance initialization, and changes to a superclass can all execute different code.

```js
class CodeError extends Error { code: uint8 = 0; }
new CodeError("ready");
class NetworkError extends CodeError {}
const e = new NetworkError();
e.extra = 1; // StaticTypeError before the Script body enters
```

The field annotation seals the instance. Removing the middle construction, placing the example in a block, or spelling the original constructor through an immutable alias gives the same diagnostic. Removing the annotation leaves an ordinary JavaScript subclass whose instance can acquire an own property.

## What a construction establishes

1. Capture the value of the constructor operand. Evaluate the arguments left to right. A spread has its own iteration effects. Assignments during argument evaluation keep their ordinary result and timing.
2. Follow the selected default derived constructors at invocation. A default constructor forwards the argument list directly. Each source class in the required case is ordinary, nongeneric and undecorated, with only transparent instance initialization. Plain and explicitly sealed classes qualify. Ordinary methods and accessors wait for a call. Static initialization belongs to class definition.
3. For the original `Error`, six ECMAScript native error constructors, and the proposal's `StaticTypeError`, an absent or established primitive message and absent or primitive options require no guest call during native initialization. The first argument, when supplied and different from `undefined`, is converted to a string. An object in the second position can run code through both the presence test and the read of `cause`. A fresh ordinary options literal with an own data property named `cause` supplies its value directly, even when that value is an object. An empty literal needs proof that its prototype chain lacks `cause`. Later arguments are evaluated even though these constructors ignore their values.
4. Retain the established class bindings across that invocation. A known class or native value can be captured in an immutable alias. A class's superclass value at formation survives later reassignment of the global name. The class function's own prototype can still change before it is invoked. A change to that link can initialize different own fields in a newly allocated object. Once an object exists, a later relink cannot retroactively add those fields.
5. At a module boundary, follow the actual export and evaluation order. An earlier sibling may replace the global before the producer captures its base. A completed producer or immutable exported constant retains its actual capture. Unknown getters, proxies, mutable imports and unrecoverable links keep the run-time boundary available. An independently enforced field contract still applies.

The operation transfers only class-value evidence on normal completion. Receiving checks, construction, allocation, native initialization, field admission and sealing all still execute. `AggregateError` consumes an iterable, and can call its iterator even with a primitive message. Other native constructors require their own argument and protocol analysis.

## A callback that must run

```js
class Closed { code: uint8 = 0; }
class Open {}
let Selected = Closed;
class E extends Error {}

new E("retry", { get cause() { Selected = Open; return 7; } });
class F extends Selected {}
const f = new F();
f.extra = 1; // succeeds on the open class
```

Converting a Symbol message to a string throws before cause processing. An object message may run its own conversion. If `Object.setPrototypeOf(E, Replacement)` runs while evaluating an argument, the already selected constructor is still `E`, and its default constructor calls the new superclass. A checker that accepts every no-argument construction based on the name in the source header gets analogous cases wrong.

## Stack diagnostics

Capturing the creation stack of an error requires no user `name` or `message` access. The interpreter keeps its creation-time heading for ordinary string data. Where formatting requires a getter, proxy or coercion, the first explicit stack read performs it. A successful heading is cached, and a failure propagates at that read. An explicit `toString()` retains its ordinary behavior. Message conversion, reading `cause` and iterating `AggregateError` inputs retain their timing and counts.

## Alternatives and design criteria

The alternatives below cover blanket deferral, inferring transparency from a class or intrinsic name, and attaching an explicit purity or fixed-superclass contract. The chosen rule uses established values at each operation.

| Criterion | Decision and tradeoff |
| --- | --- |
| Usefulness and expressiveness | An error can carry a native message and typed application fields. The ordinary allocation above keeps typo detection. Blanket deferral loses it. A purity declaration would require new annotations on library code, including for operations whose effects vary with their arguments. |
| Ergonomics and tooling | A tool can underline `extra` at the write and offer the declared `code`. A developer who intended a new field can declare it. Names alone would make identical-looking diagnostics unreliable after rebinding. An unconditional warning would also flag the successful callback example. |
| Correctness and safety | Keep the callee, captured native value, live super link and resulting instance separate. An object message or options can change the later heritage, throw or re-enter. Constant class bindings can still refer to mutable function objects. A frozen-superclass rule could remove that uncertainty only by changing the semantics of existing objects. |
| ECMAScript compatibility and adoption | Untyped open subclasses retain their writable properties. Default forwarding, native messages and causes follow ordinary ECMAScript. Typed code can move a proven invalid write to source checking. Eager diagnostic formatting used to run getters as a side effect of construction. Moving it to an explicit stack read restores the constructor's observable order. |
| Coherence and composition | Script, block and linked-module uses agree when the same values are established. A saved intrinsic remains usable after a write to the global. A mutable import and completion of an already evaluated producer can legitimately differ. Generic application, decoration, explicit bodies and iterable-taking natives have additional operations to account for. A class-wide purity flag obscures these distinctions. |
| Prior art and its limits | ECMAScript specifies default derived forwarding and the separate message and cause operations. V8 separates capturing a stack from formatting it. Rust's struct expressions also separate a fixed nominal constructor and its supplied fields, and inherent implementations can define arbitrary associated functions. Rust's nominal construction provides no precedent for freezing a JavaScript superclass or ignoring a property getter. |
| Production performance and resources | The checker can share its binding and module effect analysis, cache the native identity at each capture, and reuse published class records where their base still applies. The reference implementation can scan a source prefix for each distinct candidate construction and walk the linked sources for a foreign inventory. Many separate sites can cost more than one loop site. The cost is checking time. Execution reuses the class formation record and stores its original superclass there. Error stack capture can use two ordinary-data walks, with work proportional to prototype depth, and defers formatting requiring guest code. There is no added instance field, allocation guard or specialization in the emitted program. The replay measures observable interpreter operations, not optimized engine throughput. |
| Specification, evolution and other consequences | The required ordinary cases are portable and testable. An unknown effect keeps the established dynamic boundary. Defaulting all constructions to opaque is simple but moves an error into executed code. Guessing from a name changes valid programs. A future explicit effect system might describe user constructors and factories, but it would also need semantics for arguments, superclass mutation and native hooks. The present rule needs no new syntax and leaves that extension open. |

ECMAScript defines the default constructor, the native error family and cause installation. V8 documents its stack-formatting boundary. The Rust Reference specifies struct expressions and associated implementations. [ECMAScript class definition evaluation](https://tc39.es/ecma262/#sec-runtime-semantics-classdefinitionevaluation), [Error construction](https://tc39.es/ecma262/#sec-error-message), [native error construction](https://tc39.es/ecma262/#sec-nativeerror), [cause installation](https://tc39.es/ecma262/#sec-installerrorcause), [V8 stack traces](https://v8.dev/docs/stack-trace-api), [Rust struct expressions](https://doc.rust-lang.org/reference/expressions/struct-expr.html), [Rust implementations](https://doc.rust-lang.org/reference/items/implementations.html).
