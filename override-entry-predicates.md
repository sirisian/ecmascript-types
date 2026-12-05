# Admission of overriding entry predicates

A caller holding a base method can supply any input its contract admits. An equal-input override can admit additional inputs. When an override states a condition, every independently inherited alternative must imply that condition. A base with an unrestricted alternative accepts zero even if another interface requires a positive argument.

## Two declarations, in either order

```js
class Base {}
function rules(floor: uint8) {
  return {
    install(P) {
      partial class P {
        score(y: uint8): uint8 where y > floor { return y; }
      }
    },
    derive(P) {
      return class extends P {
        score(x: uint8): uint8 where x > floor { return x; }
      };
    }
  };
}
const a = rules(2), b = rules(7);
a.install(Base);
b.derive(Base);  // TypeError at formation. The base accepts 5.
```

`a.derive(Base)` succeeds because its predicate reads the same binding. If the child with floor 7 forms first, it can exist on its own. The later `a.install(Base)` then throws before publishing any of the partial's methods. Saving the child's function before the failed publication preserves that function. Independent modules importing different aliases of the same live binding pass in either order. Reusing one function's syntax with a second mutable binding still fails when both bindings currently hold 2. They can change independently.

A partial and subclass whose conflict is established during source checking receive the existing `rt-inherited-contract` early error. A dynamically formed subclass fails before its static initializers. A known named conflict on a partial precedes unrelated computed members. A key supplied by a function is evaluated once for that attempt. If it identifies an incompatible symbol-keyed member, the partial fails before any staged method is installed. A corrected retry can succeed.

The same key and placement select the relevant overload. A clause-free intermediate method forwards the entry it inherited. A method declared against a base with no such arm has its own unrestricted entry if it states no condition. A later, explicitly stated weakening supplies the entry for comparisons below it. A class created inside an ancestor's static block can escape, so the ancestor must validate that branch before it completes. Failure leaves a separate, already committed partial in effect.

## Which implications count

A repeated predicate preserves selectors, private names, the lexical binding of every external reference and the home of a `super` lookup. Formal and method-generic names correspond by position. A shared `this` expression will use the actual receiver. Two independent method homes can make the same `super.floor` expression read different properties.

For a built-in ordered numeric comparison, the overriding region must contain the inherited region on that input. An override can replace `y > 3` with `x >= 3`. On `uint8`, `y > 0` and `x >= 1` admit the same values. On `number`, the base admits 0.5 and the child refuses it. With fractional endpoints, `x >= 0.25` covers `y > 0.5`, while `x > 0.75` excludes 0.7. Evaluate the two bounds in their declaring applications. A base with a closed value parameter of 5 and one with a parameter of 2 impose different obligations on a child requiring at least 4.

Admission can use stable binding identities, closed numeric facts and the declared domain. The engine can prove a repeated expression without evaluating it. It makes conservative decisions for expressions whose equivalence or numeric representation it cannot establish. A general solver that ran both predicates would run getters early and could observe different values on a later call.

## Comparing the alternatives

The alternatives examined were checking only at calls, comparing predicate text at publication, proving every Boolean implication and checking a bounded set of sound implications when the relationship becomes known.

| Criterion | Check only at calls | Compare predicate text | Prove bounded implications at admission | General Boolean implication |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | Accepts every plugin, including one that breaks a base caller. | Accepts many repeated clauses but misses a renamed input or a wider interval. | Supports both module orders, renamed formals, shared captures and common range APIs. | Could also admit unions of intervals and equivalent expressions written in different shapes. |
| Ergonomics and tooling | A later caller reports the failure far from registration. | Two different factory activations look compatible to the author and to tools. | Reports the declaration that completes the conflict. A tool can show a witness such as 0.5 for a range error. | A solver needs an explanation for each proof or refusal. Authors need to know which expression forms it understands. |
| Correctness and safety | The floor-7 child refuses 5 through a floor-2 base. | The same method syntax can capture two mutable cells that diverge. | Requires each base alternative to imply each stated condition. Numeric proofs use the input domain and lexical facts. | Mathematical implication is sound for a pure, modeled fragment. Arbitrary getters, overloads and mutable bindings prevent a universal proof. |
| ECMAScript compatibility and adoption | Preserves evaluation order but publishes a broken class relationship. | Preserves method identity but ignores lexical environments and live imports. | Checks what is known before an effect. Evaluates a required computed key once and validates its result before publishing. Saved functions preserve identity. | A symbolic solver for a pure subset could fit. Running predicates to gather examples would execute user code at a new time. |
| Coherence and composition | The same caller succeeds or fails according to the concrete subclass it receives. | Renaming a formal can affect admission. Reusing a private spelling can hide a different private name. | Treats overload, placement, specialization and independent interface entries separately. A nearer permitted weakening becomes the entry visible below it. | A larger solver still needs the same binding, application, overload and registration rules. |
| Prior art and its limits | Conventional dispatch illustrates why a base caller can reach a derived body. It supplies no guarantee about a new partial. | ECMAScript's lexical and Module environments distinguish bindings with the same spelling. | Ada's class-wide preconditions illustrate alternative acceptable entries. ECMAScript supplies live import identity and the Number domain. The proposal supplies publication timing. | General refinement reasoning can inform a future pure fragment. Neither ECMAScript environments nor Ada's class-wide contracts establish arbitrary JavaScript implications. |
| Production performance and resources | Cheap publication moves rejection to calls and repeats the exposure for each caller. | Linear syntax comparison is inexpensive, with incorrect acceptances. | Index by key, side and family. An affected partial can visit every relevant descendant. Retain proof facts without keeping its closure alive. Calls need no fresh admission proof. | More symbolic analysis can raise publication time and memory use. A deterministic budget and a language rule for inconclusive cases would be required. |
| Specification, evolution and other consequences | Leaves failure and partial state exposed until a consumer calls a method. | Makes innocuous rewrites observable and later strengthening fixes can invalidate published programs. | A failed publication leaves the family ready for a corrected retry. Additional sound proof forms can admit more programs without weakening the guarantee. | Would need a specified expression fragment, its semantics and a treatment of effects. Those can extend the bounded rule when evidence justifies them. |

Sources for the comparison are the [Ada Reference Manual, section 6.1.1](https://www.adaic.org/resources/add_content/standards/12rm/html/RM-6-1-1.html), [ECMAScript Module Environment Records](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-module-environment-records), and the [ECMAScript Number type](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-number-type).

## Open result guarantee

A base accepts `y > 3` and promises `return > y`. A child can validly accept `x >= 3`. On input 5, a body that returns 5 currently succeeds in both engines. A second control gives the base `return > 4` and the child `return > 0`. The child currently returns 1. Entry admission is now settled for these examples. The result guarantee still needs independent treatment.

Retain every applicable inherited result obligation through the selected body's completion. Compare adding inherited checks with rejecting incompatible stated result promises at admission. Distinguish an exact repeated guarantee from an independent one with getter and body counts. Check both registration orders, multiple inherited results, saved functions, and async or generator completion. Record the accepted domain of each parent when testing inputs admitted only by the child's weakening. A conditional generic override with a `Reflect.isAssignable` filter has a separate result-compatibility question.
