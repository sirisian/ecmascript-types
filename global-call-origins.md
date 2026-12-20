# Global mutations and callable result evidence

This design complements [eval and stable names](eval-name-stability.md) and the shared [origin-evidence rules](origin-evidence-audit.md).

## The problem and recommendation

```js
function f(): string { return "old"; }
const world = globalThis;
world.f = () => 1;
const n: number = f();
```

The last line must not be rejected using the former declaration's string result. The function actually read is the replacement. Retaining a runtime receiving check fixes an unchecked admission but cannot repair an irrevocable Early Error: the body never executes in that case.

**Recommendation:** withdraw a declaration-result assumption when a binding-aware global mutation footprint affects the read supplying it. Preserve contracts established independently of that assumption. Follow immutable callable copies back to their initializer reads, so a copy after replacement cannot recover the old declaration result and a copy before replacement can retain the captured implementation's evidence. Keep this judgment separate from the stronger proof required to elide runtime admission.

The user-facing distinction is between a declared API contract and evidence about the value currently read. An editor can still show the declaration and signature, but should not present a withdrawn result contribution as an unconditional guarantee. A wrong guess crosses an existing typed receiving boundary where one exists. An untyped discarded call does not acquire a new result check merely because the old declaration had a result annotation.

For [a replaced Script function](replaced-global-overloads.md), apply this distinction before selecting candidates or constructing arguments. A store through the global object can replace the function together with its parameters and overloads. A plain copy captures the value read at its initializer. An annotated copy supplies a separate callable view.

## Requirements for a valid solution

1. Recognize replacement through aliases, reflection and indirect dynamic source; direct identifier assignments are not the only writes.
2. Identify the affected storage. A global property, a global lexical binding, a module local and a function local are different places even when their names match.
3. Preserve evaluation order: capture a callee before its arguments, and capture a const initializer before later replacement of its source binding.
4. Do not erase an independently established inferred, declared or published contract, or its generic activation dependencies, merely because exact implementation identity is unavailable.
5. Do not execute an initializer, getter, callback, decorator or dynamic source while checking. Do not require parsing eval strings as an effect oracle.
6. Preserve receiving checks, public type equality, prototype obligations, reference authority and reference liveness. No wrapper, object freezing, extra lookup or replay follows from this analysis.
7. Bound the required analysis and state its precision. Runtime optimization may improve separately; an identity guard cannot justify mandatory static rejection.

## Decision 1: how much evidence should a global mutation withdraw?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Keep only a spelling/direct-property screen | Precise-looking completions reject a working alias example | Rust lexical mutation alone is not an analysis of a JavaScript global object | Cheap inventory, but incomplete facts cannot support negative diagnostics | Leaves the reproduced false Early Error | Reject |
| Make every Script-global callable result unknown | Ordinary factory and overload results lose useful contracts even without a relevant mutation | Rust function pointers distinguish a callable type from knowledge of a particular function; unknown identity does not erase the pointer's type | Simple implementation, lost specialization and more admission work | The previous experiment broke construction sequencing, activation identity, result anchoring and reference diagnostics by deleting independent contracts | Reject as a blanket rule |
| Keep all static results and repair at runtime | Rich autocomplete, but the rejected program cannot reach the repair | Neither Rust compile-time checking nor JavaScript runtime execution can undo a prior rejection | Runtime guards are viable only for executions that occur | Does not solve this problem | Reject |
| Require exact interpretation of all calls, heap aliases and dynamic strings | Attractive apparent precision, unpredictable checking cost and failures | Neither Rust's callable model nor ECMAScript source evaluation supplies this oracle | Unbounded interprocedural/heap reasoning cannot be a mandatory portable analysis | Executing user code during checking changes phases and effects; string inspection alone misses computed source | Reject as a required language rule; optional optimizer precision must preserve semantics |
| Use a finite global-effect footprint at the contributing read; retain independent contracts | Removes the stale promise while retaining useful signatures and unaffected inference | ECMAScript supplies storage and capture semantics; Rust supplies only the contract-versus-function-identity comparison | Compiler-side summaries, no instance fields or wrappers; targeted names avoid whole-global invalidation | Meets the requirements within the specified footprint domain; does not authorize elision | **Recommend**, independently of implementation effort |

This is not a claim that every global function is immutable in the absence of a recognized footprint. The receiving-proof repair already refuses that inference. Converting every static consumer to an explicit positive result-evidence model remains work; a finite withdrawal screen is an incremental correction, not a universal absence-of-effects theorem.

## Decision 2: what storage can an effect reach?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Invalidate every same-spelled binding | Editing a global property unexpectedly changes diagnostics for a module local | Rust and ECMAScript both resolve lexical bindings; spelling is not place identity | Cheap string sets, unnecessary loss of optimization | Conflates distinct storage | Reject |
| Treat every indirect effect as a global property write | Global lexical functions appear protected from indirect eval when they are not | ECMAScript's global environment has object and declarative components; Rust has no equivalent eval rule | Cheap but incomplete dependency model | Misses reachable mutable global lexicals | Reject |
| Separate property footprints from dynamic-source footprints, then filter by binding identity | Named writes affect the relevant global API; lexical and module names remain understandable | ECMAScript is the direct model; Rust's distinct places are a limited analogy | Named sets can be indexed; unknown keys widen only the relevant domain | Preserves the property/lexical distinction and existing local/direct-eval rules | **Recommend** |

The supported categories are:

| Effect | Footprint | Does not by itself replace |
| --- | --- | --- |
| Global alias member assignment, update, delete, pattern or iteration target | Named global property; unknown key means all global-object properties | A same-named lexical or module binding |
| `Reflect.set`, `Reflect.defineProperty`, `Reflect.deleteProperty`, `Object.defineProperty` on a tracked global alias | Literal or unannotated const-string key; otherwise all properties | Global lexical bindings merely because the key is unknown |
| `Object.assign` / `Object.defineProperties` on that alias | Literal source property names; opaque source means all properties | Unrelated lexical bindings |
| Indirect/aliased/optional/bound eval, or invocation/construction of a generated function | Global-object bindings and mutable global lexical bindings | Inaccessible function or module locals solely because their names match |
| Opaque invocation receiving a tracked global object, including a receiver or bound argument | All global-object properties exposed through that argument | A separately held lexical binding solely because of object exposure |

Possible direct eval retains its separate lexical-lookup and sloppy-injection rules. A global `const` cannot be rebound by indirect source; this does not make its referent immutable. Invoked code can have additional effects through its own closures, properties and callbacks. The last table row describes the contribution of the tracked exposure, not an assertion that it exhausts every effect of arbitrary code.

## Decision 3: when does the footprint matter?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Withdraw every matching result throughout the source | A later write destroys evidence for an already captured const | Both ECMAScript values and Rust copied function pointers are distinct from later writes to the source slot | Simple scan but loses useful static information | Too coarse for the accepted capture model | Reject as the universal rule |
| Compare text offsets everywhere | Easy to explain for straight-line code, misleading in loops and deferred bodies | Neither language equates textual order with invocation order | Cheap, but back edges and closures defeat it | Can preserve stale evidence on later execution | Reject |
| Fully solve call scheduling and control flow | Potentially best precision but no bounded contract for analysis | Rust's explicit callable contracts avoid requiring this JavaScript effect oracle | Excessive mandatory analysis; useful only as separately justified optimization | Cannot be the finite language requirement | Reject as mandatory |
| Order effects at the contributing read, including loop entry and the applicable calls | A copied value keeps its completion information. A fresh lookup can lose it. | ECMAScript evaluates the initializer once per entry. Rust's copy analogy grants no lifetime guarantee here. | Reusable summaries per binding, loop and call site | Accounts for earlier iterations and activations without replay | **Recommend.** See the rules below. |

```js
function f(): string { return "old"; }
const before = f;
const world = globalThis;
world.f = () => 1;
const after = f;
const n: number = after();   // replacement result admitted at this boundary
const s: string = before();  // retained old implementation
```

`const bad: number = before()` retains its string-versus-number Early Error. A write in an argument to `f(...)` does not replace the callee already obtained for that invocation. The engine compares effects against the contributing **read**, not the end of the whole call.

Compare execution points in the same Script, Module or invocation. An uncalled function declaration does not execute its body. For reads **inside** a function, absence of a known call cannot establish an early invocation. Unknown calls, instance initialization with unknown timing, dynamic lookup and exhausted analysis retain possible effects. This rule requires no proof that a branch is taken or a loop runs exactly once. Rebinding a possible global alias to an ordinary object cannot by itself rule out the global origin.

Constructing `Function("...")` does not execute its body. Likewise, `Reflect.set.bind(...)` captures arguments; invocation performs the write. Binding a tracked global argument produces a possible all-property exposure at later invocation, without claiming an exact key. Ordinary argument evaluation still has its own effects.

### Loops and callers

A loop can repeat a **read**. It cannot retroactively change a value that was already copied. This distinction also applies when a loop contains an operation with unknown effects.

```js
function f(): string { return "old"; }
const saved = f;
for (let i = 0; i < 2; i++) {
  const s: string = saved();    // "old" both times
  if (i) { const n: number = f(); }  // 1 on the second iteration
  globalThis.f = () => 1;
}
```

Changing `s` to a Number receiving binding is a static error. Moving `const saved = f` inside the loop changes the proof. The second initializer can see the replacement. Putting the initializer after the loop also requires considering that write. A direct call through the current global and a call through a saved value can therefore have different completion information.

| Observation | Potentially earlier effects |
| --- | --- |
| Before loop entry | Earlier operations, including earlier loops. An effect confined to a subsequent loop cannot reach back across entry. |
| Initializer of a counted loop | Earlier operations in that initializer, including earlier declarators. The test, body and update follow it. |
| Right-hand expression of `for-in`, `for-of` or `for-await-of` | Earlier operations in that expression. Enumeration, iteration and evaluation of the assignment target follow the source, even when the target is written first. |
| Test, update, target, body or a call from one of them | Include effects that may occur on a prior iteration of that loop. A test can run again even when the body runs only once. |
| Entry of an inner loop | Repeat the analysis for each enclosing loop. A previous outer iteration can execute the inner body before this entry. |
| Inside a helper | Consider the order inside that invocation and at each possible call in the caller. Preparation of the call, including argument evaluation, precedes body entry. |

#### Which order should the checker use?

The [ECMAScript loop algorithms](https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-iteration-statements) supply the order. Rust's [operand evaluation](https://doc.rust-lang.org/reference/expressions.html#evaluation-order-of-operands) and [function pointers](https://doc.rust-lang.org/reference/types/function-pointer.html) illustrate obtaining a value before a later change to its source. Rust's typed function pointer retains its signature even if its target is unknown. It cannot model a replaceable, untyped global property.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production performance | Types and reference liveness | Decision and other effects |
| --- | --- | --- | --- | --- | --- |
| Treat any loop like an arbitrarily deferred body | Adding a later loop can silently remove overload suggestions and an assignment error. | Both JavaScript and Rust order an earlier initializer before a loop. | A cheap flag loses facts for specialization. | Conservative about mutation, too weak for completed reads. Grants no reference authority. | Reject. Unrelated edits change earlier diagnostics. |
| Use text order alone or always trust `const` | Offers a precise but possibly wrong result. A valid replacement call can be rejected before entry. | Rust's typed local does not establish a JavaScript global's origin. Neither language orders a back edge by offsets. | Cheap lookup with invalid assumptions for inline caches. | Misses earlier writes, target ordering or prior iterations. Immutability cannot keep storage live. | Reject. A runtime guard cannot undo an early error. |
| Require exact path and invocation histories | Might distinguish a single trip through a loop, but completion would depend on solving arbitrary code. | Rust can rely on declared contracts. JavaScript allows dynamic callbacks and suspension. | Unbounded path expansion. Tracking histories at runtime would be too late for diagnostics. | Executing code to prove reachability would run observable effects and could invalidate references. | Reject as a language requirement. |
| **Compare entry and repeated positions at the contributing read** | Keeps useful suggestions for an earlier copy and withdraws them for a possible replacement. | Uses ECMAScript evaluation order with the limited Rust value-copy analogy. | Index possible writes by binding, enclosing loop and call site. No new object shape or per-iteration identity guard. | Include enclosing repetition and unknown effects. Enforce receiving boundaries and liveness separately. | **Recommend.** Predictable even when the trip count is unknown. |

#### What if several operations share an outer call?

```js
function f(): string { return "old"; }
function read() { const n: number = f(); return n; }
function run() {
  for (let i = 0; i < 1; i++) { globalThis.f = () => 1; }
  return read();
}
run();  // 1
```

Moving the call to `read()` before the loop in `run` restores the static error, provided this is the only possible invocation. Comparing the start of `run()` with itself cannot distinguish those programs. Reentering `run` can also make the previous invocation's write visible. Generator parameters run at the call, while a read in the body can first execute after the caller has made another write. A helper called after `await` can likewise observe changes during suspension.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production performance | Types and reference liveness | Decision and other effects |
| --- | --- | --- | --- | --- | --- |
| Order only by the outer call, including iterator creation | A misleading result can reject a valid resumed read. | JavaScript suspends generator bodies. A Rust function pointer does not summarize execution across suspension. | One site per outer call is cheap but merges different effects. | Loses earlier sibling calls, argument effects and intervening replacement. Cannot establish live storage. | Reject. The two orders above become indistinguishable. |
| Discard evidence whenever a helper is involved | Extracting an expression into a helper removes valid diagnostics. | Rust uses function contracts across a call. ECMAScript orders ordinary call preparation and entry. | Small summaries, fewer specialization opportunities. | Safe fallback for unknown entry, unnecessarily weak for known order. | Reject as a blanket rule. |
| **Compare within each common invocation and retain uncertainty across suspension** | Preserves early errors for completed captures and allows valid replacements to reach their receiving check. | ECMAScript call and resumption semantics govern. Rust's fixed signature supplies no equivalent dynamic-origin proof. | Reuse bounded call and effect summaries. Widen on exhaustion. No receiver layout or inline-cache key changes. | Retain earlier calls, reentry and suspension. No inference about a borrowed location surviving the call. | **Recommend.** No replay of an argument, getter, iterator or continuation. |

#### What does an uncalled forwarder establish?

A declaration alone performs no admission. In `function g(x: ns.C) { f(x); }`, **if** control reaches the call, the required by-value parameter has already crossed its own boundary. When `f` has the same established nominal parameter type, forwarding `x` can preserve membership even if the graph has no incoming argument for `g`. This matters when checking a [nominal instance test](nominal-instanceof-origins.md) in `f`. The caller may have invoked a conversion while admitting `x`. That conversion can install a new `Symbol.hasInstance` hook. Keep its effects at the original boundary.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production performance | Types and reference liveness | Decision and other effects |
| --- | --- | --- | --- | --- | --- |
| Treat every forwarding call as a fresh unknown conversion | Extracting a helper can hide an impossible test on the same class. | Rust can reuse a checked parameter type. Its trait checks have no JavaScript hook. | Cheap but needlessly invalidates protocol facts. | Safe fallback for unknown membership. Discards a completed check in the body. | Reject as a blanket rule. |
| Use the annotation to suppress both admissions | Completion stays precise even when an earlier conversion changed the test. | A Rust by-value parameter has no matching JavaScript conversion hook. | Cheap but permits stale assumptions about the constructor. | Loses the original effects and ignores optional or reference inputs. | Reject. The first operation remains observable. |
| **Reuse completed membership only for the later boundary** | Keeps diagnostics stable through a plain forwarder. A changed hook still forces a dynamic test. | Rust's established parameter contract is a limited analogy. ECMAScript supplies the actual protocol. | Reuse the resolved binding and family. No object tags, shape changes or extra calls. | Require positive membership for every source. Absence of callers gives no reference, optional-argument or result guarantee. | **Recommend.** Keep the parameter fact local to admission analysis. |

See `enforcement/loop-capture-order.test.mts` in the engine for paired type, dispatch, diagnostic, receiving-check and reference controls.

### When a generator reads a global function

A generator call creates an iterator. Execution can reach the same global name for the first time much later, or read it again after arbitrary code runs between two resumptions.

```js
function f(): uint8 { return 1; }
const saved = f;
function* g(a: uint32) { yield f(); yield saved(); }
const it = g(1);
globalThis.f = () => "changed";
it.next().value; // "changed"
it.next().value; // 1
```

For a generator with only the first yield, a checker without proof covering the deferred read must allow an unknown yield. With only the second yield, the stable initializer supplies `uint8`. Moving `const saved = f` into the generator before its first yield moves the read to the first resumption. An explicit yield annotation still checks the value at yield. A body that falls through contributes `undefined` to the completion type independently of the yield type.

| Direction | Editor behavior and wrong guesses | Prior art and limits | Production cost | Contract and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Use the global declaration unconditionally | A numeric suggestion can lead to an unexpected string on the first read. | A Rust function item identifies a function statically. A Script-global property is replaceable. | Cheap but unsound specialization. | Misses writes even before the first resumption. | Reject the stale type. |
| Guard the global only at iterator creation | A precise suggestion can already be wrong at the first `next()`. | A Rust iterator can own an input from creation. This code reads a live global later. | An inline cache guard at creation misses later invalidations. | Cannot prove the later value or a reference's continued liveness. | Reject the misplaced guard. |
| Forget every call result in a generator | Even saved functions lose their item completions. | Rust iterators specify an associated item type. Dynamic calls need separate analysis here. | Discards stable specialization opportunities. | Conservative but loses established contracts and early errors. | Reject the blanket loss of precision. |
| **Judge each read where it executes** | A stable helper keeps its inferred yield. A direct global read advertises uncertainty unless proved stable. | Rust iterators can retain captured inputs across calls to `next`. Their static item type does not model replacement of a JavaScript property. | Reuse guards for stable captures. Invalidate a global load at the actual read or guard its dependencies across suspension. No iterator shape change. | Account for every resumption. Retain yield admission and recheck borrowed locations at use. | **Adopt.** Exercise stable inference and deferred mutation separately. |

[Rust Iterator](https://doc.rust-lang.org/std/iter/trait.Iterator.html) · [ECMAScript generator objects](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-generator-objects)

## Decision 4: how should evidence cross source boundaries?

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Trust the spelling of an external alias or import | Works for familiar builtin names, fails for prior-source aliases and shadows | Rust imports are not JavaScript live values; ECMAScript lookup decides the binding | Cheap but conflates declaration and current value | Misses replacements or invents builtin identity | Reject |
| Evaluate getters, imports or initializers to discover targets | Checking can run code or fail before the intended evaluation phase | Neither cited model supports speculative arbitrary JavaScript execution as static checking | Executes unbounded user work and disrupts IC/effect assumptions | Breaks ordering and TDZ behavior | Reject |
| Forget all external evidence | Conservative in isolation but misses a safe known global alias unless all calls invalidate everything | Rust's typed module boundary is a different contract; ECMAScript has live environment state | Avoids inspection but sacrifices useful identity information | Insufficient as the chosen precision rule | Reject |
| Use available initialized engine-owned binding/data evidence without invoking user operations; treat unresolved imports conservatively | Recognizes aliases from prior Scripts while preserving local shadows | ECMAScript environments are the direct basis; Rust is only a reminder to separate the imported contract from implementation identity | Private compiler/environment metadata, no user-visible shape or wrapper | A may-effect observation withdraws evidence; it does not prove future stability or bypass TDZ/ref rules | **Recommend** |

The engine follows initialized declarative/import bindings where its existing safe metadata reader permits it. For a realm-global object binding it can inspect an ordinary own data descriptor without invoking an accessor or exotic operation. A recognized exact global-object or builtin value seeds the may-origin analysis. A source import without such evidence conservatively may expose the global object or dynamic-source operations. No producer implementation identity is inferred from import syntax alone.

## Implemented domain and remaining work

The finite source inventory follows simple declarations and assignments, alias chains, parentheses, comma results, conditional alternatives, supported object binding projections and simple array-literal destructuring. It recognizes global-object receivers, reflection object/operation aliases, optional chains, `.call` / literal-array `.apply`, `.bind`, and generated function invocation. A cycle/work bound widens may-origins rather than turning exhausted analysis into an absence-of-effects proof.

At this increment's baseline the helper did not track object/array storage and reloads, returned aliases, callback forwarding, destructuring assignment into alias variables or nonliteral `.apply` argument containers. The subsequent [stored and returned values increment](global-effect-escapes.md) repairs supported instances of those routes with a finite allocation/property-sensitive value-flow graph. It remains attached to the existing callable contribution predicate rather than replacing every use of the older global-property inventory. Arbitrary accessors, hidden collection storage, all intrinsic mutation routes and all cross-source generated callable provenance still require the broader static-consumer/effect-model work. The subsequent record gives precise remaining counterexamples; the stronger runtime receiving proof remains necessary and separate.

The next acceptance gate is explicit: represent unavailable results independently in every affected static consumer, cover these remaining escape routes, and rerun the factory, generic activation, publication and reference-location regressions. Do not solve them by reinstating blanket contract erasure. The [loop and caller tests](#loops-and-callers) distinguish early errors from runtime admission. Further precision needs the same distinction. Milestone 5 and the integrated milestone 6 gate remain open.

## Production-engine implications and prior-art limits

These are private compiler facts. A production implementation can index named effect summaries by binding and reuse lexical/control-flow infrastructure; it need not linearly rescan every effect for every read. The interpreter's bounded recursive inventory is a correctness prototype, not a production performance claim. More unknown results can retain receiving checks and reduce specialization; no field is added to application objects, so this design itself introduces no shape transition. The actual program's global mutations still have their ordinary effects on ICs and dependencies.

[V8's Maps and constant-property dependency discussion](https://v8.dev/docs/hidden-classes) shows why property stability and invalidation matter. Reusing related private guards for runtime elision is an engineering inference, not a benchmark or a claim that V8 implements this proposal. Guards must use captured operands and preserve reference liveness on failure.

[Rust function pointer types](https://doc.rust-lang.org/reference/types/function-pointer.html) are the useful comparison: callable type and exact function identity are different facts. Rust's typed admission is stronger than this proposal's shallow JavaScript admission, and supplies no equivalent of indirect eval, live global-object aliases or these mandatory Early Error rules. No Rust ownership or lifetime guarantee is imported by analogy.

The direct semantic references are ECMAScript [Global Environment Records](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-global-environment-records), [PerformEval](https://tc39.es/ecma262/multipage/global-object.html#sec-performeval), [CreateDynamicFunction](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-createdynamicfunction) and [EvaluateCall](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall). They establish the storage, environment and operand order; the static contribution policy above is this proposal's design choice.
