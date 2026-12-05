# Publishing a partial class

A partial declaration adds its members together. A key or decorator can call user code, form another class, or register another partial. That code sees the class as it stood at the start of the declaration, plus independently completed changes. A key is evaluated once per matching application. If the last application fails, none acquires this declaration's methods, operators or reflection entries.

```js
class Box<N: uint8> {}
const One = Box.<1>, Two = Box.<2>;
let reads = 0;
function key() {
  reads++;
  if (reads === 2) throw Error("second application");
  return "label";
}
function extend(T) {
  partial class T<_> {
    first() {}
    [key()]() {}
  }
}
try { extend(Box); } catch {}
// reads is 2. Neither prototype owns "first" or "label".
```

On the pulled engine both prototypes acquired `first`, and the first key could already observe it. A rollback after the second exception can remove a property while another module still holds its function. If the key registers a separate partial for the same name and that registration succeeds, undoing the entire prototype also erases a valid update. Delaying publication preserves both ordinary observations.

## Contracts at the evaluated name

Suppose a subclass promises that `m(Animal)` returns a number. A partial on its base evaluates a key to `"m"` and adds an implementation returning a string for a `Dog`. Calling the key establishes which overloads meet. The registration checks the proposed winner against the existing result promise and throws before publishing any of its members. A different Symbol, a different class identity, a disjoint input, or a compatible result can each change that judgment. The same rule applies on the static side. In separate module evaluations, the declaration that combines the incompatible arms fails. An earlier successful partial survives a later subclass failure.

Evaluate a method with its actual class home, lexical environment and private names. Hold its descriptor and declaration until registration succeeds. A decorator receives the evaluated key. Existing references still reach previously published methods while it runs. A subclass or application created by a callback participates in final validation. A nested declaration can claim a name first. The outer declaration then fails and the inner method remains callable.

Aliases and re-exports identify the same class. A Proxy or bound constructor has its own identity. Previously a Proxy could accept an instance method forwarded to the class's prototype and refuse a static method in its definition trap. Calling the trap speculatively can publish an observable change. Unwrapping the Proxy silently would instead bypass the handler chosen by its author. A partial therefore targets the class itself and rejects a forwarding constructor before invoking a target property trap. An intrinsic such as `Array` remains a valid target. Adding an index must respect the length descriptor and a prototype's acquired storage contracts. An ordinary string-named method still works on an array prototype with typed elements.

## Design criteria

| Criterion | Publish sequentially | Publish, then roll back | Stage one declaration | Publish a new class version |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A later key can call an earlier new method. Consumers can also acquire an incomplete extension. | Allows the same intra-body calls; a consumer can retain an operation from a rejected extension. | Supports runtime names, decorators, overloads and wildcard applications as one installable extension. A dependency that must already be callable belongs in the primary class or a separate prior partial. | Readers can choose a stable revision. Existing plugins would have to pass the new constructor to consumers. |
| Ergonomics and tooling | A caught exception leaves the caller guessing which members exist. | Ordinary reflection after failure may hide a callback obtained during evaluation. | The declaration's completion predicts what lookup and reflection expose. A corrected declaration can use the rejected names. | Tools must track which revision each alias and existing instance observes. |
| Correctness and safety | A late key can leak a method and expose an overload that violates a derived return promise. | Deleting a property cannot retract a captured function, its calls or their effects. | Check actual keys, both sides, storage and callable obligations before visibility. Each key runs once per application. Independently completed actions survive. | Old consumers keep their contracts, but a version needs rules for instances and calls that cross revisions. |
| ECMAScript compatibility and adoption | Preserves incidental self-observation in the pulled engine, including partial state on failure. | Changes observations after an exception and can erase nested writes if the implementation restores a snapshot. | Keys see the previously published class. Use a direct alias when extending a wrapped constructor. Successful methods keep their home, private access, kind and descriptors. | Returning a different constructor changes identity, existing aliases, prototype lookup and the meaning of a partial with no new binding. |
| Coherence and composition | Last-writer behavior can replace a successfully registered inner method; earlier generic applications may differ from later ones after a failure. | Needs per-write ownership across nested registrations and generic applications; an escaped callable remains usable. | The first completed registration owns a name. Recheck newly formed applications and descendants. The declaration joining incompatible arms fails in either module order. | Revision pinning separates callers, but two successful plugins can leave clients on different versions of the same family. |
| Prior art and its limits | ECMAScript class evaluation supplies source order and home objects; an existing published class offers ways to observe installation that a fresh class usually avoids. | ECMAScript property changes and Proxy traps expose user effects with no general inverse. | Rust checks overlapping trait implementations for coherence. Runtime JavaScript names and late loading require an additional publication boundary. | Julia's world-age rules show how method visibility may vary by execution. Existing ECMAScript class aliases and object identity impose additional obligations here. |
| Production performance and resources | One write per member without a staging buffer. A late failure leaves cleanup to callers. | Keep old descriptors, operator entries and provenance for every changed home; unwind on failure. | Temporary storage grows with changed keys and applications, plus reflection declarations. Method calls incur no publication check. The timings below measure whole-program cost at three sizes. | Old class versions and dispatch state must live as long as clients use them. |
| Specification and evolution | Must specify each intermediate state for observers, reflection and subsequent registration. | Must distinguish reversible declaration writes from arbitrary program effects; references already returned to callers remain observable. | Specify source-order evaluation, visibility at successful completion, and which actions survive. Later guarded-overload and saved-function rules must preserve those observations. | Requires a language-wide revision-selection rule for inheritance, reflection, identity and admission. |

## Alternatives and falsifiers

- **Publish each member immediately.** This minimizes temporary storage. A later key, decorator, or importing module can call a method from a declaration that eventually fails. The two-application example exhibits that difference.
- **Publish and roll back on failure.** Recovering descriptors cannot revoke a callback retained by a key. Restoring a prototype snapshot can also discard changes made by a nested registration. Logging every write still cannot revoke the retained callback.
- **Evaluate once, then publish the whole declaration.** A successful partial becomes visible on all matching completed applications. A failing partial leaves only independent effects. A second key evaluation, a missing independent write, a changed saved return value, or a leaked reflected signature falsifies this choice. The replay includes a storage refusal, a frozen prototype, nested registrations and both module orders.

## Cost of registration

Each Script creates the listed number of distinct generic applications, installs one wildcard partial with two methods, and checks every prototype. In the failure case only the final computed name throws. Timings are medians of five runs following one warm-up in fresh realms and include parsing, checking, evaluation and observation.

| Completed applications | Pulled success, ms | Patched success, ms | Pulled failure, ms | Patched failure, ms |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 58.49 | 50.85 | 55.60 | 58.90 |
| 4 | 80.25 | 52.03 | 61.00 | 60.08 |
| 16 | 68.04 | 66.77 | 95.71 | 90.96 |

At 16 applications both engines evaluated the computed name 16 times, once per application. After that key threw, the pulled engine left the first method on all 16 prototypes. The patch left it on zero. Isolated registration latency and peak temporary memory still need measurement on a production implementation.

## Remaining dispatch questions

The compatible first-base-arm case remains open. After saving a derived method, a later compatible base overload can be reached through `super`; calling the saved function with that argument still throws. Preserving the identity of that function, its reflected signature and its receiver behavior is a separate acceptance test. Guarded or method-generic arms, user-code-dependent conversions, and callable references escaping failed class initialization also need direct experiments. [Saved inherited methods](live-inherited-methods.md) | [Family contracts](partial-family-contracts.md)

[ECMAScript class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation) | [ECMAScript Proxy definition](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-proxy-object-internal-methods-and-internal-slots-defineownproperty-p-desc) | [Rust trait implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) | [Julia method redefinition](https://docs.julialang.org/en/v1/manual/methods/#Redefining-Methods)
