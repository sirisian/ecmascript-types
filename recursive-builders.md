# Recursive type builders

A builder can describe a finite type graph even when its input has infinitely many paths. Consider [the kit's `deepPartial`](typeprogramming.md#46-recursive-builders) applied to a category with a parent.

```js
type Category = { name: string, parent: Category | null };
type Draft = deepPartial(Category);
type Written = { name?: string, parent?: Written | null };

Draft === Written;                              // true
const parent = Reflect.getReflection(Draft).properties.find(p => p.name === 'parent');
Reflect.getReflection(parent.type).members.includes(Draft); // true
```

The result has one recursive object. An editor can offer `name` and `parent` at each level, with the same optionality and null checks as for `Written`. An author who accidentally returns the recursive call alone gets a formation error at the type computation. Increasing the evaluation allowance cannot supply the missing structure.

## What a recursive call means

1. Enter type evaluation for a computed type. Select the function, bind its receiver, generic parameters and arguments and enforce the entry contract. While evaluating it, include calls that return `type` through helpers, methods and callbacks. A recursive invocation of the selected builder inherits its result mode. Ordinary value helpers continue computing values.
2. Compare the call with the active calls in this computation. Include the actual function, the data captured by that function and its lexical helpers, effective receiver, selected generic bindings, result mode and all actual arguments. Take the data snapshot on entry. An unbound generic application has a separate [deferred representation](https://sirisian.github.io/proposal-runtime-types/#sec-deferred-applications).
3. On a repeat, supply a private edge to the active result. The edge can pass through a `type` parameter, a helper result, or local data. A second request for the same edge has the same identity. It gives the builder no fields to inspect. A fresh call after completion evaluates normally unless a reusable result is available.
4. `Reflect.makeType` can place an edge in a property type, an index value, an array element, a tuple position, a union or intersection, or a signature's receiver, parameter or result. A construction that depends on an open edge is itself unfinished. Checking an index key, applying a default to that position, reading layout, reflecting, testing assignability, or forming a generic argument requires a completed operand. Independent checks still run immediately.
5. Resolve each edge to the owner's result. Validate all newly closed constructions, including discarded results, using [both recursive alias tests](recursive-alias-formation.md#completing-the-graph). Every cycle must describe structure and break inline storage. A bare self return describes nothing. A dynamic array of itself is possible. A fixed array of one element of itself would require infinite storage. Adding a second, safe branch cannot fix that branch.
6. Intern complete graphs. Run pending helper result clauses in return order against each helper's own type, then the owner's clauses. Within a pending check, a read of an operand that has completed gives its Type Object. No parameter or property is rewritten. Failure discards the affected computation's outstanding work. An unfinished operand cannot become an initialized type binding or a reusable result.

```js
function build(T: type): type {
  return Reflect.makeType({ kind: 'array', element: build(T) });
}
type X = build(uint8);
Reflect.getReflection(X).element === X; // true
```

Changing `build(T)` in the element position to `Reflect.typeOf(build(T))` tries to inspect an unfinished type. Even if a particular implementation uses an object internally, the user cannot reflect an empty object there.

## Design decisions

### What to do when a call repeats

[Rust E0072](https://doc.rust-lang.org/error_codes/E0072.html) illustrates why recursive storage needs indirection. Rust's check concerns type layout. Here a function computes a graph, so a call can repeat before any node on its cycle is known.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Keep calling until a limit | Even a valid tree loses completion. A larger limit looks like a fix. | Rust has compile-time limits alongside layout checks. | Cheap counter, potentially many calls and frames. | Cannot produce a finite graph for a repeated input. | Reject. The limit diagnoses a resource issue. |
| Reject every repetition | Good location for a bare return, false error on the parent example. | Rust permits indirection in recursive layouts. | Active lookup only, stable instance shapes. | Rejects legal alias graphs. | Reject. It would require a separate graph API for common transformations. |
| Publish a provisional Type Object | Completion and reflection could expose properties that later change. | A forward type declaration in Rust does not expose an object with a partial layout. | Needs invalidation of canonical keys, shapes and inline caches. | A provisional value could escape, or appear to satisfy a check before it is valid. | Reject. It would make observation order significant. |
| **Supply a private edge and validate on closure** | Ordinary builders work. Premature inspection fails at that operation. | Uses Rust's finite-layout principle and this proposal's stronger productivity test. | Active table and graph walk during computation. Completed types use existing shapes and caches. | Every cycle is checked. No new reference capability or mutable public type. | **Choose.** This also works with mutually recursive calls and discarded nodes. |

### Which calls are equal

[Rust closures](https://doc.rust-lang.org/reference/types/closure.html) illustrate why a function can depend on captured bindings. A Rust closure type alone would tell us little about the current value of a JavaScript capture. JavaScript's [`Array.prototype.map`](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.map) also supplies an index and the original array. The kit uses `members.map(member => partialTree(member))` to request exactly the unary application.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Use the declaration and first type argument | Looks predictable until a countdown, overload or different receiver gets the wrong result. | Rust specialization considers the actual generic bindings. It does not model a JS receiver. | Small key and fast lookup. | Conflates different closures, specializations and progress through local data. | Reject. A false cycle can change the computed type. |
| Identify every object by identity | Rebuilding `['id', 'name']` can unexpectedly exhaust the budget. | JS object equality works this way. The proposal already gives compound constants structural application identity. | Small identity keys, more missed recurrences. | Fails to recognize equivalent inputs and mutation of the same object. | Reject as a general rule. Retain identity for functions, receivers and opaque objects. |
| Serialize or read every object | A getter could run just because an editor requested a type. | Neither Rust capture analysis nor JS equality performs arbitrary user serialization. | Allocates strings or calls user code, loses predictable access paths. | Risks invoking traps, reading a borrow, or collapsing distinct keys. | Reject. The lookup itself must be unobservable. |
| **Use the selected call with entry snapshots of data** | A changed local counter or field on the same receiver progresses. A repeated data constant closes the graph. | Follows the existing deferred application comparison and JS SameValue. | Scalar comparisons on the common path. Structural work is proportional to inspected data, with sharing and cycle detection. Stable data can be fingerprinted with equality checked on collision. | Distinguishes signed zero, bindings and actual arity. No getters, proxy traps or borrowed-location reads. | **Choose.** A later mutation cannot rewrite an earlier key. |

Compare primitive values with SameValue and interned types by identity. Compare regular expressions by source and flags. Compare plain data objects by their own data keys and values, and arrays by length, holes, keys and values. An accessor-bearing or exotic object outside that domain contributes identity. Compare receivers by identity and include the data snapshot of a plain local receiver. Follow captured functions to their directly captured bindings, visiting each function once. An ambient global receiver contributes identity only. The active comparison alone never authorizes skipping a later call. Reuse also has to preserve dependency evidence, declaration context, the identity of any retained predicates and the logical budget charge.

### Reusing completed work

An active call supplies an edge only while that call is open. After it completes, the comparison needs stronger evidence. A call that creates a new predicate can return a new type on every invocation even if its inputs are unchanged.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Use the active key as a permanent cache key | Repeated calls look cheap, but a fresh predicate could silently use a previous closure. | Rust's monomorphization shares code. It does not give each invocation the same captured values. | Fast hits at the cost of retaining environments and invalidation state. | Can reuse a stale context, skip charges or retain a dead reference. | Reject. Equal argument snapshots alone are insufficient. |
| Require every occurrence to run physically | Correct tools would repeat even a large pure computation on every edit. | JS permits optimizations that preserve observable behavior. Rust can also share constant work. | Repeats calls and graph walks even for immutable inputs. | A valid implementation strategy, with no added reference lifetime. | Reject as a requirement. It forbids a safe optimization. |
| **Give eligible calls one semantic result while accounting for each use** | Completion and diagnostics agree across modules and cold or warm caches. | Like Rust reusing a compiler query only with valid inputs. The extra JS obligation is the identity of retained functions. | Dependency checks and cost replay at reuse. The same interned types and shapes serve both paths. | Preserve declarations, captures, result context and charges. Never reuse failed, unfinished or fresh-predicate work. | **Choose.** An implementation may recompute when the observable outcome is identical. |

### When a helper owes a result check

A wrapper can build an array with an unfinished element and require `Reflect.getReflection(return).element === X`. Both sides need the completed type. A helper that already returned normally still owes its check if the caller discards that result.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Check immediately or forbid all such wrappers | Adding a valid postcondition breaks a working helper. | Rust can check ordinary signatures without executing a JS predicate. | No retained call context. | Immediate reflection cannot answer the predicate. Blanket refusal excludes safe cases. | Reject for ordinary inputs. Enforce entry checks immediately. |
| Skip the helper or check only the outer result | A false predicate can pass. Tooling would advertise an unchecked guarantee. | Rust checks obligations at their own boundaries. | Cheap but unsound. | The helper and owner may return different types. | Reject. Checking a different result loses the contract. |
| Keep the whole activation, including borrows | The code looks unchanged while a reference may silently live longer. | Rust can extend a borrow only where the lifetime rules allow it. | Pins frames and inhibits stack allocation and alias optimizations. | Violates the call boundary for reference arguments. | Reject. Pending work must confer no extra access. |
| **Check each completed result in its original context and refuse borrowed arguments for a delayed check** | Ordinary wrappers work. A helper using `ref` can still finish its check before returning. | Rust's lifetime restriction is relevant. Deferred JS predicates are specific to this proposal. | Retain the relevant environment and operand only for outstanding checks. No changes to instance shapes. | Preserves the lexical and generic inputs and return order. Failure cancels outstanding checks of the failed call. | **Choose.** A repeat supplies an edge without a second body or separate result contract. |

### Where to enable recursion and how to bound it

[Rust's recursion limit](https://doc.rust-lang.org/reference/attributes/limits.html) bounds some compile-time work. It does not dictate a host stack size or classify a layout. In this proposal the host can also set step, construction and nesting limits.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Apply the rule to every ordinary function returning `type` | A return annotation changes runtime recursion and debugging. | Rust permits compile-time-capable functions in ordinary calls. | Adds tracking and guards at ordinary hot call sites. | Changes effects and ordinary call lifetimes outside type evaluation. | Reject. Preserve ordinary calls. |
| Leave the kit's runtime traversal unprotected | The same import works in an annotation but overflows when called on a runtime type. | JavaScript recursion needs explicit cycle handling. | No setup, unbounded work on cyclic input. | Fails the kit's dual-use claim. | Reject. A user should be able to rely on the documented runtime example. |
| **Enter explicitly in the exported helper** | One public signature with the same completion and result in both positions. | A Rust constant context also identifies where evaluation is required. Its rules for calls differ. | Only the worker enters type evaluation. No special intrinsic or new public shape. | `return type partialTree(T)` uses the normal checked path and lifetime rules. | **Choose.** The kit remains ordinary source. |
| Lower the nesting limit or rely on the native stack | A callback can make previously valid input fail on a different host. | A Rust compiler recursion limit controls logical work. | Cheap, dependent on frame size and inlining. | May overflow before reporting a language error. | Reject. Reducing the allowance loses finite computations. |
| **Count logical work and allow resumable evaluation** | Invalid graphs and exhausted budgets have different diagnostics. | Rust also distinguishes resource limits from type validity. | Explicit frames, stack checks or continuations on the evaluation path. Ordinary inline caches are unaffected. | Count calls including callbacks and re-entry. Abandonment cannot be caught to select another type. | **Choose.** Use the same allowance regardless of cache warmth. |

## Implementation and verification

The [formal algorithm](https://sirisian.github.io/proposal-runtime-types/#sec-evaluatebuildercall) defines the behavior. Engine262 tracks active calls in `src/type-system/recursive-builders.mts`, collects structural operands in `src/intrinsics/Reflect.mts` and reuses recursive alias validation before exposing a type. Ordinary calls under the evaluation budget use the evaluator's existing trampoline. Opening an edge costs no construction request. A pending `Reflect.makeType` counts once, and calls to `GetTypeObject` still count under the normal accounting rules.

- `reflection/recursive-builders` exercises the original kit spelling, completed identity, reflection, callback recursion, explicit specialization, captures, receivers, invalid cycles, result predicates, borrowed arguments and recovery after failure.
- `foundations/type-computation-budget` distinguishes formation failure, changing inputs, ordinary helper recursion and low construction or depth limits. `standard-kit` checks the shipped module at both kinds of call site.
- An unfinished edge is supported in the construction positions above. A spelling such as `type [].<e>` that tries to use an unfinished local `e` as a generic argument still requires a completed type. The worker does not turn arbitrary recursive queries such as path enumeration into finite results.

The engine work covers active applications and completed graph interning. It introduces no general cache of successful builder calls. The examples do not establish coverage for every combination of cross-realm functions, deferred generic specialization, retained predicates and compound inputs.
