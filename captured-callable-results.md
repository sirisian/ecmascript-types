# Results through captured callable aliases

A function that calls a stable copy of a declaration has the same result as one that calls that declaration directly. A consumer can depend on this result before anyone invokes the function.

```js
function scope() {
  function pick(k: string): string { return k; }
  const read = pick;
  function forward(k: string) { return read(k); }
  const callback: (k: string) => boolean = forward; // static type error
}
```

Signature help for `forward` should show `(k: string) => string`. The error belongs at the initializer of `callback`. Changing `read(k)` to `pick(k)`, inserting an earlier call of `forward`, or moving the declaration of `read` below the assignment leaves the comparison unchanged. The same applies when a function accepts `forward` as a callback argument.

## What the copy preserves

1. Resolve the initializer in its own scope and at its position in the program. Follow the [ordinary rules for immutable aliases](immutable-callable-aliases.md) and [declaration provenance](named-callable-provenance.md). A shadowing parameter, a type application or an import can change which contract is available.
2. If a captured initializer finishes after its consumer was checked, reconsider the results and comparisons that depended on it. A pending result, a private inference approximation and a completed unknown result have different meanings. A join of `any` publishes nothing. A written `any` result on the function being compared remains a written result.
3. Within one declaration environment, solve recursive invocation dependencies together. Copying a function value does not invoke it. Keep each generic environment's substitutions separate. Use the normal [overload result rules for composites](composite-overload-results.md) when the copied value is an overload group.
4. Check the resulting function contract where it is consumed. Initializers still run in source order. A reference to an array element can still become invalid between creation and invocation.

```js
function run() {
  function pick(k: string) { return k ? forward("") : "done"; }
  const read = pick;
  function forward(k: string) { return read(k); }
  return forward("go");
}
run(); // "done"
```

Here the nonrecursive branch contributes String. Both functions eventually produce String. An intermediate `never` used while solving the recursive call must not become a runtime check on the answer.

```js
function early() {
  function pick(k: string): string { return k; }
  function forward(k: string) { return read(k); }
  const callback: (k: string) => string = forward;
  return callback("go");
  const read = pick;
}
early(); // ReferenceError when forward reads read
```

## Which value was copied

The source binding and the function object have different lifetimes. A copy retains the object it read. A replacement must satisfy the source binding's written obligations. It does not inherit the prior function's inferred return or the checker's private approximation.

```js
function before() {
  function pick(k: string) { return k; }
  const read = pick;
  pick = function (k) { return true; };
  function forward(k: string) { return read(k); }
  return forward("old");
}
before(); // "old"
```

```js
function after(change: boolean) {
  function pick(k: string) { return k; }
  if (change) pick = function (k) { return true; };
  const read = pick;
  function forward(k: string) { return read(k); }
  return String(forward("old"));
}
after(true) + "/" + after(false); // "true/old"
```

In the second program the original String result alone cannot justify a String requirement on `read`. A write through a captured name or an exposed writable location has the same consequence. A same-spelled binding in an unrelated scope has none. See [lexical mutation identity](inference-provenance.md#lexical-mutation-identity).

## Decision

The design must preserve declaration-order independence, ordinary participation, the identity of a copied value, and every runtime initialization and liveness check. An implementation may share work across equivalent queries if the inputs include the bindings, instantiation and flow facts that affect the answer.

| Direction | Ergonomics and cost of a wrong guess | Prior art and limits | Production engine cost | Type and reference guarantees | Decision and other effects |
| --- | --- | --- | --- | --- | --- |
| Always leave captured calls gradual | Completion loses the return type. A wrong callback can fail far from its assignment. | Rust function items retain their identity across a copy. JavaScript can also replace a binding. | Cheap analysis, more dynamic checks and little result information for optimization. | Preserves dynamic guards but discards an established contract. | Reject for stable copies. Keep gradual behavior for genuinely unknown results. |
| Require a written result on every wrapper | Predictable help after annotation. Extracting a local helper forces users to repeat its result. | Rust named functions spell out non-unit results. Rust closures and TypeScript functions can infer returns. | Straightforward boundary checks. No new shapes. | Written results are enforceable and preserve liveness. Mandatory repetition breaks the existing inference rules. | Retain as an option. Reject as a requirement. |
| Substitute the original declaration through every immutable copy | Good suggestions until a replacement makes the displayed result wrong. | Rust distinguishes a function item from a function pointer. The immutable destination alone cannot establish the source value. | Speculative target assumptions need invalidation through stores, branches and escaping references. | Can reject valid replacements, ignore shadowing or mistake a private result for a public one. | Reject. It can also expand recursive aliases indefinitely. |
| Use the signature available at first observation | Completion and acceptance depend on whether an earlier call happened to request the result. | TypeScript contextual inference explains why the destination matters. It supplies no runtime order rule for this proposal. | Cheap on a single pass, but cached incomplete answers can outlive their evidence. | Confuses unfinished dependencies with unknown results and can expose a recursive seed. | Reject. Declaration order would become observable in diagnostics. |
| **Complete dependencies for the copied value and revisit affected comparisons** | The direct and copied calls agree. A wrong callback fails at the consumer, including in unused code. | Rust capture identity and ECMAScript binding reads give separate parts of the model. Neither defines this proposal's publication rule. | Track dependencies during checking. Reuse existing function objects, shapes and call-site inline caches. No runtime alias field is required. | Honors participation, generic environments, source-position writes, initialization and reference liveness. | **Adopt.** A linked module can supply missing evidence. An unresolved source retains its dynamic checks. |

The [Rust Reference on function items](https://doc.rust-lang.org/reference/types/function-item.html) distinguishes item identity from coercion to a pointer. Its [closure rules](https://doc.rust-lang.org/reference/types/closure.html) distinguish modes of capture. JavaScript continues to read a lexical binding when the closure executes, as in [ECMAScript GetBindingValue](https://tc39.es/ecma262/multipage/executable-code-and-execution-contexts.html#sec-declarative-environment-records-getbindingvalue-n-s). The [TypeScript inference handbook](https://www.typescriptlang.org/docs/handbook/type-inference.html) gives the tooling analogy for contextual typing.

See specification `sec-callable-value-publication`, `sec-initializer-inference-obligations` and `sec-inference-fixpoint`.
