# Calling an overload with an argument of type `any`

A checked call can have a known set of signatures and an unknown input. Consider a function that accepts either a String or a Boolean.

```js
function pick(k: string): string { return "s"; }
function pick(k: boolean): boolean { return k; }

const read = pick;
const k: any = "v";
const value = read(k);
String(value) + "/" + String(read(k: k)); // "s/s"
```

The value of `k` selects the String overload. Changing its initializer to `true` gives `"true/true"`. Changing it to `1` gives a runtime `TypeError` because neither overload accepts the value. Adding an extra argument as in `read(k, 1)` is a type error before evaluation, whatever the value of `k`. The same checks apply in a function with a plain, implicitly `any` parameter. They also apply after [copying the value](gradual-overload-inputs.md) into `const x = k` or `let x = k`. A guard on `x` can supply a more precise type at the call.

The immutable alias in this example gives the caller a stable group. Completion on `value` can offer operations common to `boolean | string`. A guard such as `value is string` makes `value.length` available. Assigning the already obtained value to a String without a guard is unsafe. Writing `const s: string = read(k)` asks a different question. The declared result filters the overloads at the call. A Boolean input then fails at dispatch. An inferred result can describe a successful call but cannot select a declaration.

## Which decisions wait for the value?

1. Check declarations as usual. For each candidate, place contributions by their names, reference modes, count and rest positions. Erasing the type of an argument still leaves an argument. Reject independently impossible placements, constraints and declared results.
2. If nothing remains, report the conflict before evaluation. If no unknown occurrence survives placement, compare the remaining declarations normally. Otherwise keep each viable declaration, even a catch-all that seems to rank worse. An erased input supplies no preference between them.
3. For a [stable callee](immutable-callable-aliases.md), use the [possible result rule](composite-overload-results.md). Include independently established declared and published results before ranking. A union member, a more specific instance of a class or a compatible frozen shape in a sibling argument can add a possible result. Such a possibility cannot admit an otherwise invalid call or supply a construction context. If a necessary result is open, unavailable or `any`, retain the ordinary unknown result. A predicate belonging to one declaration cannot narrow a value here.
4. Evaluate the sources once in order. Resolve against the actual contributions in the original result context. Apply the selected declaration's ordinary defaults, conversions and reference checks. No match and an unresolved tie both throw a `TypeError` before an overload body runs.

A genuine tie can depend on the input. Here both declarations accept a String. No declaration accepts a Boolean.

```js
function read(k: string): string { return k; }
function read(k: string): boolean { return false; }

function tryRead(k: any) {
  try { read(k); }
  catch (error) { return error.name; }
}
const k: any = "v";
const flag: boolean = read(k);
tryRead(k) + "/" + tryRead(true) + "/" + String(flag); // "TypeError/TypeError/false"
```

Removing the result context and writing `read("v")` gives a statically known ambiguity. Deferring selection for `read(k)` preserves the distinction between a tie and no match. It cannot make duplicate declarations legal.

## Which contributions survive?

A repeated fixed name keeps the last supplied occurrence. A named rest collects every occurrence. An object spread contributes each of its enumerable own String keys once, even if the object literal contains multiple definitions of that key.

```js
function collect(...k: [].<string>): string { return k.join(""); }
function collect(k: boolean): string { return "b"; }
const k: any = "v";
let log = "";
const answer = collect(...{ k: (log += "a", 1), k: (log += "b", "x") }, k: k);
answer + "/" + log; // "xv/ab"
```

Both initializers execute. The object has one `k` whose value is `"x"`. The separately written `k: k` supplies a second occurrence to the rest. Splitting the same properties across two spreads would supply two separate contributions before `k: k`. The first would fail the String requirement. The fixed Boolean overload sees only the final `k: k`. With the String value above the call fails at dispatch. With `true` it returns `"b"`. Without the final `k: k` both declarations fail statically.

An existing key can compete with a structural receiver. Erasing a key does not give a different argument a target for constructing a fresh key.

```js
function inspect(k: {readonly x: 2}): string { return "struct"; }
function inspect(k: Composite.<{x: number}>): boolean { return false; }
const k: any = Composite({x: 2});
String(inspect(k)); // "false"
```

An independently established result or another argument can still [supply a fresh Composite's destination](contextual-composite-creation.md). Keep a [dependent binding](dependent-overload-inputs.md) only when its evidence is independent of the unknown choice.

## Numbers and references

A fresh numeric expression can use a destination established at that occurrence by every remaining placement. It must be available before rounding. The Boolean arm below is impossible independently of `k`.

```js
function exact(x: uint64, k: string): string { return String(x); }
function exact(x: boolean, k: boolean): string { return "b"; }
const k: any = "v";
exact(9007199254740993, ...{k}) + "/" +
  exact(...{x: 9007199254740993, k}); // "9007199254740993/9007199254740993"
```

A stored Number retains its domain even when a broad fallback wins. Preserve the occurrence through name pinning, overwrites, omitted positions, [spread routing](argument-spread-routing.md) and forwarding through a declared callable view. A fixed tuple Composite can establish positions. Replaceable array iterators can yield different values or no values. Neither indexed storage nor an erased initializer provides the original digits to dispatch.

```js
function pick(x: uint8, k: string): string { return "byte"; }
function pick(x: any, k: any): boolean { return false; }
const read = pick;
const k: any = "v";
let n: number = 2;
let other: any = 2;
String(read(...{k}, x: n)) + "/" + String(read(other, k)); // "false/byte"
```

A value never supplies a missing `ref`. An established location contract remains invariant. For example, a `uint8 | uint16` location holding a `uint8` cannot be borrowed as a `uint8` location. An erased contract can need a runtime check. Moving a location through a named call does not extend its lifetime. A later argument can invalidate the location before dispatch.

```js
let hits = 0;
function touch(ref x: uint8, k: string): string { ++hits; return "byte"; }
function touch(ref x: uint16, k: string): string { ++hits; return "wide"; }
let a: [].<uint8> = [2];
const k: any = "v";
let result = "";
try { result = touch(ref a[0], (a.reserve(64), k)); }
catch (error) { result = error.name; }
result + "/" + hits; // "TypeError/0"
```

## Design choices

[Rust `Any`](https://doc.rust-lang.org/std/any/index.html) allows a concrete type test and a checked downcast. [Rust trait objects](https://doc.rust-lang.org/reference/types/trait-object.html) dispatch through a method table for a known trait. Neither provides this proposal's argument-based overload selection. [C# `dynamic`](https://learn.microsoft.com/en-us/dotnet/csharp/advanced-topics/interop/using-type-dynamic) is closer on the timing of overload resolution. Its usual dynamic result offers fewer static guarantees than a stable group with closed results here.

### When should selection happen?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Reject an apparent tie or pick the best apparent rank | Requires casts for valid calls or suggests a result the value can defeat. | Rust checks ambiguity statically in a different dispatch model. | Cheap static comparison. A guessed winner needs a runtime guard anyway. | Treats assignability of `any` as proof of a match. | Reject. A unique provisional rank can be wrong too. |
| Recover the initializer or specialize on the first observed shape | Often precise once. Later calls can invalidate the suggestion. | Rust downcasting requires actual evidence at the use. | Extra alias tracking and shape invalidation. A polymorphic inline cache still needs a fallback. | Cannot recover an erased contract or renew a borrow. | Reject as a language rule. Guarded specialization remains possible. |
| Defer all checks | Wrong counts, names and reference modes surprise users at runtime. | C# dynamic calls illustrate this tradeoff. Rust retains independent obligations. | Fewer static facts for the call site. More failing dispatches. | Loses known contradictions and can delay a required diagnostic. | Reject. Known declarations remain useful. |
| **Check independent obligations and defer the surviving choice** | Completion shows viable signatures. A wrong runtime value fails at the call. | Combines Rust's requirement for evidence with runtime selection as in C#. | Reuse dispatch guards, cached placements and the existing shape checks. | Maintains invariant location requirements and ordinary liveness checks. | **Recommend.** Declaration order and argument spelling do not choose the winner. |

### What can the caller use?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Always yield `any` | Misses common operations and lets a wrong use travel farther. | Similar to a C# dynamic result. Rust trait objects retain a known interface. | Cheap checking, fewer downstream facts. | Discards established returns even when all agree. | Reject as the default. Keep it for genuinely unavailable results. |
| Publish one plausible declaration or use inferred returns to select it | Rich completion can suggest a member or narrowing that fails. | Rust method signatures are fixed before trait-object dispatch. | Needs guards on later uses or repeated body analysis. | A rival can return a different type. Its predicate may differ too. | Reject. Inference must not affect dispatch. |
| **Combine established successful results before ranking** | Exposes common operations. A guard unlocks arm-specific members. | Rust requires handling alternatives explicitly. This union has no enum wrapper. | Check compatible positions per declaration without a product of input shapes. No runtime union allocation. | Keeps unknown results unknown and gives no permission to borrow or narrow. | **Recommend.** Conservative extra alternatives are preferable to a false guarantee. |

### What should a numeric argument carry?

| Direction | Completion and cost of a wrong guess | Prior art and limits | Production engine | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Round everything to Number before dispatch | A wide destination looks valid while losing digits silently. | Rust can infer a literal's type before representing it. | Simple common path but precision cannot be recovered. | Violates a proven literal destination. | Reject. |
| Adapt every fitting runtime Number, or remember the original index | A stored Number can select an unexpected overload after a reorder. | Rust distinguishes a typed value from a literal. It has no named spread. | Cheap index lookup with invalid assumptions about iterators. | Can change the selected result and apply evidence to a different source. | Reject. |
| **Preserve established destinations and domains by occurrence** | Reordering keeps the same suggestion. Explicit conversion expresses a different width. | Rust's fixed numeric types are a useful analogy up to the dynamic boundary. | A static mask suffices for fixed lists. Map surviving occurrences during spread or name binding. No user object shape changes. | No conversion of borrowed storage, repeated getter, second iteration or extra lifetime. | **Recommend.** Keep unproved yields dynamic. |
