# First inherited overloads on saved methods

A plugin may introduce the first method of a name on a base after consumers have already saved a derived method. Successful registration gives the original, admitted derived function the compatible overloads. A call selects the body for its arguments and receiver. The time at which the program read or bound the function does not select a version.

```js
class Base {}
class D extends Base {
  n(i: uint8): string { return "derived"; }
}
const d = new D();
const { n: saved } = d;
const bound = saved.bind(d);
const first = Reflect.typeOf(saved);

partial class Base {
  n(word: string): string { return "base"; }
}

[d.n(word: "s"), saved.call(d, "s"), bound("s")]; // All three return "base".
saved === d.n;                                     // true
Reflect.typeOf(saved) === first;                   // false
```

On the pulled engine the named call was an early error. The saved and bound calls each threw a TypeError at invocation. Moving the extension above the derived declaration made all three calls work. Either order now reaches the same bodies. Reflection before first registration describes the earlier one-arm type. Reflection after it and runtime admission to a string callable describe the newly available arm.

## What a call promises

A derived method accepting every `Animal` and returning a number may already have been assigned to `(this: any, a: Animal) => number`. A later base overload for `Dog` may return 8 where the derived body returned 7. The earlier assignment promised a number and still receives one. Changing the new result to a string makes that registration invalid. A known conflict in ordered source produces an early diagnostic. A computed key whose value first establishes the conflict at runtime rejects the whole registration. The saved function still returns 7. Equal parameter lists keep the nearer override. Disjoint lists remain callable through either route.

Initialization makes a second distinction. Suppose an intermediate base already declares `n(string)` and a derived class declares `n(Animal): number`. Its static block saves the method and then throws. A subsequent partial may add `n(Dog): string` above the intermediate class. The intermediate class accepts it. The escaped function still returns 7 for a dog and still reaches the original string arm. If the partial executes in the static block, the derived class fails its final compatibility check with the same observable result. A successfully initialized derived class would instead make the incompatible registration fail. An invocation during initialization can use the inherited group available when the method formed.

## Competing rules

| Criterion | Fix membership at class creation | Replace the derived property on registration | Extend the admitted function in place |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin can add a base method, but existing subclasses must be rebuilt to use it. | A fresh lookup works. Previously bound callbacks need re-registration. | Ordinary, exported, bound and destructured callbacks reach the compatible extension. The consumer needs no wrapper. |
| Ergonomics and tooling | Source order or an import reordering silently changes what a subclass can call. | The displayed signature depends on which function a variable captured. | Signature help can add known preceding declarations. An earlier Type Object remains a stable record. A missing receiver and an incompatible declared result retain distinct diagnostics. |
| Correctness and safety | Earlier returns hold. An explicit base read can already select a different body. | Both versions require overlap and result checks. A saved and a fresh call can disagree after the same registration. | Check argument and return obligations before publication. Activation follows successful class admission. The failed-class callback distinguishes this rule from unconditionally following a live ancestor. |
| ECMAScript compatibility and adoption | Original equality and source survive. A previously rejected valid extension requires a new class. | Breaks equality and Map keys and can require changing a frozen descriptor. A generic wrapper also changes async and generator identity. | A single written method preserves its function object, source, private receiver behavior and generator prototypes. Programs relying on failure of a newly valid call now reach the registered body. A caller wanting a fixed policy can express it in its own wrapper. |
| Coherence and composition | Results depend on whether a plugin ran before the declaration. | Results depend on when a callback was captured, including across re-exports. | Instance and static sides and distinct Symbols stay independent. Generic applications join only matching parts. A skipped declaration and an unexecuted sibling supply no new arm. |
| Prior art and its limits | Julia gives method visibility an explicit world-age boundary. A method read in ECMAScript captures a function value. | ECMAScript permits explicit assignment to a writable property. A declaration on a base performs no such assignment on the derived class. | ECMAScript defines the receiver of a bound function and a generator's result prototype. Rust coherence illustrates rejecting overlapping commitments at definition. Rust's closed implementation constraints do not supply JavaScript's publication timing. |
| Production performance and resources | Cheap immutable caches, at the cost of rebuilding subclasses and clients for a plugin. | Registration must discover or lazily materialize replacements. Both old and new functions and their caches may stay live. | An implementation can index the affected property key and guard call caches. The reference interpreter validates the affected summaries, activates still-live methods and uses the same overload selection for calls and reflection. Initializing classes keep a temporary list of inherited groups. |
| Specification, evolution and other consequences | Requires a separate explanation for the group visible to a saved derived call and to `super`. | Requires rules for updating descriptors, old aliases, and independent module consumers. | Specify membership at invocation, compatibility and class admission at publication, and stable identity at property reads. Implementations can choose how to represent or invalidate the group. |

Explicit versioned calls are a broader alternative. They would need to carry a version through erasure, calls from ordinary JavaScript and module boundaries. Julia documents an explicit way to call the latest method version. Here a version at capture would change the outcome of both compatible calls in the opening example and expose a second call policy to every callback consumer. The in-place rule accepts those calls while preserving the result contracts already promised.

## Observable boundaries

- Initial overload `length` uses the smallest minimum arity at formation. A two-argument method formed with an existing one-argument base arm starts at one. When the base arm arrives later, a saved two-argument binding keeps length two. The replay changes the original method's length to a non-configurable 41 and successfully calls the new arm without rewriting it.
- A singleton async method remains an AsyncFunction. A generator or async generator retains its own generator prototype and source. Invoking an inherited generator uses the selected declaration's result prototype. The Module controls await values and advance both generators.
- A runtime Proxy or getter can mask an inherited group. Finding eligible arms runs no getter or Proxy trap. Explicit JavaScript assignment can change what a fresh read returns. If the program overwrites the derived property itself, an older saved function and that replacement remain distinct.
- The source-order check can use a matching unconditional declaration that precedes a read, including the taken side of an optional chain. Eager module dependencies outside a cycle can establish that order. A source merely linked as a sibling provides no such evidence. Independently evaluated consumers observe a registration that completed even if its module later threw. The graph replay records body entry for each module, including absence of any consumer body when a check fails.

## Implementation and cost

The interpreter retains compatibility summaries on the class family. Reverse links lead to affected declarations for the same property key and side. The links to participating method objects are weak. Dropping a reference to a function cannot make a conflicting declaration valid. A surviving function can gain a dispatch entry without changing an ordinary JavaScript descriptor or installing a wrapper. A selected declaration enters its body once. A separate recursive method call dispatches again.

The checker resolves the actual class and generic arguments at the read. It considers preceding parts of that activation and published top-level declarations supported by module order or successful execution. The dependency walk is cached within one check. The interpreter looks up the eligible inherited declarations at invocation or reflection and resolves each signature in the environment of its declaration. Lookup stops at masking descriptors. The cost grows with affected descendants at publication and with inheritance depth and candidate signatures at observation. Ordinary unannotated methods acquire no dispatch entry.

Whole-Script median milliseconds in the reference interpreter, with one warm-up and five fresh-realm runs for each row and condition. Each descendant performs two calls and two type observations. The original and patched engines ran in separate Node processes.

| Descendants | Original, no extension | Patched, no extension | Original, with extension | Patched, with extension |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 110.05 | 65.46 | 67.99 | 56.64 |
| 4 | 118.95 | 82.93 | 65.89 | 60.41 |
| 16 | 87.32 | 88.02 | 95.92 | 95.60 |

With 16 descendants and the extension installed, the patched engine entered 16 original bodies and 16 added bodies. On the original engine all 16 attempted added calls threw. Both engines observed identical current type objects for the saved and fresh reference in all 16 pairs. Wall times include parsing, checking, computation, exceptions and realm setup, and vary with host load. They do not establish isolated registration latency, retained memory or production throughput. Guarded and method-generic arms and user-code-dependent conversions remain separate design questions.

[ECMAScript bound function calls](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-bound-function-exotic-objects-call-thisargument-argumentslist) | [ECMAScript generator functions](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-generatorfunction-objects) | [Rust implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) | [Julia method redefinition and world age](https://docs.julialang.org/en/v1/manual/methods/#Redefining-Methods)
