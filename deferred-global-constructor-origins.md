# Deferred reads of Script-global constructors

This continues the [nominal instance-test audit](nominal-instanceof-origins.md). The constructor denoted by an ordinary expression is a value, distinct from a class declaration's type denotation. A deferred body does not capture the contents of a mutable global cell when it is defined.

See [readonly stores after construction](readonly-constructor-origins.md) for the store checks a known invocation can establish and the limits on carrying that evidence into later calls.

```javascript
// Script 1
class C {
  static [Symbol.hasInstance](x: uint8): boolean { return true; }
}
function f(x: string) { return x instanceof C; }

// Script 2, evaluated in the same global environment
C = class {
  static [Symbol.hasInstance](x: string): boolean { return true; }
};
f("s"); // uses the replacement constructor and accepts its argument
```

Script 1 must not be rejected on the assumption that its original hook will receive `x`. If Script 2 instead calls `f("s")` without replacing `C`, the actual hook rejects the argument at runtime. In contrast, adding `f("s")` to Script 1 establishes a source invocation with a known incompatible hook and permits the required pre-body diagnostic. An independently initialized `const Saved = C` captures a value; a later assignment to `C` does not retarget `Saved`.

## Available directions

All directions are evaluated against the same criteria. The recommendation is independent of implementation effort.

| Direction | Ergonomics, autocomplete and wrong guesses | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Discard every mutable global origin when entering a deferred body | Safe but misses the declared hook error even at a plain known source call; equivalent captured aliases behave differently. Completion cannot use otherwise established constructor contracts. | Rust retains item identity across functions, but that does not require losing every JavaScript value fact. | Very cheap; gives up useful checking facts without improving runtime shapes. | Safe against the later-Script false positive, but loses prescribed stable source evidence. | **Reject as the general rule.** It remains the fallback for an unestablished context. |
| Retain an origin whenever the current source contains no write to that binding | Convenient diagnostics become false positives in the two-Script example. Autocomplete could promise members of a constructor no longer selected. | Rust type items are not mutable JavaScript constructor cells. A Rust import alias is not a snapshot of a mutable global variable. | Cheap write inventory, insufficient dependencies for IC or optimization assumptions. | Absence of a local write does not constrain later Scripts, eval or future activations. No liveness authority follows. | **Reject.** A prototype implementation rejected the valid first Script above; the pulled engine accepts both Scripts. |
| Freeze constructor bindings, or make ordinary reads mean the original type declaration | Simple completion at the cost of silently changing familiar assignment and lookup behavior. | Rust's fixed item identity is a useful model for type denotation, not a justification for changing ECMAScript value binding semantics. | Could simplify identity caching but introduces a new language restriction. | Conflicts with mutable class declarations, source-position constructor selection and the distinction between type and value. | **Reject.** This would redesign the language to avoid the proof obligation. |
| Preserve a conditional candidate and validate it at established ordinary invocation contexts | Known source calls recover diagnostics; unused or escaped bodies keep dynamic lookup. Completion uses only evidence valid at the read, and a wrong dynamic argument still fails at its ordinary boundary. | Both ECMAScript and Rust distinguish defining a function from calling it. Rust's item/value distinction helps explain why JavaScript's mutable cell needs additional effect evidence. | Reuses bounded origin and call/effect graphs. Real engines can retain dependency records without public fields, wrappers or per-instance shape changes. A checking fact is not a persistent IC guard. | Includes preceding writes, calls, accessors, conversions, defaults, suspension and repeated activations; unknown or exhausted evidence withdraws the candidate. Captured values remain distinct from future cell reads. Supplies no reference or elision permission. | **Recommend and implement.** |
| Evaluate or replay calls to discover the constructor | Diagnostics can run user code twice or alter the state being checked. | Neither language's normal type reasoning permits speculative observable JavaScript execution. | Requires rollback and still cannot predict a future caller. | Violates evaluation order, effect counts and reference-liveness commitments. | **Reject.** |

Primary references: ECMAScript's [Global Environment Records](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-global-environment-records) separate declarative bindings from object-backed bindings; assigning `globalThis.C` need not change a lexical `class C`. Rust's [use declarations](https://doc.rust-lang.org/reference/items/use-declarations.html) introduce local name bindings for paths, while [static items](https://doc.rust-lang.org/reference/items/static-items.html) describe storage. Neither is an exact analogue of a JavaScript constructor value selected from a mutable global cell. The engine-cost assessment is a design inference, not a measured benchmark or a claim made by these references.

## Invocation and capture boundaries

Preserve a deferred global candidate without treating it as an established origin. At an actual identifier read, require known ordinary invocation sites and the existing effect analysis's stability proof. Once a read establishes and captures a value, a subsequent alias retains that capture independently. Do not use this rule to invalidate explicit source-position assignments merely because an unrelated earlier effect existed.

Generator creation is not body entry. A call to `g()` cannot establish the global constructor that `g` or a helper called by `g` will read when the iterator is later resumed. Async bodies start on invocation, but an `await` retains its suspension barrier. The same rule applies transitively through helper calls. This increment does not add a generator-resumption proof or infer purity from an unknown call.

Argument evaluation and default initialization precede a body's read. Multiple known invocations do not make a write in an earlier activation disappear. Direct eval, indirect eval, dynamically constructed functions, object-backed global replacement and getters retain their existing effects. The checker neither parses dynamic source strings for this proof nor executes a getter to recover an origin. Uncalled and escaped bodies remain open to future invocation contexts; known source calls do not certify every future caller.

Constructor identity and the selected instance-test protocol are still separate. This change recovers a declared hook's argument contract only when the constructor value is established; it does not establish ordinary nominal membership, freeze `Symbol.hasInstance`, or bypass receiving and reference-liveness checks.

## Instance-test fixtures and validation

Three neighboring negative tests previously expected an Early Error from an **uncalled** function reading a mutable Script-global `C`: direct, inherited and specialized hooks. Their original source forms are valid open-context controls, as the two-Script example demonstrates. The negative tests now include a source invocation. The portable corpus also retains the original uncalled forms, immutable aliases and inner self bindings, and checks both later-Script outcomes. These are corrected fixtures plus recovered known-call precision, not three unchanged tests newly passing.

The corpus records body-entry counts, error class and diagnostic code/rule/phase, along with normal results. It covers arrows, async bodies, generators, returned functions, methods, getters, defaults, same-spelled local writes, lexical versus object-backed globals, repeated activations and effect counts. Subsequent Script observations check async continuation results. The broader neighboring suite still has seven baseline narrowing failures; this increment does not erase or reclassify them.

Validation on engine base `491a126440c3b803bbe3cf3acca0cd2e7b8677d1`: all 50 new cases pass; the saved untouched base misses 13 of their required early-diagnostic outcomes. The combined focused gates have 532 passes and the same seven narrowing failures across 539 tests. The engine bundle and strict spec build pass. The compiler retains its 37 baseline diagnostics and the changed-source lint comparison retains 68 baseline findings, with no added findings. The full extension suite is deferred.

## Direct construction

The same binding can supply two different constructors over a Script's lifetime. Each `new` checks the value read at its own operand. That read precedes argument evaluation. A write while computing an argument can change the next construction.

```javascript
// First Script
class C { constructor(n: uint8) {} }
function make() { return new C("s"); }

// Later Script in the same realm
C = class { constructor(s: string) { this.text = s; } };
make().text; // "s"
```

The first Script can define `make`. If the later Script calls it before replacing `C`, the original parameter rejects the string at runtime. If the first Script calls `make()` immediately after its declaration, the established constructor gives an Early Error before that Script starts. A top-level `const Saved = C` can retain that contract in an unused function. A `const Saved = C` inside the function captures the value when the function runs.

| Direction | Ergonomics and completion | Prior art, including Rust | Real-engine cost | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Recover the declared class whenever the operand has its name | Signature help can suggest the wrong parameter and reject valid code before it runs. | A Rust struct constructor denotes an item. An ECMAScript expression can read an assignable cell. | A name lookup is cheap. A cache keyed by the old declaration would need a value guard. | Carries obsolete parameters, abstractness and instance fields past a write. The declaration cannot certify a reference. | Reject. The two Scripts above demonstrate the false positive. |
| Require one exact class for every construction judgment | Fixes the stale declaration but drops diagnostics on independently captured conditional arms and on an explicitly typed constructor parameter. | Rust's function pointers retain a signature across choices of function item. ECMAScript also permits values from different declarations to meet the same construct signature. | Requires little analysis. It discards useful input to existing checking and specialization. | Loses required checks on known alternatives and explicitly written contracts, including reference parameters. | Reject. One class identity is a stronger premise than those checks require. |
| Use the operand's established class, the existing rule for conditional alternatives, and any independently written contract | Signature help can show the selected or explicitly promised parameters. A wrong guess at an open read fails at the reached boundary. | ECMAScript captures the constructor before evaluating arguments. Rust distinguishes a constructor item from a value used to call it. JavaScript adds mutable bindings and later Scripts. | Reuses source-position and bounded alternative analysis. It adds no wrapper, instance field, shape transition or runtime lookup. An optimizer specializing on identity still needs its usual guard. | Parameters, abstractness and an inferred exact result follow the selected origin. A written receiving type or construct signature and all reference-liveness checks continue to apply. | **Recommend.** This preserves each obligation with the evidence that establishes it. |

A known call establishes enough context to diagnose the constructor arguments there. Function return inference and unannotated locals can publish contracts that apply on subsequent activations. Those contracts need evidence that survives the next call.

```javascript
// First Script
class C { tag: uint8 = 1; }
function make() { return new C(); }
String(make().tag); // "1"

// Later Script
C = class { tag: string = "replacement"; };
make().tag; // "replacement"
```

| Direction for inferred contracts | Ergonomics and completion | Prior art, including Rust | Real-engine cost | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Publish the class from a known call | Completion suggests `uint8` for `tag` after the replacement. A valid later return throws. | Rust can retain a nominal result for a fixed constructor item. JavaScript permits the next activation to read a different constructor. | Cheap to cache, but a guard on the first call does not protect later activations. | A call-specific fact becomes an unconditional receiving obligation. | Reject. The second Script demonstrates the observable failure. |
| Publish the conditional result with runtime guards or per-call specializations | Could describe individual calls. The function's reflected result would need a rule for which specialization it exposes. | A Rust generic function can instantiate a declared parameter per call. This example declares no type parameter and ECMAScript constructors may change between calls. | A specialized IC may guard the value and deoptimize, but mandatory per-activation contract selection adds work and metadata. | Would add a dependent return contract to the language. Each selected result would still need its receiving and liveness checks. | Reject as a language requirement. A guarded optimization can preserve the observable rule. |
| Publish only evidence that survives future invocations | An open inferred result makes fewer promises in completion. A written return type or capture made outside the body can still promise an exact class. | Rust's fixed return signature is a useful analogy for the lifetime of a published promise. ECMAScript determines the constructor anew on each evaluation. | The checker can carry one fact about how the origin was established. Instance layout and call dispatch are unaffected. | An immediate bad argument remains diagnosable. A later replacement can supply a different valid result, and independent receiving and liveness checks still run. | **Recommend.** |

The type in `function make(): C` still denotes the declared class. Returning an unrelated replacement instance must meet that written type. With an inferred result, an open `new C()` supplies no exact instance to cache on the function. A constructor parameter declared `k: new (n: uint8) => object` likewise checks its own inputs even when the caller supplies an unknown constructor. The same source-position rule applies to inherited and implicit constructors, fixed-array construction and explicit generic applications. Conditional alternatives retain the proposal's existing checks when their origins are established.

The portable fixtures compare the defining Script with later invocations, record body-entry counts and distinguish static diagnostics from runtime errors. They exercise erased and immutable aliases, independent construct signatures, a written nominal return, an inherited array constructor and replacement during argument evaluation. The latter invokes the original and replacement bodies once each. Rust's tuple structs provide a close item-constructor example, while a function pointer can hold different callable values with one signature. [ECMAScript EvaluateNew](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatenew) · [Rust struct expressions](https://doc.rust-lang.org/reference/expressions/struct-expr.html#tuple-struct-expression) · [Rust function pointer types](https://doc.rust-lang.org/reference/types/function-pointer.html)

The direct-construction corpus adds 31 individual Scripts and 11 same-realm sequences. Engine base `10cc6434d8d5f7a7147d04c7930ec26966bd2163` meets 20 of their 42 expected outcomes. The revised checker meets all 42. Earlier negative fixtures for parameter binding, inherited constructors and abstract classes now establish their operand with a source invocation, immutable capture or block-local class. The contextual generic test likewise uses a block-local class so its truthiness assertion has a stable nominal result.

## An explicit application in an unused function

```js
class C<T: type> { constructor(x: T) {} }
function f() { new C.<uint8>("s"); }
```

The type argument tells the selected family what to substitute. It cannot choose that family. In a Script, the next Script could run `class R<T: type> { constructor(x: string) {} } C = R; f();` successfully. Writing `globalThis.C = R` instead leaves the lexical binding unchanged. Calling `f` then reaches the original constructor and throws a `TypeError`. Neither program requires an effect at definition time.

In a Module with no writes to `C`, the unused body already gives an assignability error. The same holds for a Script that calls `f()` immediately, or captures `const Saved = C` before defining `f` and constructs through `Saved`. Moving that capture inside the delayed body reopens the question. A Module with an exported setter can also leave the read open.

This difference extends to inherited entry predicates. With an established `D` and selected method, `new D().n(2)` can fail an inherited `where y > 3` before evaluation even if the override calls its argument `x`. A later Script can replace an open constructor or install a getter for `n`. Preserve ordinary lookup and check the entry obligations of the function actually called. A captured class alone provides no guarantee that every future property lookup selects the same function.

| Direction | Completion and error cost | Prior art and limits | Production engine | Correctness and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Treat explicit type arguments as a capture | Always suggests the initial constructor. Rejects a valid later family. | Rust item paths can identify a constructor. A JS lexical read observes the binding at execution. | A runtime guard on the constructor cannot justify an earlier rejection. | Applies the wrong parameter contracts after replacement. Captures no live location. | Reject. |
| Wait for execution in every unused body | Permits later changes, but hides errors for stable captures and unwritten Module bindings. | JS evaluates on demand. Rust checks unused bodies with available types. | Saves a proof, loses opportunities to specialize stable calls. | Misses established obligations, including inherited entries. | Reject. |
| Establish the operand at the read and keep explicit contracts independent | Show definite parameters for the capture or known invocation. An open read may still have a written construct signature. | [Rust function pointers](https://doc.rust-lang.org/reference/types/function-pointer.html) can retain a signature across values. JS supplies no such signature from a mutable binding alone. | Reuse the binding analysis. No instance shape or inline-cache changes. | Keeps application and entry checks at their established phases. Each invocation still checks the liveness of its references. | **Recommend.** Keep both the unused Script and the stable negative example in coverage. |
