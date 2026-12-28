# Runtime identity of inferred Symbol keys

A fresh Symbol's checking identity describes its source declaration; it is not the Symbol created when that declaration executes. In `const k = Symbol("p"); const h = { [k]: uint8(1) };`, the inferred object boundary must check the actual property keyed by `k`. The same declaration can execute again, creating a different Symbol, and two Symbols with the same description remain distinct.

This extends [named-object result dependencies](composite-result-dependencies.md). The key and its member's value type are separate dependencies. Selecting the correct key does not select a nominal constructor from the stored value, waive member admission, or make an ordinary object invariant typed storage.

## Inferring an interface from a property

```js
function make(s: string) {
  const k = Symbol("read");
  interface Entry { [k]: string; next?: Entry; }
  const box: { child: Entry } = { child: { [k]: s } };
  return () => {
    const entry = box.child;
    return entry[k];
  };
}
const a = make("a");
const b = make("b");
a() + b() + a();  // "aba"
```

Inferring `entry` must preserve the same computed key as writing `const entry: Entry = box.child`. Each call of `make` owns a separate `k`. When completing an inferred interface, resolve pending member keys in the interface's captured environment, including keys inside nested member contracts. Preserve the use site's type arguments and the checked recursive structure. Completion adds no read of `entry` or its properties. The ordinary membership check still applies.

## Requirements and decision

A valid solution must preserve source declaration identity, distinct activations and property paths, completed keys and written contracts, ordinary evaluation order and failed state. It must not replay Symbol creation or key conversion, enumerate a candidate object to choose its target, or read a reference to discover an identity. Autocomplete can describe the member under the stable key binding; equal descriptions never create interchangeable members.

| Direction | Ergonomics | Prior art, including Rust | Production performance | Correctness and liveness | Other / decision |
|---|---|---|---|---|---|
| Erase computed Symbol members | A simple aggregate loses its checked member; wrong keys fail late or go unnoticed | TypeScript unique-symbol properties retain key identity. Rust fixed fields do not imply erasure of dynamic JavaScript keys | Cheap, but forfeits established shape information | Drops an inferred obligation | Rejected |
| Match descriptions or cache the last Symbol for a source declaration | Equal-looking keys or repeated factory calls unexpectedly alias | ECMAScript Symbols are distinct identities. Rust field names are fixed structural positions, not generative runtime keys | Small cache, but invalid across activations, recursion and realms | Merges unequal keys or picks a caller's activation | Rejected |
| Replay the initializer/key, or inspect current own keys to choose the target | Extra calls and errors appear; a decorator can make its wrong replacement validate itself | JavaScript evaluation order forbids replay. Rust type checking does not discover field targets from stored values | Calls, enumeration and coercion interfere with IC assumptions and add observable work | Circular admission, moved effects and possible extra reference reads | Rejected |
| Resolve every key only from the current lexical environment | Straight-line code works; recursive or escaped results can pick the wrong activation | Rust's static field model has no matching generative-key case | Environment lookup can be optimized, but lacks contributing-path identity | A selected recursive result can refer to another activation of the same declaration | Rejected as the complete rule |
| Resolve only from contributing result metadata | Returned objects work, but an independently established parameter or replacement-call result can lack that metadata | Neither Rust nor erased TypeScript requires this interpreter's completion representation | Cheap transport on established paths | Discards a valid initialized lexical dependency when no contribution supplies it | Rejected as the complete rule |
| Complete a private target using a matching per-path contribution, then an initialized lexical binding if needed | Refactors preserve member access; a wrong key/value still fails at the existing boundary | TypeScript's unique-symbol model supports declaration identity; Rust supports retaining field contracts. Neither specifies this runtime activation mechanism | Retain internal declaration/environment/path evidence, with shared symbolic records and guarded concrete paths. No added user-visible fields, shape transitions or global invalidation | Preserves selected activations, ordinary checks, TDZ and liveness; completed targets remain fixed | Recommended independently of implementation effort |

Primary references: Rust [structure types](https://doc.rust-lang.org/reference/types/struct.html), TypeScript [symbols and unique symbols](https://www.typescriptlang.org/docs/handbook/symbols.html), and ECMAScript [Symbol creation](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-symbol-description). Rust's declared field names are not runtime Symbol keys; its analogy is preservation of field contracts, not generative key identity. TypeScript erases its types and does not perform this proposal's runtime admission.

## Instantiation and contribution order

Checking retains the immutable source binding that establishes a fresh key. Aliases retain that declaration relationship. It does not initialize the binding or create the program's Symbol. Ordinary successful immutable initialization can retain its actual Symbol under the declaration and lexical environment. A failed initializer retains no initialized key; imported initialized keys retain the exporting binding's identity under the existing module rules.

At an inferred named-object boundary, complete a still-symbolic key independently at each property path. Prefer a matching selected contribution's actual key. This matters for recursion: the caller may have created its own Symbol from the same source declaration before forwarding a callee's differently keyed object. If no contribution supplies the dependency, an already initialized ordinary immutable binding in the applicable lexical environment can supply it. A same-spelled caller binding cannot. An actual key in a completed or written target is authoritative and is never retargeted from backing data.

Literal properties and methods retain keys already obtained by ordinary evaluation. Copies carry the corresponding source key dependency after their ordinary reads. Later literal definitions replace preceding contributions for the same key. A decorator mutation does not rewrite that source obligation: deleting the intended key and installing a different Symbol with the same description still fails admission. No new key evaluation, getter read or enumeration is performed to complete a target.

Key-only evidence supplies no value contract. In particular, an accessor's key must not erase the checked result of its later getter call by masquerading as a member typed `any`. Conversely, an actually checked member whose target is `any` remains authoritative. For fresh object inference, accessor exclusions use established computed keys as well as literal names, and a later data property or method replaces an earlier accessor exclusion. The declaration on a fresh accessor checks its result when called; inferring the fresh object must not call it. Ordinary admission of an existing object retains its existing member-read rules.

If admission fails, the destination remains uninitialized. Prior Symbol initialization, earlier object bindings and prior effects remain. The key does not confer reference liveness or change property mutability. A conforming plain object remains extensible and can be mutated through ordinary aliases; its established checked view still governs any subsequent receiving boundary.

## Bounded implementation

The interpreter retains declaration identities and checked key descriptions privately, records successful immutable Symbol initialization by environment, and carries key origins through the existing object contribution/completion machinery. Completion pairs the target and contributing view, preserving different keys and nominal identities at different nested paths. It does not rewrite shared symbolic publications or key caches globally by activation.

The focused cases cover fresh scalar and nominal members, aliases, same-description keys, nested paths, repeated and recursive activations, lexical shadows, method/accessor keys, copy/rest, decorators, failed state, direct eval and module imports/re-exports. Controls retain well-known and registry Symbols, ordinary annotations and ordinary mutable backing. Cases where the existing static rules establish no aggregate target test transport only; they do not prove additional static participation.

This resolves the fresh-Symbol admission issue recorded in the previous increment. Generic nominal leaves, unions and other composite kinds, index signatures, general mutable bindings and wrapper/resumable paths remain broader coverage tasks. The identity, convergence, checking-phase, budget/cache, specification-only and full-regression gates are not closed by this bounded repair.

## Next identity audit: generic local-class results

The paired next probes retain a generic local class `P<T: type>` inside `make`, return a `P.<uint8>` from the resulting closure, then forward the selected closure result directly or through a named object property. Both currently fail with `ReferenceError: "P" is not defined`, including on the pulled base. They are desired-outcome probes, not passing conformance claims. The expected selected tag is `b:b`. The next task is to isolate where the captured family and specialization dependency is lost; these two observations need not be two separate bugs.

| Direction | Ergonomics | Prior art, including Rust | Production performance | Correctness and liveness | Other / decision |
|---|---|---|---|---|---|
| Erase generic nominal results to `any` | Generic refactoring loses autocomplete and boundary checks | Rust preserves generic field/result types; TypeScript's erasure does not justify dropping this proposal's contract | Less checking but lost specialization facts | Discards published obligations | Rejected |
| Reuse one constructor per declaration or parameter spelling | Separate factories unexpectedly share identity | Rust type parameters are binder-specific; JavaScript class activations add another distinction | Compact but unsound cache | Merges distinct class families or substitutions | Rejected |
| Read the returned instance's constructor/prototype to choose a target | A wrong replacement can select its own admissible type | Rust generic types are not inferred from a stored runtime instance | Extra reads and unstable property guards | Circular admission and possible effects | Rejected |
| Preserve declaration, captured family activation and completed generic arguments through the existing contribution boundary | Generic and nongeneric refactors retain expected members and failures | Rust supports binder-specific substitution and nominal identity, but not JavaScript's per-evaluation class identity; the latter must be retained separately | Internal captured context and specialization keys can feed ordinary guards without changing user-object shapes | Retains the independently established obligation, distinct activations and existing liveness checks | Recommended investigation; implementation and counterexample verification remain open |

The follow-up [generic local-class result decision](generic-result-dependencies.md) implements the bounded generic result and callable-context repair. Its validation report records the remaining counterexamples; the two probes above describe the earlier baseline.
