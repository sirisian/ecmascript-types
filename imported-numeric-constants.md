# Numeric constants across modules

Moving a constant into a module should leave the last digit alone. The two integers below have the same representation as JavaScript Numbers. Only one of them was written in the producer.

```js
// producer
export const id = 9007199254740993;
export const ratio = 7 / 2;
```

```js
// main
import { id } from "producer";
import * as data from "producer";

function read(q: uint64): string { return String(q); }
function read(q: boolean): string { return "bool"; }

const copy = data.id;
const wide: uint64 = copy;
const integer: uint64 = data.ratio;
const fraction: rational64 = data.ratio;

read(id);          // "9007199254740993"
String(wide);      // "9007199254740993"
String(id);        // "9007199254740992"
String(integer);   // "3"
String(fraction);  // "7/2"
String(data.ratio); // "3.5"
```

A use can have a numeric destination even when the declaration has no storage annotation. Try the expression in each candidate's parameter context, then construct the value for the selected overload. The destination can determine the meaning of an operator as well as the representation of a literal. A single precomputed Number for `ratio` could not express all three uses. A decimal destination can also observe the scale of `1.50`.

Completion can show the ordinary Number value and offer the compatible signatures of `read`. It should never advertise `uint64` members on an ordinary read of `id`. A bad argument count such as `read(id, 1)` fails during checking, before any module body runs. A destination too narrow for the digits fails at the use.

## Which accesses qualify?

Use the same test as for a local numeric constant. Follow the resolved module and binding through a rename, a re-export or a namespace with a statically known export key. Apply the test again at each ordinary immutable copy. Resolve dependencies in the scope of the declaration, including the key of a namespace alias. An unrelated name in the consumer cannot change what the producer wrote.

| Change to the example | Consequence |
| --- | --- |
| Re-export `id` as `wideId`, including through a nested namespace | The new name still selects the same binding. |
| Use `const k = id`, then `const m = k` | Both copies keep the source for a later numeric use. |
| Write `const k: any = id` or pass `id` through an erased callee | A later conversion sees the ordinary rounded value. Give the argument a destination before erasure if the digits matter. |
| Declare `id: number` | The producer committed to Number. A `uint64` parameter cannot accept it implicitly. |
| Declare `id: uint64` | The producer supplies an actual `uint64` even to an untyped reader. |
| Read a mutable export, a reference, a getter or a call result | Use the ordinary value and any established contract. No source digits pass through that read. |
| Export `const tau = 2 * Math.PI` | The existing binary floating-point rule applies. A decimal destination gets no exact expansion of `Math.PI`. |

A known property name on an ordinary object cannot establish a link to the declaration of its value. A known Number payload alone cannot tell which integer produced it. See [integer literal contexts](contextual-integer-literals.md) and [overloads after erasure](gradual-overload-inputs.md).

## What still runs?

Keep the producer above and replace the consumer with this module.

```js
import * as data from "producer";
let log = "";
function key(): "id" { log += "b"; return "id"; }
const total: uint64 = data[(log += "a", "id")] + data[key()];
const copy = data[(log += "c", "id")];
const wide: uint64 = copy;
if (log !== "abc" || String(total) !== "18014398509481986" ||
    String(wide) !== "9007199254740993") throw Error(log);
```

Arithmetic can fold. Each written access still evaluates its base and key and reads the binding once, in order. Reading `copy` does not replay the third key. If the first read throws, the second key never runs. This also holds for an earlier named argument whose value a later argument replaces.

A cycle can expose a declaration before its initializer runs. Reading it then throws a `ReferenceError`, even if its digits are known. A cycle of copies with no independent numeric initializer supplies no digits. An array extent that needs an imported binding during type evaluation still has to satisfy the availability rules for that phase. A reference still has to be live when read.

## Design choices

[Go's untyped constants](https://go.dev/ref/spec#Constants) are a close analogy for carrying precision through a name. Here an ordinary read remains observable as a JavaScript value. Rust [infers literal types from context](https://doc.rust-lang.org/reference/expressions/literal-expr.html) and [requires a type on a constant item](https://doc.rust-lang.org/reference/items/constant-items.html). A Rust constant item has no JavaScript module initialization order.

| Source rule | Completion and cost of a wrong guess | Prior art and limits | Production implementation | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Always use the stored Number at imports | Moving a declaration can silently change a suggested call's result. | Ordinary JavaScript reads work this way. Rust fixes the type of an item explicitly. | Cheap ordinary loads. | Preserves live reads but breaks contextual precision across a module boundary. | Reject. Even a lossless destination loses a digit. |
| Recover digits from a value or follow every initializer | The same displayed value would promise incompatible conversions. | Neither Rust conversions nor Go typed values restore discarded digits. | Value guards or source rescans complicate specialization and invalidation. | Leaks through annotations and references. Inspecting storage at link time can read an uninitialized cell. | Reject. Rounding is many-to-one. |
| Require every export to declare a width | Completion is precise. Extracting a module forces one choice on every caller. | Close to a Rust constant item. JavaScript already allows ordinary unannotated exports. | One fixed representation and ordinary loads. | Safe for typed storage and live reads. Removes valid independent destinations. | Reject as a requirement. A width remains useful for a fixed public contract. |
| **Follow eligible declarations** | Local and imported calls agree. A diagnostic can point to a width or erasure boundary. | Go carries untyped constants through names. Rust's contextual inference applies to literals. | Share immutable source information by resolved binding. Specialize at the use without changing shapes or inline-cache keys. | Keeps independent destinations and all ordinary read checks. | **Choose this.** Refactoring preserves the observable results. |

| Evaluation rule | Completion and cost of a wrong guess | Prior art and limits | Production implementation | Types and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Substitute unconditionally | A valid-looking call silently drops a key effect or a temporal dead zone error. | Rust can inline a constant item. Its reads have no module initialization check. | Cheapest fold. | Bypasses observable reads. | Reject. It can turn an error into success. |
| Exclude cycles and computed keys | A new import edge or `data[key()]` can silently change a value. | Rust items have no equivalent live namespace. JavaScript permits cycles. | Graph-wide restrictions invalidate otherwise independent uses. | Keeps ordinary checks, loses precision even after initialization. | Reject. Membership in a cycle does not determine read order. |
| Read dependencies eagerly or replay the initializer | Completion is unchanged but effects can move, recur or throw twice. | Rust constant evaluation does not model JavaScript's effectful keys. | Additional loads and call sites can defeat inline caches. | Reads the wrong binding after a copy or before its turn. | Reject. Error order and effect counts are observable. |
| **Keep each written read at its original point** | The visible expression predicts which key runs and where it can fail. | [ECMAScript module reads](https://tc39.es/ecma262/#sec-module-environment-records-getbindingvalue-n-s) supply the checks absent from Rust constants. | Keep the existing load or guard. Elide it only with proof that no effect or failure can be observed. | Preserves abrupt completion, initialization and reference checks. | **Choose this.** Only the numeric work can disappear without further proof. |
