# Calling a replaced Script function

A Script function declaration installs a value in a writable global property. The function carries its overloads. The property has no callable type just because it initially held that function.

```js
function pick(k: string): string { return "s"; }
function pick(k: boolean): boolean { return k; }
const k: any = "v";
const x: any = k;
const saved = pick;

globalThis.pick = k => 1;
const current = pick;
const n: number = pick(x);
const m: number = current(x);
const s: string = saved(x);
typeof n + "/" + n + "/" + m + "/" + s; // "number/1/1/s"
```

The old group has no Number result. Applying its result filter to `pick(x)` would reject the Script before the replacement could run. Splitting the call into `const v = pick(x)` and `const n: number = v` already admits the new result. The direct call must allow the same replacement to run. A result context still participates in selection when the *actual* function is overloaded. For instance, `saved(x)` in a Number context is a type error before evaluation. The two forms need not agree for a known group.

## Which obligations survive?

**Recommendation.** Determine the callable view at the read. If a store through the global object can have replaced the property, stop using candidates supplied solely by the former declaration. Apply any independently established type. Otherwise check the value as `any`, including when it supplies a plain copy. Keep the actual call context and the receiving check. Apply this to single, generic and overloaded functions alike.

For the following alternatives use the declarations and inputs above through `const saved = pick`. Run each row separately.

| Change and use | Outcome | What determines it |
| --- | --- | --- |
| `globalThis.pick = k => 1` then `pick()`, `pick(1)` or `pick(x, 2)` | Each returns 1. | An ordinary replacement can ignore missing or extra inputs. |
| `globalThis.pick = renamed => 1` then `pick(renamed: x)` | Returns 1. | The replacement accepts that name. Using `k: x` instead throws a TypeError during the call. |
| `globalThis.pick = k => false` then `const n: number = pick(x)` | TypeError after entry. | The Number binding rejects the result. |
| `globalThis.pick = k => 1` then `const s: string = pick(x)` | `typeof s` is `"string"` and `s` is `"1"`. | The receiver performs its ordinary conversion. |
| `globalThis.pick = pick` then `const n: number = pick(x)` | TypeError during overload resolution. | The actual group still receives the Number context. A possible replacement does not establish a different identity. |
| `globalThis.pick = k => 1` then `const f: (k: string) => number = pick` and `f(1)` | Type error before evaluation. | The annotation supplies its own input requirement. With `f("v")` the result is 1. |
| `globalThis.pick = k => 1` then `const f := pick` | Declaration inference fails. | The former declaration cannot establish an inferred storage type. An ordinary `const f = pick` can copy the value. |
| `globalThis.pick = k => 1` then `pick(...1)` | Type error before evaluation. | Spread eligibility can be checked independently of any candidate. |
| `pick = k => 1` | Type error before evaluation. | Direct checked assignment still has to satisfy the binding's declared type. |

Signature loss also changes argument construction. For example, the original `uint64` parameter can preserve the source digits of a literal that an ordinary Number rounds. Its mere presence on the former declaration cannot change what another function receives.

```js
function pick(x: uint64, k: string): string { return String(x); }
function pick(x: boolean, k: boolean): string { return "b"; }
const k: any = "v";
const saved = pick;
globalThis.pick = (x, k) => String(x);
saved(9007199254740993, k) + "/" + pick(9007199254740993, k);
// "9007199254740993/9007199254740992"
```

A replacement with a `ref` parameter still requires an appropriate location. Use the existing reference evaluation and admission order. In this example the second argument invalidates the reference obtained for the first. The TypeError occurs before the replacement body increments `hits`.

```js
function pick(k: string): string { return "s"; }
function pick(k: boolean): boolean { return k; }
let hits = 0;
globalThis.pick = function(ref n: uint8, k: any) { hits++; return n; };
let a: [].<uint8> = [1];
let out = "";
try { out = String(pick(ref a[0], (a.reserve(64), "v"))); }
catch (e) { out = e.name; }
out + "/" + hits; // "TypeError/0"
```

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Impose the initial group at every property write | Fixed suggestions. Ordinary JavaScript replacement can fail at the store. | Rust `fn` storage requires a compatible signature. A JavaScript global property accepts arbitrary values. | Adds property metadata and store guards to reflection and alias paths. | Could enforce a new invariant only by checking every write. Still needs live references at entry. | Reject. Changes the observable property contract and the behavior of existing Script code. |
| Keep the original candidates at each read | Detailed suggestions can block a working call before entry. | Rust function items identify a specific function. The current property can hold another. | Cheap lookup. A stale target can drive literal construction or specialization. | Applies the wrong domains, names, modes and declared results. | Reject. Keeping a receiving check cannot undo a false early error. |
| Remove just the declared result filter | Fixes the Number example. Completion still advertises obsolete arguments. | Rust separates inputs and outputs but checking a function pointer assumes both. | Reuses candidate and inline cache data for the wrong placement. | A former parameter can create a width, require a borrow or reject a valid name. Return-only ties can become spurious ambiguities. | Reject. The property guarantees neither half. |
| Drop every check when target identity is uncertain | Loses useful input errors and signature help even on annotated views. | JavaScript supports dynamic calls. Rust shows why a signature can survive unknown identity. | Too many dynamic calls and missed specialization opportunities. | Loses stable copies, typed views and independent spread checks. Cannot justify skipping liveness checks. | Reject. Confuses a value reached through `any` with [an argument of type `any`](gradual-overload-inputs.md). |
| **Use each independent view at the actual read** | Show the previous declaration as a navigation hint. Offer definite parameter completion for saved or checked views. An unknown name may fail at invocation. | Rust separates function items from function pointers. ECMAScript supplies the writable property and operand order. | Reuse binding and effect summaries. Guard a call cache by the captured target and applicable view. No new application object shape. | Keeps checked stores and all independent obligations. Dispatch and reference checks use the actual operands. | **Recommend.** Preserves contextual selection when the actual value is still a group. |

## Which operation can replace the group?

Use [global mutation ordering](global-call-origins.md#loops-and-callers) and [stored value routes](global-effect-escapes.md). Match the affected storage and property key. Include property writes, descriptor definitions, deletion attempts and reflective equivalents. An unknown key on a possible global receiver can affect any global property. A write to a known different property cannot replace this one. Track invocations of dynamic and earlier source code with access to that storage, including implicit invocations. A module or local namesake has its own storage.

Preserve operations in order. Account for possible earlier iterations and calls in a helper's callers. Creating a function, binding its arguments or inspecting its descriptor does not run its body. Evaluate an initializer at capture and the callee before its arguments. A later write can affect the next lookup.

```js
function pick(k: string): string { return "s"; }
function pick(k: boolean): boolean { return k; }
const x: any = "v";
function change() { globalThis.pick = k => 1; return x; }
const s: string = pick(change());
const n: number = pick(x);
s + "/" + n; // "s/1"
```

Distinguish a possible replacement from a conservative reason to withhold a result assumption. For example, a conversion may need a runtime check. A conversion that can invoke a method containing a store must also account for that store. A conversion by itself supplies no assignment to the function property. Keep the full [receiving proof](global-call-origins.md) even where ordinary call checking retains useful signatures. Neither an incomplete effect summary nor a lost candidate is evidence that a check can be elided.

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and reference liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Check only direct writes or match by spelling | Misses replacement through a helper and loses local suggestions after unrelated writes. | Rust's lexical places help with shadowing. JavaScript aliases and reflection need more. | Fast scan. Poor dependencies for global loads. | Misses stores and can apply stale argument contexts. | Reject. Cannot distinguish storage or invocation order. |
| Withdraw on every obstacle to proving a result | An earlier `String(v)` can erase unrelated generic completion or change the next literal's width. | Rust can keep a declared type across unknown effects. A general JS effect barrier says little about this property. | Broad loss of specialization and unnecessary dynamic placement. | A weaker optimization proof can change a type or value even with no matching store. | Reject. Precision is observable here. |
| Require a proven new target before withdrawing | Appears precise until a branch or opaque call changes the value. | Rust knows the type of every assignable target. No equivalent restriction exists here. | Exact heap and activation reconstruction is unbounded. | A possible replacement suffices to invalidate a compulsory old filter. Probing a getter would change order and liveness. | Reject. Checking must never invoke user code to predict the target. |
| **Track possible replacements at the contributing read** | Keeps completion for earlier captures. Show uncertainty when a reachable store or external invocation precedes the read. | ECMAScript orders capture and invocation. Rust's copy analogy stops at the lack of a typed slot. | Index effects by key, binding and activation. Keep call-site guards and generic caches private. | Conservatively admits a possible self-store. Preserves the actual receiving context and reference checks. | **Recommend.** Use the same evidence for inference, argument construction and diagnostics. |

The [ECMAScript Global Environment Record](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-global-environment-records) and [call evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall) supply the storage and evaluation model. Rust's [function items](https://doc.rust-lang.org/reference/types/function-item.html) and [function pointers](https://doc.rust-lang.org/reference/types/function-pointer.html) distinguish identity from signature. Rust has neither this global-property replacement model nor this form of runtime overload selection. The static decisions here belong to this proposal.
