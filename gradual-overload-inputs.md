# Calling an overload through a copy of an untyped value

A value can lose a specific type without losing its position in a call. Copying that value into an ordinary binding keeps the checks that can be made independently of the value.

```js
function pick(k: string): string { return "s"; }
function pick(k: boolean): boolean { return k; }
function show<T: type>(v: T): string { return String(T); }

const read = pick;
const k: any = "v";
const x = k;
const v = read(x);
String(v) + "/" + show(v); // "s/boolean | string"
```

The immutable alias `read` gives the caller a stable overload group. The String value makes the first declaration run. The argument's Static Type allows either successful result, so completion on `v` can offer common operations such as `toString`. Test `v is string` to use `v.length`. Changing the initializer of `k` to `true` gives `"true/boolean | string"`. Changing it to `1` causes a `TypeError` at dispatch.

The call also gives `boolean | string` when it runs inside a loop after the same initializer of `read`. A later write to `globalThis.pick` cannot replace the function already copied into `read`. A fresh `pick(x)` in the loop can see an earlier iteration's replacement. See [ordering global reads in loops and callers](global-call-origins.md#loops-and-callers).

The independent checks below assume a known group. If [a global property write can replace the group](replaced-global-overloads.md), old parameter names and results may both be unavailable. Use the signature of a saved value or an independently checked view where one exists.

Try each replacement below **in place of the last two statements**. The difference between a context at the call and a check of an already obtained result is observable.

| Replacement | Outcome with `k` as written |
| --- | --- |
| `read(x, 2)` | An extra argument is a type error before execution. |
| `read(k: x)` | The name is known. The String overload runs. |
| `const v = read(x); const s: string = v;` | The result might be Boolean. The assignment is a type error before execution. |
| `const s: string = read(x);` | The declared result context leaves the String overload. A Boolean input would fail at dispatch. |
| `if (x is string) { const v = read(x); show(v); }` | The guard supplies the String input. The result is `string`. |
| `const untyped: any = read; untyped(x, 2);` | The callee itself is erased. This call reaches runtime dispatch. |

## When does a read supply `any`?

Use the type at the read. First account for declarations, inference, the incoming control flow and any applicable constant rules. For an ordinary binding left without a specific type, the binding rules supply `any`. This includes a plain parameter and the unannotated copies in the examples below.

```js
// Use the same declarations through const k above.
const box: { k: any } = { k };
const { k: item } = box;
let x = item;
const a = read(x);
x = true;
const b = read(x);
String(a) + "/" + String(b) + "/" + show(b); // "s/true/boolean | string"
```

- `const x = k`, `const x = box.k` and a copy of a declared `any` return all leave the value choice open. A mutable binding can change between calls. A local declaration hides the outer one, even when both spell the same name.
- `const x := k` explicitly requests an inferred type. A completed `any` fails that request. A copy with `=` does not make a later `:=` succeed.
- `const x = "v"` can supply String constant evidence for concatenation without acquiring an annotated String contract. `const x = 2` can retain the independent numeric literal rules. Erasure cannot recover digits from the stored value.
- `const x = p` reads the current referent of a reference binding `p`. Later writes through `p` do not change the copy. Passing `ref p` still requires a compatible location. Another argument can expire that location before the call binds it.
- Apply [erased argument placement](erased-overload-arguments.md) after resolving names. In `read(k: x, k: true)` the first expression runs, but only `true` reaches this fixed parameter. A named rest can receive separate contributions.

A missing answer during checking has several causes. An unlinked import, an unfinished initializer and a flow fact awaiting a predecessor can all lack a current type. A checker must keep the dependency and revisit the read when its inputs change. Completing that judgment establishes no fact about whether the value binding has initialized. The ordinary temporal dead zone still applies.

## Crossing a module boundary

```js
// producer
const k: any = "v";
export let item = k;
export function change() { item = true; }
```

```js
// consumer, with pick, show and read as above
import { item, change } from "producer";
const copy = item;
change();
const a = read(item);
const b = read(copy);
String(a) + "/" + String(b) + "/" + show(b); // "true/s/boolean | string"
```

The import tracks the exporting binding. The local copy keeps the earlier value. A rename, re-export or resolved namespace member uses the same producer and local binding name. A pair of uninitialized exports that copy each other supplies no independent input. A declaration in the same module can still complete independently. Checking a module graph never calls `change` or obtains the current value through a getter.

## Design choices

[Rust's local inference](https://doc.rust-lang.org/reference/statements.html) and [inferred type placeholder](https://doc.rust-lang.org/reference/types/inferred.html) illustrate why a question still being solved differs from an established erased interface. A Rust [`&dyn Any`](https://doc.rust-lang.org/std/any/index.html) can require a type test or downcast to regain access to specific operations. Rust has no equivalent of this JavaScript overload group. [C# `dynamic`](https://learn.microsoft.com/en-us/dotnet/csharp/advanced-topics/interop/using-type-dynamic) can postpone overload resolution to runtime. This proposal also retains independent static checks on a known group.

| Treatment of an untyped read | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Skip checking whenever a binding lacks a specific type | A harmless copy hides a bad argument count and loses common result members. | C# dynamic dispatch illustrates the late error. Rust preserves the interface of a copied reference. | Cheap initial exit, more missed opportunities to specialize checks. | Safe while waiting, incomplete for a finished binding. References still need admission. | Reject. Error timing depends on spelling. |
| Treat every missing answer as `any` | Early suggestions can disappear once the producer is known. A spurious error can block a valid program. | Rust's `_` asks for inference and cannot stand in for an erased interface. | Simple lookup, but provisional results can invalidate downstream decisions. | Can seed a cycle or lose an unresolved location contract. | Reject. Traversal order can change the result. |
| Recover the initializer or the last observed value | Precise suggestions for the example, unsafe after a write or an erased boundary. | Rust can infer a concrete local type before erasure. An erased value still needs evidence to downcast. | Speculation about mutable values needs guards and invalidation. Object shapes can make an inline cache polymorphic. | Violates explicit erasure and can confuse a copy with a location. | Reject as a general rule. Keep the existing narrowing and constant proofs. |
| **Use the completed binding judgment at the call** | Preserve arity checks and common members. A guard gives more precise completion. | Rust distinguishes inferred and erased types. C# illustrates runtime selection. | Reuse existing dependency and dispatch information. No new object shape, runtime tag or inline cache key. | Defer unresolved inputs, preserve invariant references and recheck liveness after effects. | **Adopt.** An annotation, guard or explicit conversion expresses a more precise intent. |

| Transfer between modules | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Drop the distinction at export | Moving a declaration to another file can hide an invalid call. | Rust exposes declared interfaces across crates. ECMAScript imports can track mutable values. | No extra link metadata. | Avoids a premature contract but loses independent obligations. | Reject. Import spelling would affect checking. |
| Synthesize an ordinary exported type from an absent record | A consumer can see a result before the producer has finished. | Rust requires a solved signature at a public boundary. An ECMAScript cycle can still be pending. | Small map change, potentially broad invalidations. | Can manufacture type or alias evidence and make a cycle appear solved. | Reject. Also changes unrelated consumers of exported types. |
| Inspect the exporting cell or sample the namespace object | Completion follows one execution and may be stale at the next call. | Rust downcasts inspect an actual value. JavaScript linking precedes value initialization. | Adds cell reads, guards and dependencies on mutation. | Can touch an uninitialized or expired location and give a value copy live semantics. | Reject. Effects and timing would be observable. |
| **Track completion by resolved binding** | Named, renamed and namespace reads agree. A local copy can retain its own earlier value. | ECMAScript supplies binding identity. Rust's distinction between inference and erasure applies within each checking context. | Sparse per-source metadata and dependency comparison at link time. No namespace shape changes. | Retain pending producers through cycles. Restore prior publications on failure. Ordinary reads still check initialization and liveness. | **Adopt.** The representation is an implementation choice. Only the completed judgment crosses the boundary. |
