# Checking members of a fresh object literal

A computed method has the same obligations as a method named by an identifier once its key is known.

```js
const read = Symbol("read");
interface Source { [read](): string; }

function unused() {
  const x: Source = { [read](): number { return 2; } };
}
```

The error belongs to the definition of `[read]`. An editor can offer `[read](): string`, link the key to its declaration and underline the incompatible result before anyone calls `unused`. A different `Symbol("read")` would be an excess key. Neither its description nor the source spelling substitutes for identity.

## Determine what the literal supplies

Process definitions in order, retaining the last descriptor for each established String or Symbol. Keep the effects of evaluating keys, initializers, annotations and spreads in that order. The checker can use evidence of these effects without executing user code.

- A named initializer, shorthand or individual key copied by spread creates data. A callable copied as data cannot add an arm to a subsequent method group.
- A method starts a group. Another method at the same key joins it when either the group or the new declaration participates through a parameter or result annotation, a reference parameter, type parameters or a `where` clause. Otherwise ordinary JavaScript replacement applies. A different key between definitions leaves the group intact. Replacing its descriptor ends the group.
- Accessor definitions retain the opposite half of an existing accessor and replace their own half. A setter following data or a method starts with no getter and reads as `undefined`.
- A noncomputed `__proto__: value` sets the prototype. `["__proto__"]: value` supplies an own property. A prototype can supply a missing member. It cannot rescue an incompatible own definition that shadows it.
- An immediately spread literal with a complete enumerable shape establishes the keys it can replace. An empty literal preserves every prior descriptor. A variable seen through an open structural type can carry additional keys, so absence from its declared type alone cannot preserve a prior member.
- A possible replacement withdraws certainty for the affected keys. A spread can retain a preceding getter or replace it with data. If a setter follows, check its input and leave the uncertain read to admission. A known method following an opaque spread can still establish a result mismatch. One established key does not close the shape of the whole object.

```js
const x: Source = {
  [read](): number { return 2; },
  [read]: () => "ok"
};
x[read]();  // "ok"

const y: Source = {
  [read]: () => "ok",
  [read](): number { return 2; }  // incompatible result
};
```

Check an overwritten initializer or body against its own declarations even if it contributes nothing to the destination. Changing `number` to `string` on the first method of `x` above would make its `return 2` an error. The [provenance of returned objects](object-contribution-provenance.md) follows the same descriptor order.

## Apply the receiving contract

Look up the established key in the substituted target, including interface bases and applicable partial declarations. An optional member still constrains a supplied value. A named property takes precedence over every index signature. Otherwise apply all signatures whose domains admit the key. Check excess keys separately from deciding which [complete union alternative](contextual-union-selection.md) supplies a context. Keep missing-member proofs separate from checking a definition known to exist.

At a fresh position, check a callable as a value being installed. A method signature in an object type or interface describes a readonly view of the callable through its receiver. This leaves the ordinary descriptor of the literal alone. A function that needs no receiver can serve a self-receiver method. A method that requires its receiver cannot be extracted as an independent function by reversing that assignment. Explicit receiver types retain their own rule. An existing writable property remains invariant.

A getter checks the read. A named writable view also needs a way to write every value it permits. A known getter alone fails that view even when the program only reads. Offer `readonly` as the local fix, or add a compatible setter when callers need to write. An index signature constrains the value of each matching residual property without promising that a particular property exists or has a setter.

```js
interface Transform { [read]<T: type>(v: T): T; }
const transform: Transform = { [read](v: T): T { return v; } };
transform[read].<string>("ok");  // "ok"
```

Use a unique contextual signature for omitted declarations. Carry its binders, constraints, defaults and captures through checking, creation and first specialization. A possible later replacement still leaves a callable to create in that scope. A definite replacement removes that source of scope, even across intervening unknown keys. Its own and enclosing declarations remain available. See [nested examples and alternatives](contextual-union-selection.md#which-initializer-gets-the-binder). The actual property key obtained during evaluation suffices to select the context. Looking up the property again could invoke a getter.

An [imported key](symbol-binding-identity.md) can become available after a dependency runs. Complete the key in the producer's lexical environment before checking closed uses of a contextual binder. Keep the producer's checked generic bounds. Replacing the entire declaration with its evaluated record can break a recursive bound. An initialized immutable export of `Symbol.for("read")` supplies the actual registry identity. A same-source call to `Symbol.for` has no fresh-Symbol proof. Checking must never execute this lookup to discover an identity.

At an existing object, membership tests and conversions consider own enumerable String and Symbol keys outside the named members. Filter by domain before reading descriptors. Read a matching value once for overlapping domains and test it against each constraint. During conversion, use their conjunction to produce one representation. Preserve exceptions, existing write checks and revalidation after effects.

No part of this process acquires a reference or extends its lifetime. Reference parameters still require the same passing mode and invariant storage type. A reference to an array element invalidated by reallocation still fails at use, even if the method comparison succeeded.

## Decisions

The closest analogies are [Rust's trait method signature checks](https://doc.rust-lang.org/error_codes/E0053.html), [Rust closure inference](https://doc.rust-lang.org/reference/expressions/closure-expr.html), [TypeScript contextual typing](https://www.typescriptlang.org/docs/handbook/type-inference.html) and [ECMAScript property definition](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-object-initializer-runtime-semantics-propertydefinitionevaluation). Rust has no equivalent of a mutable JavaScript prototype chain. TypeScript's contextual information is erased. ECMAScript determines evaluation order but supplies no generic binders for this proposal. The performance judgments below concern production engines and are qualitative.

### Which definition should an editor and checker use?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Wait for admission of any computed member | Completion loses the result and unused code misses known mistakes. | ECMAScript permits dynamic names. Rust checks known signatures earlier. | Defers even stable slots to runtime guards. | Preserves runtime checks but leaves provable conflicts unresolved. | Reject for known keys. Keep this fallback for unknown identities. |
| Compare every written definition or combine all same-key callables | Flags valid replacements or offers calls to a function already gone. | Rust rejects duplicate fields. JavaScript supports replacement. | A call cache could retain an obsolete target. | Invents overload arms and can impose the wrong reference mode. | Reject because descriptor history matters. |
| Require a complete own shape before comparing | An unrelated spread hides a wrong method. Requiring ownership rejects valid inherited reads. | Rust struct literals have fixed fields. JavaScript prototypes can supply members. | Simple full-shape guard loses useful per-key facts. | Confuses presence, compatibility and absence. | Reject because independent evidence survives. |
| **Compare effective known descriptors and prove absence separately** | Complete the surviving method and diagnose an error at its declaration. | Combines Rust's signature discipline with ECMAScript ordering. | Record per-key facts while parsing or checking. Guard dynamic replacements, prototype dependencies and call targets in inline caches. | Preserves actual groups, generic identity, receiver and reference checks. | **Choose.** Source order and failure phase stay observable. |

### What can a spread replace?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Clear every fact at every spread | Even `...{}` hides a known mistake or splits a getter and setter. | Rust struct updates have a fixed field list. JavaScript spreads copy actual keys. | Loses opportunities to preserve known descriptor and call sites. | Safe deferral of some conflicts, but can falsely diagnose a missing accessor half. | Reject because an empty literal has an exact effect. |
| Treat a structural type as an exact list | Completion misses extra keys that can override a method. | Rust fields are closed. JavaScript structural views permit width subtyping. | Needs an exact shape guard that the type alone cannot justify. | Can choose an obsolete signature or wrong reference mode. | Reject because a narrower view does not remove properties. |
| **Use exact contributions only when established** | Show a known final signature, otherwise keep the receiving check. | ECMAScript determines the copy. Rust illustrates why closed input evidence matters. | Preserve known slots during creation. Use ordinary enumeration for open inputs. | Keep unknown replacements possible and check later established writes. Copy data without transferring accessor or borrowing privileges. | **Choose.** Explicit keys retain their separate freshness obligations. |

### What capability does a method or accessor supply?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Treat every method as a writable function field | Suggests replacement and rejects useful receiver-independent implementations. | Rust methods and stored callbacks are distinct. JavaScript allows replacement on ordinary objects. | Invariant comparison is cheap but can select the wrong context. | Conflicts with method variance and the self-receiver rule. | Reject. Reflection and contextual selection must agree. |
| Check reads only on fresh objects | A getter looks writable until the first failed store. | Rust separates shared and mutable access. There is no direct trait analogue of a JS setter. | Avoids checking a known descriptor but leaves predictable store failures. | A read cannot justify a write or an invariant reference. | Reject for named writable positions. |
| Require a setter for every index match | Rejects readable properties accepted by structural membership. | A Rust map has uniform storage. JS objects admit heterogeneous descriptors. | Requires extra descriptor constraints on all indexed shapes. | A residual value constraint supplies no particular writable slot. | Reject as a general rule. |
| **Use the written operation and known descriptor capabilities** | Offer calls for methods, reads for getters and writes where justified. | Rust receiver requirements and ECMAScript accessor pairs describe different parts of this rule. | A shape guard can establish a descriptor kind. Dynamic keys and proxies need ordinary checks. | Keep writable named obligations, independently check each known accessor half and preserve reference liveness. | **Choose.** The same callable relation governs reflection and checking. |

### When should key identity and value constraints be resolved?

| Direction | Ergonomics and wrong guesses | Prior art and limits | Production engine | Correctness and liveness | Other considerations and decision |
| --- | --- | --- | --- | --- | --- |
| Compare descriptions or execute keys during checking | Two identical labels can silently select the wrong method. Side effects surprise users. | Rust names resolve lexically. A Symbol description has no such authority. | User calls and premature key coercions invalidate shape assumptions. | Breaks identity, evaluation order and captured scopes. | Reject even when the resulting label appears unique. |
| Check only the syntax, retaining String-only runtime behavior | Completion promises checks that disappear through `any` or on first specialization. | TypeScript erases contexts. Rust retains typed obligations in compiled code. | Cheap admission skips required Symbol guards. | Runtime values and reference arguments can bypass the selected contract. | Reject because the boundary is observable. |
| Check every own key against each signature independently | Hidden bookkeeping can throw and different reads can disagree. | Rust maps have no enumeration attribute. ECMAScript descriptors do. | Repeated reads make getter and Proxy paths more expensive. | Can convert one slot more than once or overwrite a named exception. | Reject because a single value has one representation. |
| **Retain lexical key evidence and use one actual observation per matching residual key** | Works across aliases and modules. Errors occur at the first established boundary. | Rust closure inference motivates retaining the binder. JavaScript supplies the evaluated identity. | Reuse a checked key or guard the evaluated one. Stable shapes can cache enumerable residual slots. No new public object fields. | Preserves substitution, identity, named precedence, single observation and existing lifetime guards. | **Choose.** Keep conflicting and unavailable dependencies distinct. |
