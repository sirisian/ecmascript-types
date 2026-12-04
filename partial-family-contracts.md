# Class families and partial registration

A library can export a subclass while a plugin extends the base in a different module. When the two declarations would give the same call incompatible results, the declaration that brings them together fails. The decision depends on the superclass the subclass captured and the constructor the plugin actually extends. It also applies to constructors created by separate evaluations of one class expression.

```js
class Animal {}
class Dog extends Animal {}
class Base {}
function child(P) {
  return class extends P { n(x: Animal): number { return 7; } };
}
function install(T) {
  partial class T {
    fresh() { return 1; }
    n(x: Dog): string { return "dog"; }
  }
}
const D = child(Base);
const d = new D();
const saved = d.n;
install(Base);                         // TypeError
```

The saved method promised a number on a dog. If the plugin succeeded and the dog overload won, the same call could return a string. The failed registration leaves both proposed methods absent from the base. Moving `install(Base)` ahead of `const D = child(Base)` moves the error to subclass formation. The completed registration then stays installed. Returning a number for a dog, accepting only strings, or extending a different constructor permits both declarations. Re-exporting the base under another name preserves the verdict.

## Choosing when to reject

| Language design criterion | Validate when a method is called | Check a weak list of descendant constructors | Check retained method obligations when a declaration joins |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin loads, but a previously accepted callback can fail on a valid input. | Supports independent plugins while each relevant constructor remains reachable. | Compatible plugins compose across modules. An existing callback keeps its promised result. |
| Ergonomics and tooling | The consumer encounters the failure, possibly long after loading the plugin. | Retrying the same load after garbage collection can change its result. | A loader can catch a conflict at registration. A subclass author can see it at class formation. An early error remains available when source establishes the conflict. |
| Correctness and soundness | A return check protects one caller. Ambiguity or selecting a different body can still change effects. | Dropping the last constructor reference can drop a previously established obligation. | Keep both directions of result substitutability, exact overrides and omitted arguments. Recheck before class publication if static initialization registers another partial. |
| ECMAScript compatibility and adoption | Adds checks to calls through methods already passed around. | Uses actual constructors, but makes a language-level TypeError depend on host collection. | Use captured heritage, property keys, registration order and ordinary static initialization. Previously accepted conflicting declarations now throw. Compatible programs retain their functions and descriptors. |
| Coherence and composition | The same plugin can appear valid in one consumer and fail in another. | Re-exports and distinct activations work until an entry disappears. | Key by actual family, instance or static side, and property key. An intermediate replacement ends inheritance for that key. A closed generic application contributes its own method contract. |
| Prior art and its limits | Julia specifies which method definitions an execution can see. ECMAScript does not give JavaScript callers such a version boundary. | ECMAScript permits a host to keep a weakly held value for an unspecified time. A weak reference cannot supply a stable admission rule. | Rust checks overlapping trait implementations for coherence. JavaScript can compute the superclass and register an extension during evaluation, so a source-only overlap rule is insufficient. |
| Production performance and resources | Recurring work moves onto calls, including calls far from a plugin. | Storing weak references is cheap, but scanning dead entries and missing obligations both matter. | Search affected key paths on registration and new class formation. Ordinary invocations do no reverse lookup. Retained signatures cost memory on a long-lived base, particularly when they mention distinct nominal types. |
| Specification and evolution | Requires specifying which call discovers an invalid declaration and which earlier effects stand. | Requires defining program behavior in terms of collection or retaining extra evidence anyway. | Specify an observable declaration boundary, independent of the storage representation. An implementation may intern equivalent obligations if selectors, masks, identities and future registration results remain distinguishable. |

ECMAScript supplies the evaluation order and the limits of weak-reference observability. Rust coherence and Julia method visibility address different parts of the problem. The declaration-time rule above extends those precedents to JavaScript partial classes. [ECMAScript class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation) · [ECMAScript weak references](https://tc39.es/ecma262/multipage/managing-memory.html#sec-weak-ref-objects) · [Rust trait implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) · [Julia method redefinition](https://docs.julialang.org/en/v1/manual/methods/#Redefining-Methods)

## Where class formation and registration meet

- An ordinary subclass with an incompatible method fails after its member keys have been evaluated and before its static initializers run. If a static block itself registers the conflicting partial, registration succeeds first and the class then fails at publication. A separate class that throws during initialization leaves no completed descendant obligation.
- A class expression evaluated twice creates two families. If the subclass captured the first, extending the second can succeed. An intermediate field, accessor or replacing untyped method ends the participating path. An intermediate ordinary method taking a disjoint argument preserves the other inherited arms.
- A generic family contributes the obligations of its completed applications. If applications 8 and 9 already exist and a partial matches both, a known conflict on 9 must leave both unchanged. A partial restricted to 8 can still succeed. A fixed numeric pattern uses the value parameter's admitted domain.
- The engine retains signature summaries and links between the affected keys. There is no reverse constructor list to enumerate on a method call. The summaries may themselves refer to nominal identities. Repeated, distinct closures under a long-lived root remain a memory-cost question. A weak-only host model lost its entry after a collection opportunity. The engine's separate-Script probe still rejects the conflicting registration after the caller discards the subclass and the host requests collection. That experiment does not identify which engine objects were reclaimed.

At 64 descendants from one factory, median whole-Script time for a disjoint arm on the same key was 82.16 ms on the pulled engine and 79.94 ms on the reviewed engine. With no registration it was 78.76 ms and 79.70 ms, respectively. Each median covers five runs after one warm-up. The samples overlap and include parsing, checking, realm creation and execution. They support no speedup claim. A production implementation still needs measurements of retained memory, long-running class factories and registration latency in isolation.

## Remaining experiments

When checking can establish a computed key, a conflicting partial fails before its first member is installed. A partial whose key is known only by calling a function still admits an incompatible arm in the engine. Stage evaluated keys once in source order and test that a conflict on a later method leaves earlier methods on every matching application unpublished. Include a throwing key and a nested successful registration to distinguish observable user effects from the rejected declaration's publications. Method guards, conversions that depend on user code, and promises escaping an abruptly completed class require their own evidence.

A compatible first base overload is reachable through `super`, but a previously saved derived method still rejects its new argument type. Implementing that visibility requires preserving function identity, receiver checks, callable admission, reflection, async and generator behavior, and property descriptors. Any implementation that admits an incompatible arm or changes the previous call's result fails the earlier contract example. Equivalent results under both module orders, including destructuring and a separately evaluated consumer, are the acceptance tests. [Saved methods and later base overloads](live-inherited-methods.md)
