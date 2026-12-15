# Overload results for stored composites

A broad [Composite](composites.md) argument can reach a more specific overload. The fallback makes a call legal. Which body runs still depends on the frozen value. A saved result must account for both possibilities.

```js
function pick(k: Composite.<{ x: number }>): string { return "point"; }
function pick(k: Composite): boolean { return false; }
const read = pick;
function kind<T: type>(v: T): string { return String(T); }
const key = Composite({ x: 2 });
const result = read(key);
String(result) + "/" + kind(result); // "point/boolean | string"
```

The immutable alias makes the callable stable even in a script. The bare constructor gives the binding the static type `Composite`. The stored key has a Number field, so the first declaration wins at dispatch. A different key with a string field would reach the second. Completion on `result` can offer operations safe for both types. After `if (result is string)`, it can offer `length`. Assigning the saved result directly to either `boolean` or `string` is a static error.

## When the caller supplies a result type

```js
function pick(k: Composite.<{ x: 2 }>): string { return "two"; }
function pick(k: Composite): boolean { return false; }
const read = pick;
const key = Composite({ x: 2 });
function forward(k: Composite) { return read(k); }
const flag: boolean = read(key);
String(forward(key)) + "/" + String(flag); // "two/false"
```

The Boolean context on the last call to `read` filters the declared returns before ranking. The call inside `forward` has no such context. Publishing only `boolean` for the wrapper would feed a false expectation back into its body and redirect the call. Its inferred result is `boolean | string`. A written `: boolean` on the wrapper would deliberately supply the Boolean context.

A direct `const text: string = read(key)` in this example fails at the call. The result context excludes the fallback, and the broad argument alone cannot establish the shape. To request that case, test the key first or establish the shape when creating it. The same distinction applies to `x: number` and to [singleton fields](composite-singletons.md).

```js
function pick(k: Composite.<{ x: number }>): string { return "point"; }
function pick(k: Composite): boolean { return false; }
const read = pick;
const key = Composite({ x: 2 });
if (key is Composite.<{ x: number }>) {
  const text: string = read(key);
  String(text.length); // "5"
}
```

## What evidence survives

1. Keep the call's own result context. Establish [fresh construction contexts](contextual-composite-creation.md) and [independent generic bindings](dependent-overload-inputs.md) as usual. Check the full call. Discard every tentative result when a proposed context fails. An impossible call still fails, and existing ambiguity and runtime checks still apply.
2. For an admitted call with a composite argument, keep the declarations admitted before ranking. Also consider each remaining declaration with compatible declared result and a possible placement of **all** supplied arguments. Use the same rules for names, missing arguments, rest distribution and borrows. At a by-value position a union can supply any individually compatible arm. This includes non-composite arms and unions in other positions.
3. A by-value composite can supply a more precise shape permitted by [overlap](composite-overlap.md), including a field whose presence was optional. Respect readonly permissions on ordinary views. Reject a known conflicting width, required payload, object versus tuple kind, incompatible fixed length or incompatible sibling. A shape possibility supplies no argument context, match rank, type binding or borrowing permission.
4. When a further declaration survives or a scalar payload still needs testing, take the canonical union of all the available value results. Use each independently instantiated declared result or, in its absence, the function's published inference. An open result, `any`, a missing publication, a reference result or `void` prevents this guarantee. A provisional inference keeps its ordinary dependencies. A single effective result remains precise. With no additional possibility or pending payload, keep the ordinary winner.
5. Keep facts specific to a body separate from this value type. Even two Boolean returns do not imply the same narrowing predicate. An unproven callee identity, erasure or a separately unresolved binding retains its usual limits. A copied referent must still be live at the ordinary read. A reference receiver still requires its invariant contract. No checks are elided on the strength of this union.

```js
function pick(k: Composite.<{ x: number, y: string }>): string { return "pair"; }
function pick(k: Composite): boolean { return false; }
const read = pick;
function kind<T: type>(v: T): string { return String(T); }
const key = Composite.<{ x: number, y?: string }>({ x: 2, y: "yes" });
const result = read(key);
String(result) + "/" + kind(result); // "pair/boolean | string"
```

```js
function pick(k: Composite.<{ x: 2 }>): string { return "two"; }
function pick(k: Composite): boolean { return false; }
const read = pick;
function kind<T: type>(v: T): string { return String(T); }
const key = Composite.<{ x: number }>({ x: 3 });
const result = read(key);
String(result) + "/" + kind(result); // "false/boolean"
```

In the last example the independently written payload at the established width rules out the singleton. Evaluating an arbitrary expression to learn its payload would introduce effects into checking. A plain `Composite.<{ x: number }>` parameter carries no such evidence about the payload.

## Design choices

[Rust match expressions](https://doc.rust-lang.org/reference/expressions/match-expr.html) and [least upper bound coercions](https://doc.rust-lang.org/reference/type-coercions.html#least-upper-bound-coercions) illustrate how several possible paths can have one usable result. Rust finds a common coercion target for match arms. This proposal already has canonical unions and runtime overload selection. [TypeScript overload resolution](https://www.typescriptlang.org/docs/handbook/2/functions.html#writing-good-overloads) requires one matching overload for a call. Its overload declarations do not install competing JavaScript bodies. Neither analogy determines dispatch here.

### Should a potential shape change admission or dispatch?

| Direction | Completion and wrong guesses | Prior art and limits | Production engines | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Publish the statically admitted fallback | Suggests Boolean operations for a possible string. A saved result can fail after the body ran. | A single TypeScript overload describes an implementation contract. These bodies can differ. | Cheap checking, invalid result assumptions in optimized callers. | A wrapper's inferred type can redirect dispatch. | Reject. Saving or forwarding a value changes the outcome. |
| Accept broad arguments at every shaped use | Suggests fields before testing them. Missing fields fail late. | Rust requires evidence to use a matched variant. | More dynamic guards and less predictable property access. | Loses known assignment errors and risks manufacturing a construction context. | Reject. The change would reach ordinary assignments too. |
| Bind the checked winner permanently | Precise completion, surprising differences after erasure. | Rust resolves ordinary methods statically under a different dispatch model. | Cheap direct invocation, separate rules for dynamic call sites. | A copied callable can select a different body. | Reject. Changes existing dispatch semantics. |
| Require an explicit shape test before any such call | Simple advice, extra tests even with a fallback. | Rust explicit matching is useful when an arm needs more evidence. | Straightforward guards, including redundant ones. | Safe for borrows but refuses calls already covered. | Reject as a general requirement. Keep tests available to request precision. |
| **Keep admission and account for possible runtime results separately** | Completion exposes safe uses immediately and a guard recovers precision. | Rust separates a match result from facts inside one arm. | Additional checking work only. Runtime dispatch keeps its existing guards. | No widening of input contracts, bindings or references. | **Adopt.** Preserves direct, saved, wrapped and erased behavior. |

### How precise should the result be?

| Direction | Completion and wrong guesses | Prior art and limits | Production engines | Types and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Erase on every uncertain selection | Loses shared operations and permits mistakes until execution. | Rust generally requires a usable common result. | No extra checking, fewer static optimization facts. | Withholds even proven contracts and predicates. | Reject except where a result is genuinely unknown. |
| Union the entire group | Unrelated overloads force unnecessary guards. | Unreachable Rust arms are a poor model for arguments already ruled out here. | Simple scan. Spurious alternatives can weaken specialization. | Safe overestimate for closed value results, ignores known contradictions. | Reject. Adding a disjoint declaration should preserve a precise use. |
| Prove exactly which winners can occur | Most precise suggestions when a proof exists. | Rust pattern coverage handles a more restricted set of tests. | Interacting assignments, unions and parameterized shapes can multiply cases. Trying predicates can run user code. | A speculative read can touch a stale borrow or change effects. | Reject as a requirement. Independent contradictions remain useful. |
| **Union complete possible placements after contextual filtering** | A guard may occasionally be needed for a dominated declaration. Closed shared returns stay useful. | Rust common arm results motivate the guarantee. Canonical unions are specific to this proposal. | Reuse placement and overlap. Avoid enumerating combinations of union arms. | Preserve width, presence, invariant slots and unknown-result boundaries. A common return grants no body-specific predicate. | **Adopt.** Bounded and independent of declaration order. |

A production implementation can reuse shape checks already needed by dispatch. Two keys can have the same stored shape and different singleton payloads. An inline cache for a singleton-sensitive choice still needs its value guard. The result union changes neither key identity nor object layout, and checking never invokes an accessor, evaluates a default, builds a sample key or reads through a reference.
