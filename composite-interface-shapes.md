# Interface shapes and frozen values

An interface used in `Composite.<I>` supplies a construction shape. An ordinary `I` used as a parameter or variable type describes the operations the recipient may perform. The same distinction applies to a structural object type.

```js
interface Input<T: type> { id: T; page?: uint8 = 0; }
interface View { readonly id: uint64; readonly page?: uint8; }
type Key = Input.<uint64>;
const makeKey = Composite.<Key>;

const a = makeKey({ id: 9007199254740993 });
const b = Composite.<Key>({ id: 9007199254740993, page: 0 });
const view: View = a;
a === b;                         // true
a === view;                      // true
String(view.id);                 // "9007199254740993"
view.page;                       // uint8(0)
// const mutable: Key = a;       // would allow mutable.id = 1
```

The constructor accepts a writable declaration as a description of input data. Completion on `a` offers the declared fields as readonly. Completion on `view` offers the permissions in `View`. Testing a frozen record in a predicate follows the same rule. Write `this is { readonly email: string }` when testing a read.

## What must agree

- An annotation, a direct call, a stored Type Object, a generic substitution and a typed parse use the same applied shape. A source literal gets its contextual type before rounding. Defaults belong to the applied declaration.
- Each structural object, tuple and array position is frozen recursively, including a position supplied by an index signature. A rest contributes positions. It does not place its operand into a single array slot. Explicit `Composite.<Inner>` requests projection of another interface. A nominal member retains its own contract.
- Only String keys and data positions are available. Reject a method signature, a call or construct requirement, or a Symbol key, including in a nested structural shape. An ordinary function can still be stored as an identity-bearing value. Its presence does not prove an implementation of a method contract.
- The runtime type describes the stored contents. All present properties are required in that type. No original interface, absent property or default expression belongs to the value. Reflection on `a` above records a required `page`, while the constructor accepts its omission.
- An existing composite crosses a compatible boundary unchanged. Admission performs no member conversion, default fill, rebranding, storage installation or second read of a source getter. Additional fields survive. A wrong width fails even at an explicit constructor call. An ordinary source with undeclared fields still fails construction.
- A successful check cannot grant a new writable location or extend the life of a reference. A field holding an ordinary object records `any`. Reaching that object through a frozen field supplies no stability proof for the object's own properties.
- Keep the [overlap judgment](composite-overlap.md) separate. A missing subtype proof does not establish that two types are disjoint.

## Where should an interface become a shape?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Reject interfaces or return top `Composite` | Rejects useful calls or loses field completion immediately. | Rust generally requires a declared trait implementation. This family already accepts descriptions of data. | Cheap top check, little information for loads. | Safe but discards otherwise valid closed shapes. | Reject. Breaks the typed cache-key example. |
| Unwrap only at construction or only when checking membership | Immediate reads can work while a binding, parse or stored call fails. | An explicit Rust conversion can have a separate output type. This proposal gives the call its written result type. | Repeated interface expansion at boundary sites and extra cache keys. | Different paths disagree about defaults, nested permissions and identity. | Reject. This produced the original defect. |
| Include the declaration in the registry key or stamp its brand on a hit | The last caller can change a prior result, or equal keys miss. | A Rust newtype deliberately creates a distinct type. A composite is interned by contents. | Splits registry hits and shapes or invalidates cached facts about shared values. | Order-dependent brands cannot prove permissions or liveness. | Reject. Changes observable equality and Map lookup. |
| Recursively erase every nominal member | Unexpectedly turns referenced objects into copies with similar fields. Completion can advertise lost methods. | Rust preserves the types of fields inside a struct. JavaScript freezing is shallow. | Traverses identity graphs, potentially with cycles and observable reads. | Loses class identity and invalidates existing alias assumptions. | Reject. Keep the nested application explicit. |
| **Project the applied outer interface at type formation** | Required fields, optionality and exact types are available at every use. | Similar to a Rust alias naming a type, limited here to the family argument. Ordinary declarations retain their identities. | Cache by declaration, captures and arguments. Share the resulting shape, loads and inline caches. | Preserve recursion, declaration-owned defaults and nominal leaves. No value acquires a brand or reference. | **Choose.** Makes equivalent frozen types interchangeable without merging the source declarations. |

## What ordinary view can a frozen record provide?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Accept matching fields even for writable targets | Completion offers stores that can only fail later. An absent optional field looks insertable. | TypeScript often ignores `readonly` in structural compatibility. Its checks are erased. | Requires store guards on a claimed writable path and mixes frozen and mutable receiver shapes. | Contradicts writable storage invariance and risks exposing a reference that cannot serve its contract. | Reject. Correct the older writable `IPoint` example. |
| Silently copy or wrap | A write may succeed but a cache keyed by the original value misses. | Rust cloning is explicit. JavaScript wrappers have their own identity. | Allocation, another shape, forwarding or copying per boundary. | Breaks identity or changes which location a reference denotes. | Reject. An explicit new ordinary object remains available. |
| Refuse every ordinary view | Forces duplicate overloads for readers and prevents useful field tests. | Rust allows a shared view for read access, subject to its separate borrowing rules. | Cheap to refuse, more specialized APIs. | Safe but excludes valid readonly structural subtyping. | Reject. Unnecessary loss of interoperability. |
| **Require a compatible read-only contract** | Reads, membership, narrowing and reflection agree. An invalid write is caught at the first known boundary. | Rust shared access is a useful permissions analogy. JavaScript can still hold a mutable identity inside a frozen value. | Compare closed type pairs and reuse the result. A first comparison may walk fields. Preserve the existing object and its layout. | No writable properties, including optional ones, and no insertions through index signatures. Check nested read types recursively. Grant no borrow. | **Choose.** Existing ordinary object admission remains unchanged. |

## Which operations belong to a shape?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Ignore methods or hide unsupported keys | Two uses of the same declaration offer different members without an error. | Rust trait methods remain part of the contract. | Cheap shape projection, misleading cached type information. | Silently drops obligations and can admit the wrong recipient. | Reject. Fails even for inherited requirements. |
| Bind methods or install a prototype | Completion suggests callable behavior, but extracts and receivers become surprising. | Rust trait dispatch needs implementation evidence. JavaScript function values can be data. | Per-receiver wrappers or changes to the null-prototype layout, extra call targets. | Synthesizes behavior, captures receivers and can change lifetime or identity. | Reject. Conflicts with data-only interning. |
| **Reject unsupported requirements during formation** | Errors identify the shape before use. Explicit data values remain possible. | Like checking that a Rust type meets a bound before use. There is no implicit trait implementation here. | Check each closed shape once. No new receiver shape or lookup path. | A data value never stands in for a declared operation. Recheck a delayed argument on substitution. | **Choose.** Keep untyped function fields available by identity. |

## Which ordinary object fields can support a typed result?

A frozen field keeps a stable reference to an ordinary object. The object may change through another alias, so the recorded type of the field is `any`. A constructor promising `Composite.<{ p: I }>` must decide whether the stored type proves that promise before returning. The same issue arises with a function-valued data field. A source getter runs only during construction.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Automatically freeze nested interfaces or copy their values | Convenient field completion but silently changes object identity and sharing. | Rust requires an explicit clone for many owned copies. JavaScript freezing is shallow. | Additional allocations, registry traffic and a different receiver layout. | Cannot preserve the nominal contract or promise the source remains live. | Reject. Use an explicit nested composite for that request. |
| Remember the last successful typed construction or inspect the object on every check | Precise completion can outlive the proof or checks can trigger getters. | Rust shared references rely on borrow rules unavailable to a JavaScript alias. | Extra per-value state or repeated dynamic lookups and invalidation of cached assumptions. | Order-dependent evidence or stale mutable facts. Extra observations are visible. | Reject. An interned key is shared by all creators. |
| Erase typed requirements to `any` for both caller and result | Misspellings escape checking and completion loses the promised member type. | TypeScript `any` permits unchecked operations. Rust type erasure typically keeps an explicit trait contract. | Uniform representation with less useful information at loads. | Broadens the requested result type without approval. | Reject. `any` is already an explicit option. |
| **Require a stable membership proof, rejecting an unsupported present leaf at construction** | A wrong guess fails at the call. Offer `any` for opaque identity or an explicit nested shape for data. Preserve the type of supported fields. | Rust checks bounds before exposing a typed result. Only the timing is analogous. | Cache the comparison by shape pair. Test any required scalar payloads per key. | No member reread, extra reference or mutable proof. Missing optional fields stay admissible. | **Choose.** Apply the same check to fresh values, registry hits and typed parse results. Explicitly typed nested composites retain their own proof. |

## Construction and sequence checks

Typed creation is already idempotent on a compatible composite. Rebuilding would overwrite absence with a default or reject extra fields. Passing every value through unchecked would make `uint8` and `number` interchangeable. Check the stored type and any [required singleton payloads](composite-singletons.md#checking-a-value), then return the original on success. Supply ordinary input to request conversion.

For a tuple, spread operands retain their sequence grammar. Fixed extents constrain length. A finite tuple of stored types can be matched to an ordered scalar pattern without deciding general language inclusion.

| Direction | Ergonomics and wrong guesses | Prior art and limits | Real engine cost | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Require identical rest syntax even for a finite stored tuple | A successful multi-rest conversion can fail at the next binding. | Rust fixed tuples compare fixed positions, with no equivalent multi-rest grammar. | Cheap comparison by element count. | Refuses an already proven finite partition. | Reject for concrete frozen inputs. |
| Re-run conversions or use a permanent partition on the value | A membership test could run user code or depend on the constructor chosen. | JavaScript iteration can be observable. Rust slice patterns inspect an existing sequence. | Per-check reads or extra per-value state and cache variation. | Re-observes inputs or attaches one declared interpretation to shared data. | Reject. Leaves observable construction order. |
| **Match the finite list of stored fields against the ordered scalar runs** | Completion keeps the declared element types. A bad order fails without coercion. | Like destructuring an existing Rust slice, with additional variable-length runs. | Cache the comparison plan by shape pair. Only ambiguous runs require partitioning. | Use element subtyping and any required frozen scalar checks. No mutable array view, new storage or lifetime evidence. | **Choose.** Keep the conservative comparison between two variable-length descriptions. |

## Implementation checks

An engine can intern by hashing the kind, ordered keys, stored types and canonical values. The hash must respect field boundaries. For example, `{ x: "a\u0001y=s:b" }`, `{ "x=s:a\u0001y": "b" }` and `{ x: "a", y: "b" }` describe three records. An unescaped separator can produce one key for all three. A hash table with a final content comparison or an unambiguous encoding can implement the same rule. Numeric values represented internally by objects still use their language-level types and equality. Ordinary object leaves use identity.

## Prior art

- The Rust Reference covers [aliases](https://doc.rust-lang.org/reference/items/type-aliases.html), [trait implementations](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementations) and [shared references](https://doc.rust-lang.org/reference/types/pointer.html#shared-references-). These analogies concern naming, implementation evidence and permissions. The proposal checks reference liveness separately.
- The [TypeScript handbook on readonly properties](https://www.typescriptlang.org/docs/handbook/2/objects.html#readonly-properties) illustrates how structural compatibility can allow mutation through another alias.
- ECMAScript [Object.freeze](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.freeze) protects the properties of its argument. A composite additionally uses content interning and typed structural positions.
