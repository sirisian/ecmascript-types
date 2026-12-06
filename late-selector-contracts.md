# Late publication of selector contracts

A plugin can add a typed method to a class after a subclass has saved a specialization of the same method. Which promise does the callback make? If the base requires a result greater than its specialization argument, 9 is a valid return for 4 and a contract violation for 10. The order in which the plugin and subclass loaded should not change that result.

```js
class B {}
function make(P) {
  return class extends P {
    m<_>(x: any): number { return 9; }
  };
}
const D = make(B), d: any = new D();
const low = d.m.<4>, high = d.m.<10>;

function install(P) {
  partial class P {
    m<const Limit: number>(x: any): number where return > Limit { return 9; }
  }
}
install(B);
low.call(d, 0);  // 9
high.call(d, 0); // TypeError after the body returns
```

The class captures the constructor it extends. Registration supplies the method on the constructor the plugin actually received. Both methods use the same property key and placement. The subclass chooses its body with its own selector. On their shared specialization inputs it owes the base the applicable callable contract. The base body is never invoked to check its promise. A saved specialization still compares equal to a fresh lookup at the same admitted inputs when that lookup succeeds.

## Which inputs share a promise?

| Declaring selector | Child selector | Consequence |
| --- | --- | --- |
| `<const N: number>` | `<_>` | An application at 10 reads the base's numeric 10, even if neither the child nor the caller has a name for it. |
| `<uint8>` | `<string>` | Each method can state its own entry and result type. No application can match both fixed types. |
| `<uint8, _>` | `<_, string>` | Both match `<uint8, string>`. The child must preserve the base promise there. At `<uint16, string>` it has only its own promise. |
| `<Map.<uint8, const V>>` | `<_>` | The base's clause applies when the key component matches. The base's declaring environment supplies the fixed type and binds the matched value component. |
| `<_>` followed by a middle `<string>` | Final child `<_>` | Only the string application reaches the distant promise. Replacing the middle selector with a getter ends that method lookup. |

A forwarding method can admit new inputs. If the root tests `x > 1` at `<uint8>` and the middle method accepts `<_>`, the middle method also admits `<string>` with no such entry restriction. A grandchild that requires `x > 1` on `<string>` is a strengthening. A grandchild that repeats the test only on `<uint8>` preserves the original entry. A plugin cannot retroactively legitimize a class already rejected when it met an unrestricted parent.

Two outcomes are observable at publication. A class formed after a conflicting plugin throws while the successful plugin retains its members. A conflicting plugin arriving after the class throws before it publishes any member, including on other completed applications. A later compatible plugin can use the same names. A computed key runs once per member and application. The resulting String or Symbol establishes whether the methods meet. Distinct Symbols with the same description remain independent.

A later partial can also interpose a method on a class that already exposes an inherited selector. Its installed descriptor must continue to admit the previous specializations with their contracts. A wildcard can cover a numeric selector. A string-only selector or an accessor would take the numeric applications away. Checking this at registration protects both callers of the target and callbacks already saved from a descendant.

## Design criteria

| Criterion | Freeze obligations when saving a function | Apply every same-name ancestor's promise | Preserve the promise on the common inputs of each method along the actual path |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A callback captured before a compatible plugin can return a value its current class contract forbids. | Disjoint plugins with different result types become incompatible. | Supports stored callbacks, plugin-defined methods and broader replacement selectors while protecting callers on the shared inputs. |
| Ergonomics and tooling | To predict a call, a reader must know when the callback was saved. | Names give a simple lookup but a diagnostic can refer to an unreachable ancestor. | Show the key, side, applied type arguments, stating declaration and the incompatible entry or result. A loader can handle a publication failure. A caller can distinguish a refused entry from a failed result after body effects. |
| Correctness and safety | Old callbacks bypass a later specialization filter or result promise. | A middle method can exclude an argument that blanket inheritance would still constrain. A distant restriction can also conceal entry strengthening in a newly admitted region. | Check a real shared domain, preserve the intermediate selections, and retain the obligations of each entered invocation through return, fulfillment or final iterator completion. |
| ECMAScript compatibility and adoption | Ordinary identity is easy to preserve but calls through equal references would require historical contracts or new wrappers. | Can execute a different check after suspension or attribute an unrelated factory's lexical state to a call. | Retain function identity, evaluated property keys, actual superclass, lexical environments and normal effects. Earlier code which returned 9 for a bound of 10 through an erased reference now gets a catchable TypeError. |
| Coherence and composition | Load order changes the contract of a live method. | Collapses distinct placements, selector domains or dynamic family activations unless each is modeled separately. | Instance and static sides, weak descendant registration, independent applications, lookup masks and the declaring selector's own bindings compose. Active calls retain the contract already admitted. |
| Prior art and its limits | Julia's world-age behavior shows that fixing method visibility for running code is a meaningful design, with a visible timing consequence. | Rust's coherence rules treat a shared possible instance as significant. A common spelling by itself provides no overlap evidence. | Use ECMAScript's actual heritage and home object, and distinguish the lifetime of an entered invocation from that of a saved JS function. Neither Rust nor Julia specifies these JavaScript publication semantics. |
| Production performance and resources | A cheap snapshot shifts cost to identity or forces stale applicability. | Scanning and retaining every class by name adds unrelated registration and call costs. | Index by actual family, side and key. Persist the path needed by a live method and match it on the concrete inputs. A declaring method may be held by a live callback. Reverse registration must not retain a descendant constructor just to preserve a proof. The number of relevant declarations and path length still matter. |
| Specification and evolution | A revision captured on read would become part of specialization semantics. | Additional exceptions would be needed for overridden arms, disjoint domains and suspension. | State when registration checks, which arguments reach each declaration and which activation owns the result. Expand overlap proofs when shared input or disjointness is justified. Reopen the rule if the same admitted inputs and path yield different observable obligations for two equal saved functions. |

Deferring every conflict until a call makes the plugin appear to have registered successfully and leaves its other members installed. A separately typed consumer may already depend on the incompatible declaration. Checking compatibility when the families meet makes the failing declaration identifiable and permits atomic publication. A runtime result can still fail when the result value is actually produced.

The prior-art comparison uses the actual heritage read and method home in ECMAScript, the Rust definition of overlapping implementations and Julia's documented visibility of newly defined methods. [ECMAScript class definition](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation) | [Rust coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) | [Julia method redefinition](https://docs.julialang.org/en/v1/manual/methods/#Redefining-Methods)

## Evidence and boundaries

The reference implementation admits a lone annotated concrete selector to the class-family contract checks. It compares equal ordinary parameter types. Simple fixed arguments, primitive domains, fixed arities, aligned variadic ends and known nested components can establish disjointness without running a builder. A transparent lexical alias can supply a fixed type. Where the implementation lacks a disjointness or implication proof, it can refuse a declaration with incompatible apparent contracts. This is a limitation of its proof procedure. Decorated and multi-arm groups can require further evidence. The design does not depend on exhaustive inference from selector spelling.

The ten previously failing module graphs now complete in both publication orders. Interleaved async, generator and async-generator calls also distinguish an old invocation from a new one through the same saved function. Additional controls cover static methods, computed Symbols, an intervening accessor, borrowing after replacing the descriptor, factory-created families, registration from inside a body, and rejection across several already formed applications.

Competing cases expose a distinct question. A base group with a general `<_>` requiring `return > x` and a more-specific `<uint8>` requiring `return < x` returns 9 for `m.<uint8>(12)`. Requiring both clauses on the child rejects that valid result. The measured late group can also omit both checks. Future group association must identify which promise the base would publish for the same arguments, including specificity, owner fallback, eligibility and ordinary argument routing. A false filter on the more-specific case lets the base fall back. In three calls the base returns 9, returns 9, then throws; a direct child throws on all three and a late child returns 9 on all three. An ambiguous base throws before either body runs, but the direct child's body runs on that input and the late child accepts it. Routing two ordinary argument types also exposes a missed base result check. These reproductions distinguish eligibility, selection, entry and result checking. The single-declaration case has no competing base winner.

A covering wildcard can now become the first own method of either a directly declared intermediate class or its factory-created equivalent. A reference saved from the inherited descriptor continues to call the base. A new lookup selects the installed method. A descendant that already supplied its own function keeps that function and the applicable inherited promises. [Method ownership in partial classes](partial-member-ownership.md)

A competing group contributes only its winning promise. An ambiguous application stops before the child body. [Inherited method selection and completion](inherited-method-completion.md)
