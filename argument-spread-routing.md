# Value-sensitive argument spread routing

A spread supplies arguments according to its evaluated value. Moving a plain object literal into a variable must preserve its named contributions:

```js
function f(a: string, b: string) { return a + b; }
const args = { b: "B", a: "A" };
f(...args); // "AB", just like f(...{ b: "B", a: "A" })
```

This page describes calls that [checked code](README.md#checked-code) makes or receives. In a plain call of a plain function an object without an iterator is still a TypeError, as [code without types](plain-code.md#can-plain-code-pass-arguments-by-name) explains.

## Required behavior

Evaluate each operand once in source order. A reference run forwards its locations and occurrence, including when empty. A tuple Composite iterates by kind. For other objects, read `Symbol.iterator` with GetMethod once: a callable method wins over named properties, a nullish hook selects named properties, and a present non-callable hook or thrown lookup fails. Invoke the obtained iterator method without looking it up again. Primitive values retain their ordinary iteration requirements.

For named properties, capture OwnPropertyKeys once. Visit String keys in that order, checking each current own descriptor and then reading its value exactly once if enumerable. Ignore Symbol keys without consulting their descriptors or values. Earlier getters may remove later properties, change their enumerability, or replace their values. New keys absent from the captured list are not visited. Repeated fixed names still assign sequentially, with the last value winning; every earlier getter runs.

Optional calls that short-circuit evaluate no arguments. Otherwise arguments precede the ordinary runtime callability/constructibility check, subject to earlier static checking. Abrupt argument evaluation stops later arguments and parameter defaults. IteratorStepValue keeps the ordinary argument-spread behavior: a failure in next or value does not invent an additional call to return. A completed iterator is not closed again when later name binding fails.

Bind the retained contributions against the callable view or each overload/case candidate. Neither selection nor a losing candidate replays effects. Ordinary empty spreads supply zero arguments; they do not invent placeholders or named-rest scope. Reference forwarding retains its separate permission and live-location checks, including empty occurrence metadata. This applies to calls, construction and super calls.

## Numeric arguments beside a spread

A spread can leave the winner unknown while every declaration still gives a written argument the same type.

```js
function h(v: uint64, t: boolean): string { return String(v); }
function h(v: uint64, t: string): string { return "s"; }
function pick(c: boolean, a: any) {
    return h(...a, v: c ? 9007199254740993 : 0);
}
pick(true, [true]); // "9007199254740993"
```

An editor can offer `v: uint64` in both signatures. The caller can type the integer once. Rounding it to Number before checking that position would silently subtract one. A call through `const g: any = h` has no such contract and the same digits reach `g` as `9007199254740992`.

### Which destinations are possible?

Apply independently fixed type arguments and the declared result filter first. Check each declaration before ranking. Substitute established positions, including fixed tuple Composite contributions. Keep the remaining spread open. An iterator may produce no values or many. An object that can supply names can pin a parameter before even the first positional argument is placed.

```js
function pair(v: uint64, t: number): string { return String(v) + "/" + String(t); }
function pair(v: uint64, t: string): string { return "s"; }
function run(a: any) {
    return pair(9007199254740993, ...a);
}
run([1]);               // "9007199254740992/1"
run({v: uint64(4)});    // "4/9007199254740992"
```

The integer might reach `v` or `t`. Both are numeric destinations. There is no common width. An explicit `uint64(9007199254740993)` fixes the value and can also rule out the Number placement. In `h(9007199254740993, ...a)` neither tag accepts that integer, so every surviving placement puts it in `v`. In `pair(9007199254740993, 1, ...a)` assigning the first positional to `t` would strand the second positional. A later written argument can therefore establish an earlier destination.

Apply the same test to fixed labels, superseded labels, optional parameters and rest segments. Only a label that must survive can exclude a declaration by its value. Keep the construction context of an earlier initializer when it fits, and evaluate it in source order. Account for a named rest giving back a required suffix. A homogeneous rest offers its element type. An unknown tuple-rest offset, an unbound type parameter or an untyped alternative can prevent agreement. This judgment establishes no result type or winning body. A [fresh Composite](contextual-composite-creation.md) still needs its independently determined declaration.

[Rust's coercion sites](https://doc.rust-lang.org/reference/type-coercions.html#coercion-sites) give an argument context from the parameter. Ordinary Rust calls lack this combination of dynamic spreading and overload dispatch. [C# named arguments](https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/classes-and-structs/named-and-optional-arguments) illustrate how source order can differ from parameter order. They do not model a getter replacing a contribution. [ECMAScript argument evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-argument-lists-runtime-semantics-argumentlistevaluation) supplies the order of iterator effects.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Drop all contexts or require an explicit cast beside every unknown spread | Even a final named argument loses its suggestion or its last bit. | JavaScript defaults a literal to Number. Rust permits annotations when the type is unclear. | Cheap value dispatch with redundant conversions. | Discards an established contract without helping a borrow. | Reject. A harmless sibling can change the value. Keep casts available for genuine conflicts. |
| Use the apparent indices or the first matching declaration | Suggestions appear precise until a name moves a positional. | A Rust array carries a length. A JavaScript Array can replace its iterator. | A length or shape guard alone misses changes to iteration. | Can choose the wrong storage domain or reference slot. | Reject. Both calls to `run` share the same syntax. |
| Preserve only explicit names | Safe suggestions for `v` after a spread. An equivalent positional can still round. | C# can pin a label. Rust's ordinary parameter contexts also work positionally. | Cheap name lookup and sparse metadata. | Conservative but loses a proved positional constraint. | Reject as the general rule. It misses the two-position proof above. |
| Run or buffer the spread before constructing other arguments | Type hints depend on runtime effects. A throwing iterator may skip a preceding expression. | ECMAScript observes those effects. Rust's static checking never needs this traversal. | Allocations proportional to yields, potentially unbounded. Breaks ordinary call optimizations. | Can move a borrow across an invalidating operation. | Reject. A getter or step can re-enter the same call. |
| **Keep a destination shared by all remaining placements of the occurrence** | Offer the known width. Show the conflicting signatures when a conversion would choose a side. | Rust motivates the local context. JavaScript determines the actual contributions. | Track reachable parameter positions per source and filter backwards. Cache trials by source and target. Stable call sites need no extra receiver shapes. | Keeps exact digits while leaving references invariant and subject to the normal live-location checks. | **Recommend.** Agreement survives reordering declarations and never promises successful dispatch. |

### Which failed conversions follow a value?

```js
function f(v: uint8, t: boolean): string { return "byte"; }
function f(v: float32, t: string): string { return "float"; }
function f(v: any, t: any): string { return "other"; }
function choose(c: boolean, a: any) {
    return f(c ? 2 : 256, ...a);
}
choose(true, [true]); // "other"
choose(true, ["s"]);  // "float"
```

The [whole selecting expression](numeric-generic-overloads.md#when-the-argument-chooses-a-value) fails the byte trial. Executing the `2` arm cannot restore that adaptation. Keep ordinary membership and the float alternative available. If every otherwise possible placement necessarily fails a written numeric trial, report the error before execution. If a placement remains open, evaluate once and check the actual contributions at dispatch. Through `any` only the runtime value is available.

An uncomputed argument type also keeps its alternatives open. For example, the call to `flag` in `h(...a, v: flag() && 9007199254740993 || 3)` can occur after a spread that invalidates flow facts. A missing type for the guard proves no failed trial. Preserve the common destination for the literals. When the guard returns false the value is `3`, and the other operand must remain unevaluated.

A fresh data initializer has two distinct roles. It can receive a common construction context under a potential ordinary traversal. It supplies a checked occurrence to dispatch only if the actual read takes that same data definition. No trial on a projected initializer rules out a declaration by itself.

| Source reaching `f` with `c` true | Result with a Boolean tag | Reason |
| --- | --- | --- |
| `f(...[c ? 2 : 256], t: true)` with ordinary iteration | `"other"` | The intrinsic iterator reads the original data element. |
| The same call with a generator that yields `this[0]` | `"byte"` | User code supplies a fresh yield, even with the same value. |
| `f(...{ get t() { return true; }, v: c ? 2 : 256 })` | `"other"` | The named read takes the original data property. |
| The getter writes `this.v = 2` first | `"byte"` | Even a write of the same number replaces the occurrence. Changing only an attribute would preserve it. |
| `f(...[true], v: c ? 2 : 256, v: 2)` | `"byte"` | Both expressions run. Only the final fixed name reaches the parameter. |

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Decide solely from the executed value | A byte looks usable despite the other branch. Changing the tag can hide the problem. | Ordinary dynamic JavaScript has no checked branch obligation. Rust checks both alternatives. | Simple value cache. | Revives failed adaptations and can narrow stored Numbers. | Reject for checked occurrences. Retain ordinary dynamic comparison after erasure. |
| Reject the declaration or call on any failed projection | Reports errors on values that may be replaced or never yielded. | Rust checks the actual argument. An arbitrary iterator need not supply the projected element. | Early filtering is cheap, but a prediction needs guards and a fallback. | An overwritten value or invalidated location can wrongly decide admission. | Reject. Require a contradiction on surviving written inputs for early rejection. |
| Keep evidence only for arguments outside a spread | Array and object spelling changes overload choice even on a direct read. | Rust distinguishes stored values from literal sites. An immediate initializer still has a site here. | Simple call metadata with no tracking during property reads. | Loses a known domain and permits a previously disproved adaptation. | Reject. An unchanged direct read can preserve identity. |
| Attach evidence to a value, key or yield index | Unrelated equal numbers inherit errors. Completion would depend on past calls. | JavaScript SameValue tests values. Rust's borrow and move checks concern particular uses. | Boxing numbers, changing shapes or maintaining global side tables penalizes unrelated operations. | Replacement, nested iteration and aliasing break the association. | Reject. It also risks carrying a stale reference obligation. |
| **Carry evidence with the surviving contribution and its actual read** | A stable suggested type survives ordinary reordering. A replacement gets its own checks. | Combines Rust's whole-expression check with JavaScript's actual property and iterator operations. | Sparse, invocation-local indices. Guard an intrinsic step and the original data definition. Inline caches can keep their existing object layouts. | Only the original contribution carries its domain or exclusion. No reread or extra reference permission. | **Recommend.** Apply the same rule to method views, constructors, `super` and forwarding. |

### Can a trailing array prove the call impossible?

```js
function read(v: uint64, t: boolean): string { return String(v); }
Array.prototype[Symbol.iterator] = function* () { yield 7; yield true; };
read(...["x", false]); // "7" in this isolated example
```

The same issue arises without replacing anything. The entries of `[c ? 2 : 256, true]` have different roles. Comparing a join of their uncontextualized types with every required parameter can wrongly reject a valid call. Use a negative proof for an unavoidable fixed parameter only where a guaranteed protocol excludes every possible yield and the parameter also rejects omission. The mere presence of a fresh Array establishes no such guarantee.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other effects and decision |
| --- | --- | --- | --- | --- | --- |
| Treat fresh indices as fixed arguments or as the guaranteed element union | May flag a valid call before a custom iterator runs. | Rust array types include an extent. JavaScript Array iteration is replaceable. | A speculative fast path needs iterator guards. No guard can justify unconditional static rejection. | Conflates construction with admission. A hook could invalidate a location before yielding. | Reject. The same storage can produce different contributions. |
| Defer all trailing spread checks | Even a guaranteed incompatible iterator loses its diagnostic. | Rust retains obligations on declared element types. Its iterator consumers have different arity rules. | Removes useful static failures without improving call shapes. | Misses contradictions proved without executing user code. | Reject. Preserve established iteration and omission checks. |
| **Use only guaranteed iteration facts for the negative proof** | Offer a contextual type for the initializer. Report an impossible parameter only when every legal contribution fails. | Uses Rust's distinction between storage and an iteration contract with the evaluated ECMAScript protocol. | Keep an intrinsic traversal fast path under ordinary guards. No extra getter, shape transition or iterator step. | Preserves actual order, arity, omission and liveness. A tuple Composite still establishes positions. | **Recommend.** Apply the same boundary to a lone declaration, an overload group, `new` and `super`. |

What a variable with a type holds counts as well, unless this file replaces an iterator ([Spreads and array patterns](spreads-and-patterns.md)): for a `names: [].<string>`, `f(...names)` is an error where `f` has one parameter of type `uint8`.

The engine262 tests in `functions/spread-numeric-arguments.test.mts` compare both declaration orders, effects, replacement, erasure, failed trials and invalidated locations. A production implementation can share the placement computation across equivalent signatures and discard checking data after the last receiving boundary. It need never materialize combinations of possible yields.

## Missing arguments and defaults

An own key is visited once. Redefining a property in one object replaces its value at that key. Two spreads can supply separate values to a named rest. An [overloaded call with an erased input](erased-overload-arguments.md) uses these same contributions.

```js
function f(a: string = "d", b: string = "e") {
  return a + "/" + b + "/" + String(arguments.length);
}
const g: any = f;
const args: any = { get a() { delete args.b; return "A"; }, b: "B" };
g(...args) + "|" + g(a: "A", b: undefined) + "|" + g(b: "B"); // "A/e/1|A/e/2|d/B/2"
```

Deleting the trailing key or making it non-enumerable before its turn leaves one argument. Explicit `undefined` occupies a slot even when it triggers a default. A later supplied value needs a placeholder for an earlier omitted parameter. The selected body's initializer runs on entry. A declared default from a callable view supplies an actual value when forming the list forwarded to the body.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Pad every optional slot | Completion can mark inputs optional, yet omission looks like an explicit argument to the body. | Rust requires ordinary arguments. JavaScript distinguishes omission by count. | Fixed width with extra stores and argument materialization. | Invents occurrences and risks treating absence as a supplied value. | Reject. Even an empty object would change arity. |
| Remove every gap | Later named values silently slide into earlier parameters. | Rust positional calls cannot represent these holes. | Compact list, incorrect positional call cache. | Can send a value or reference to the wrong contract. | Reject. |
| **Fill through the last supplied argument or callable-view default** | Completion can distinguish optional slots from supplied defaults. Omission preserves observable arity. | JavaScript defaults retain the caller's count. Rust has no direct named omission model. | Compute the end during placement. Only interior gaps need stores. No new object shapes. | Preserves actual positions, defaults and reference requirements without reading a property twice. | **Recommend.** A callee initializer alone adds no argument. |

## Direction decisions

The criteria below are fixed: ergonomics includes autocomplete and the cost of a wrong guess; performance means a real engine, including shapes and inline caches. The recommendation is independent of implementation effort.

| Direction | Ergonomics | Prior art | Performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Only object-literal syntax supplies names | Extracting a variable changes meaning; autocomplete cannot explain the same shape behaving differently | Rust has no named/spread call equivalent; ordinary JS iteration is value based | Syntax test is cheap but supplies no useful object-shape guarantee | Contradicts the existing value-based spread rule | Reject |
| Probe during checking or replay during candidate selection | Getters run unexpectedly; a wrong guess changes effects | Neither Rust call operands nor JS spread provide a replay model | Repeated lookups, allocations and invalidations; no IC benefit | Violates once-only source evaluation and can invalidate references | Reject |
| Evaluate source items once; specialize guarded positional cases | Refactoring preserves meaning; completion uses the effective signature's names | JS supplies protocol/evaluation rules; Rust supplies only the limited contract-oriented call analogy | Ordinary no-spread calls keep their fast path; known iterator guards can specialize; invocation metadata adds no user-object fields or shapes | Preserves value-selected routing, names, original references, empty runs and deferred liveness | Choose |

### Iterator selection and failure

| Direction | Ergonomics | Prior art | Performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Read once to classify, again to iterate | A getter may return a different method; debugging a wrong guess is expensive | JS GetIteratorFromMethod consumes an already selected method; Rust has no matching hook | Two property IC accesses and effects | Can select one protocol then execute another | Reject |
| Treat any invalid hook as named fallback | Malformed iterables silently use parameter names; autocomplete cannot reveal runtime hook failure | JS GetMethod rejects a non-callable non-nullish property; Rust trait failures are compile-time and not equivalent | More fallback branches and shape-dependent surprises | Suppresses required abrupt completions | Reject |
| One GetMethod, nullish fallback only, tuple-kind exception | Stable once-only effects; a malformed hook reports failure | Follows JS method protocol plus this proposal's Composite rule; Rust is not an iterator-getter analogy | One hook lookup; guardable iterator identity; no new shapes | Preserves precedence, abrupt failure and tuple iteration | Choose |

### Property mutation order

| Direction | Ergonomics | Prior art | Performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Freeze all enumerable names before any Get | Deleted later properties may be read through a prototype; surprising wrong guess | Rust has no reflective property-spread analogue; differs from JS CopyDataProperties/EnumerableOwnProperties with values | Requires an extra selected-key list; no shape/IC benefit | Once-only reads possible, but mutation order remains surprising | Reject and record explicitly |
| Re-enumerate after every getter | New properties can unexpectedly join the call; unstable completion suggestions | Neither Rust calls nor JS property copying provide this behavior | Repeated enumeration; possible nontermination under additions | No finite original contribution list | Reject |
| Capture keys once; descriptor and Get interleaved | Matches familiar object-spread mutation behavior; known signature names remain useful | Close to JS property copying, except Symbols do not name parameters; Rust lacks this feature | One enumeration; one descriptor/Get pair per retained String key; normal property ICs | Deterministic order, deletion/enumerability observed, no replay or new reference rights | Choose |

### Intrinsic fast-path boundary still open

Some proof-of-concept intrinsic interceptions consume positional values directly and have not yet been connected to complete named signature metadata. The implementation now refuses named/forwarded contributions at those interceptions instead of silently dropping their metadata. This is containment, not completion of named intrinsic calls or a new restriction on the language design. Positional calls still use the same intrinsic behavior.

| Direction | Ergonomics | Prior art | Performance | Correctness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Discard names and consume property order | Wrong names appear to work and may execute unintended code; autocomplete lies | Neither Rust contract calls nor this proposal's named binding supports it | Cheap only by skipping required work | Loses names and forwarding permissions | Reject |
| Permanently ban named intrinsic calls | Inconsistent with declared signatures and user functions | Rust has no named-call analogy; a ban supplies no relevant precedent | Simple but no necessary shape advantage | Conflicts where the intrinsic has an applicable named signature | Reject as final design; fail-closed containment is temporary |
| Attach declaration-identity-based signatures and bind once before intrinsic dispatch | Names in completion agree with selected contracts; wrong names fail before invocation | Rust declaration contracts are a limited analogy; reuse this proposal's BindArguments | Cache compiler-owned signatures; preserve positional fast paths and ICs | Carries names, generic substitutions, references, defaults and phase order consistently | Recommend next, independently of work required |

## Evidence and limits

The engine increment covers variable/literal/property/returned operands, optional/member calls, construction, super, callable views, generic applications and cases, overloads, property and iterator effects, empty/nonempty reference forwarding, and feature-off behavior. Static checking must not enumerate arguments to decide their protocol. Stronger static argument inference, complete intrinsic signatures and general callable adapters remain separate audits.

Primary prior-art references: [Rust call expressions](https://doc.rust-lang.org/reference/expressions/call-expr.html), [ECMAScript CopyDataProperties and iterator operations](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-copydataproperties), and [ECMAScript argument-list evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-argument-lists-runtime-semantics-argumentlistevaluation). Rust has ordinary positional operands, not this proposal's named object-spread protocol; its analogy is deliberately limited throughout.
