# Contextual selection of complete object alternatives

An object literal at a union must keep the evidence for one alternative together. For example:

```js
const adapter:
  { tag: "text", fn: (value: string) => string }
  | { tag: "generic", fn: <U: type>(value: U) => U }
  = { tag: "generic", fn: (value: U): U => value };
```

The discriminant and callable describe the generic alternative, regardless of arm or property order. Its effective generic declarations govern the written `U` annotations, body, created value, specialization and reflection. Construction alone is insufficient evidence: a function that passes checking but fails its first generic call has not implemented this rule.

## Selection and checking

Determine compatibility with a complete alternative, including the surviving descriptors, required members and callable contracts. A fresh method with a written default may accept more calls than its destination requires; test callable assignability before treating the writable property's declared contract as invariant. Last writers determine the value stored at a key. Earlier initializers still execute normally and their independent checking obligations remain.

An unresolved signature annotation is not affirmative compatibility. Trial contexts, adopted declarations, deferred annotation obligations and source publications must be restored when a trial loses, including after a nested trial succeeds or an abrupt completion occurs. Closed body declarations retain their required failure phase; they do not turn an otherwise known surrounding signature into an unknown signature. The selected body's defaults, returns and local declarations still need ordinary validation.

A selected alternative must reach evaluation as well as checking. Anonymous property functions use NamedEvaluation and receive the same property context as an expression evaluated ordinarily. Keep effective generic declarations and captured arguments with the created callable. Preserve ordinary evaluation order, function identity, reference liveness and the existing boundary rules; selection does not execute a body, getter, initializer or iterator to obtain evidence.

The union-wide freshness rule remains separate: choosing an alternative does not make a key declared by another union arm an excess key. Nested literals retain their own freshness checks.

## Which initializer gets the binder?

`U` belongs to one signature. In this example the first `child` may reach the destination. Its method needs that signature's `U` when the method is created, before the spread is evaluated.

```js
const later: any = {};
const box: {
  child: { fn: (value: string) => string } | { fn: <U: type>(value: U) => U }
} = {
  child: { fn(value: U): U { return value; } },
  ...later
};
const f: any = box.child.fn;
f.<number>(7);     // 7
f.<string>("ok");  // "ok"
```

An editor can offer `U` inside the method in either union order. Carry this scope through expressions that produce the member, including nested literals and established array or tuple positions. Check the actual surviving value at the ordinary boundary. For instance, `{ child: { x: "s" }, ...later }` can satisfy `{ child: { x: number } }` if `later` supplies an enumerable `child` with a numeric `x`. An empty spread leaves the incompatible child in place.

Now append `child: { fn: function<V: type>(value: V): V { return value; } }` after `...later`. That definition certainly replaces the first `child`, even when the spread keys are unknown. The first method loses the destination's `U`. An unbound `U` is an error before execution. Write `fn<U: type>(value: U): U { return value; }` there or use an enclosing type. The first initializer still runs in a valid program, and its own body must check. The last function undergoes ordinary admission, including any specialization, without inheriting the first method's selection.

Use the [literal descriptor rules](literal-member-contracts.md) to decide displacement. A later method may join an overload group and an accessor can keep its opposite half. A [named call or construction spread](named-spread-construction.md) can independently supply parameter context.

| Direction | Editing and error cost | Prior art | Engine cost | Correctness and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| Give every initializer the final context | Completion offers a binder even in dead definitions. Moving one out can break its annotations. | Rust uses explicit generic declarations. Its struct literals have no duplicate-field selection. | Creates unused specializations. | A later slot could capture an earlier annotation. No lifetime benefit. | Reject because displacement must end that source of context. |
| Require proof of survival for any context | Adding an opaque spread breaks a working generic method. | Explicit binders work as in Rust, at the cost of repeating the signature. | Simple checking, no change to shapes. | A possible survivor can lose its creation scope. Liveness stays independent. | Reject because valid creation depends on knowing future keys. |
| Check each possible writer against the full destination | Completion works but a valid replacement still gets a diagnostic. | Rust checks a field against its declared type, without this sequence of overriding writes. | Repeats structural checks and can require extra runtime reads. | Checks a value the destination may never receive. Extra reads can invalidate references. | Reject because it changes admission and observable effects. |
| Keep creation scope until displacement is certain | Completion offers only available binders. A displaced method can declare its own. | Combines contextual typing with Rust's separation of generic scope and lifetime. | Track uncertain keys during checking. No extra property reads, shape transitions or inline cache keys. | Independent bodies still check. Only the survivor reaches the boundary. Existing liveness checks apply. | Choose this rule for both union orders. |

## Directions considered

The earlier [complete-context decision](adopted-generic-annotations.md#complete-union-contexts) remains applicable. This refinement makes the scope and remaining ambiguity explicit.

| Direction | Ergonomics and wrong-guess cost | Prior art | Real-engine performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Keep the first member-local success | Autocomplete can offer a callable inconsistent with the object's tag; changing arm order changes admission. | Neither Rust's explicit variants nor TypeScript contextual typing supports mixing contracts from unrelated alternatives. | Cheap trials save compiler work but can publish unusable contracts. | Missing immediate diagnostics can hide a deferred failure; member correlation is lost. | Reject. |
| Merge the offered callable signatures and binders | Completion invents a contract no arm supplies, and errors move away from the user's guess. | Rust variants retain their own fields. TypeScript supplies context from a destination; it does not establish this proposal's runtime generic declarations. | More union and specialization work; no justified runtime benefit. | Invented declaration correspondences can change capture and admission. | Reject. |
| Require an explicit intermediate annotation for every union literal | Predictable, but repeats information already established by the complete literal. | Explicit variant constructors fit Rust's nominal enums; requiring them here would change structural contextual typing. | Simpler implementation is not a semantic reason to reject a determined literal. | Avoids selection by dropping a contextual obligation. | Reject as the general rule; an explicit annotation remains useful when context is actually ambiguous. |
| Choose a uniquely compatible complete alternative and validate its effective contract | Completion follows the whole object; a wrong body is diagnosed at its normal check. | Rust supports keeping variant-specific contracts coherent; its explicit nominal construction does not specify structural inference. TypeScript supplies contextual callback parameter types, but erases them. | Compiler trials can share immutable records and prune incompatible shapes. Retaining selection as compiler metadata requires no wrapper or extra object properties, so it need not alter shapes or inline caches. | Keeps correlated members and declaration identity; rollback must include obligations and runtime-facing publications. | Recommend. Implementation effort does not change this choice. |

Primary prior art: [Rust enum constructors](https://doc.rust-lang.org/reference/items/enumerations.html), [Rust struct expressions](https://doc.rust-lang.org/reference/expressions/struct-expr.html), and [TypeScript contextual typing](https://www.typescriptlang.org/docs/handbook/type-inference.html#contextual-typing). The conclusions about this proposal are design inferences from those analogies, not claims that either language implements runtime structural generic adoption.

## Numeric preferences between complete alternatives

Existing literal propagation requires `{ x: 1 }` at `{ x: int32 } | { x: uint8 }` to choose `uint8`, including the runtime value reported by reflection. Selecting that type only in the checker leaves an ordinary Number that a later union boundary can convert through the wider alternative first.

| Direction | Ergonomics | Prior art | Real-engine performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Choose the first complete arm | A harmless reorder can change arithmetic and reflection. | Rust's explicit variant and literal context do not justify a source-order guess here. | Cheap, but makes source order observable without a specified reason. | Violates the existing narrower-fitting-member rule. | Reject. |
| Independently choose each member's narrowest type | Simple completion per field can invent an object no arm admits. | Neither explicit Rust variants nor contextual TypeScript destinations justify this combination. | Local work is cheap; later rejection or conversion wastes the result. | Loses correlation across numeric fields. | Reject. |
| Require explicit numeric annotations in all multi-arm cases | Clear but makes an already specified scalar preference disappear one level down. | Rust permits explicit suffixes; that does not require abandoning this proposal's numeric adaptation. | Low implementation cost. | Contradicts the existing single-field rule. | Reject. |
| Prefer a complete candidate when every differing numeric position prefers it and all other positions agree | Preserves the scalar expectation without making source order or property order a tie-breaker. | Rust supplies only the general analogy that numeric literals consume context; the precise ordering is this proposal's own rule. | Pairwise compiler comparisons suffice; ordinary literal creation needs no object-layout change. | Keeps a whole alternative and the existing numeric ordering together. Conflicting preferences do not establish a winner. | Recommend for this determined case. |

## Bounded implementation and follow-up

The implementation trials complete fresh shapes, rolls back candidate contexts and deferred annotations, and publishes a uniquely compatible or uniformly preferred numeric alternative. It then performs the selected member/body checks. Numeric literal creation preserves the selected representation, and NamedEvaluation preserves the selected callable context.

This is not a general solver for all competing contextual bodies. Immediate admission now preserves the selected complete alternative for the covered construction paths, including overlapping callable alternatives without a discriminant. Receiving-position coverage remains an explicit audit. A compatible shape is not a completed body judgment. Cases whose full applicability differs only after checking a body, unresolved alternatives, conflicting numeric preferences, and diagnostic/cache reuse remain part of that follow-up. The checking report records required outcomes and observations rather than relabelling a runtime failure as success.

### Overlapping callable admission

The probes without a tag require a callable usable through its selected generic signature. The initial six function, arrow and method probes now pass in either arm order. Unlike the discriminated case, the created generic function can also satisfy a nongeneric arm, so the ordinary union boundary's first successful admission may specialize it to that arm. This is a boundary-policy question as well as an implementation question; completing source context selection alone does not settle it.

| Direction | Ergonomics | Prior art | Real-engine performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Let the later boundary choose the first admitting arm independently | A generic context accepted for construction can disappear before the first call; completion and runtime capability diverge. | Rust's explicit variant construction retains the chosen variant; structural admission here is a weaker analogy. | Reuses the boundary but can repeat work and specialization. | Closest to the current SelectUnionMember algorithm, but does not preserve the selected construction contract. | Reject as the desired contextual-literal rule; document the existing algorithm's conflict. |
| Prefer every generic arm globally | Makes context-free crossings surprising when a nongeneric destination was intended. | Neither Rust variants nor TypeScript contextual typing establishes this preference. | Adds selection work to unrelated runtime crossings. | Changes general union admission beyond the construction evidence. | Reject. |
| Require explicit intermediate annotations for every overlap | Predictable but discards an already established construction choice; extra syntax can still encounter the same later boundary. | Rust explicitly chooses variants, but this proposal already supplies structural construction context. | Simple checker path; extra boundary operations may remain. | Does not explain how a later crossing should retain or discard that choice. | Reject as a complete solution. |
| Carry the selected complete alternative into the immediate construction admission | The created callable and completion remain consistent; an unrelated later crossing still follows its own target contract. | Rust's retained variant identity supports the principle, while its nominal representation does not dictate the mechanism. | Retain a compiler/admission fact without wrappers or new object fields; avoid repeated observable admission. | Requires an explicit SelectUnionMember refinement and proof that admission, specialization and reference liveness are preserved. | Recommend, independent of the work needed. The implementation now carries this choice through the covered immediate receiving paths. |

## How long the construction choice lasts

The choice belongs to one evaluation of a source literal and its immediate receiving operation. It requests admission against the selected complete member; it is not proof that admission succeeds. Check at the original boundary, after the same earlier evaluation effects. On failure, propagate that selected member's failure rather than trying a different union arm. Keep the ordinary failure effects and reference-liveness checks.

Carry the source result through value-preserving expression/completion operations. A fresh enclosing object or array can carry a child's choice while that child's producing data-property contribution still supplies the slot. Replacement or deletion ends that association, even when a replacement stores the identical value. For deeper nesting, every intervening contribution must still be present when the receiving check uses the choice. A literal's own selected contract still needs checking after decorators have run.

The selected member governs admission and required callable materialization. It does not narrow the declared union contract of the enclosing storage slot. Successful admission retains its ordinary evidence so acquisition and specialization do not reread admitted properties. Failed admission follows the same checking/conversion sequence as an explicit selected destination; this rule does not erase earlier effects or promise one read across separate failed attempts.

An ordinary binding/property read, an unrelated later boundary, and an independent call made by a getter do not inherit a pending construction choice. Read-only membership queries do not consume it or acquire storage. Completion of the immediate boundary ends the pending choice; an admitted contract may survive under the separate result-dependency rules. No public tag, function wrapper, changed identity or extended borrow lifetime is introduced.

### Transport directions considered

| Direction | Ergonomics / autocomplete / wrong-guess cost | Prior art, including Rust | Real-engine performance | Correctness and liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Attach the choice permanently to the value | A later explicit destination unexpectedly inherits old completion assumptions. Escaped values can retain a choice from a failed initializer. | Rust enum identity is part of a nominal value; that is not this structural union's representation. TypeScript supplies no runtime tag. | A public tag can alter shapes/ICs; a hidden table adds lifetime and lookup costs. | Confuses source provenance with value identity and cannot invalidate a replaced contribution. | Reject. |
| Put the choice on a dynamically scoped admission stack | Source completion looks right until a getter enters another boundary. Errors depend on unrelated nesting. | Neither Rust constructors nor TypeScript contextual typing specifies ambient runtime preference. | Cheap push/pop, but reentrant operations need isolation anyway. | A getter can apply the outer choice to the same value at an independent crossing. | Reject. |
| Admit immediately at literal creation | Later arguments/initializers observe earlier getter or failure effects than the ordinary boundary allows. | Rust explicit construction does not justify moving JavaScript accessor effects; erased TypeScript cannot settle this. | May duplicate checks and materialization. | Moves failure precedence and liveness-sensitive effects. | Reject. |
| Retain the selected member as the enclosing slot's declared type | Completion would falsely forbid a later value admitted by another declared union arm. | Rust stores an enum in an enum-typed slot; choosing a variant does not redefine the slot's type. | Narrows storage cheaply but changes legal stores. | Conflates selected admission with the original backing contract. | Reject. |
| Carry an operation-local source result and live aggregate contribution paths to the existing boundary | Completion and first use agree; errors remain at the receiving boundary. Later reads use their own contracts. | Rust supports coherence of an explicitly selected constructor; the source transport mechanism here is this proposal's design. TypeScript contextual typing is an analogy for source context only. | A compiler can pass the chosen target directly and guard changed contributions; no wrappers or new object properties are required. The interpreter's private metadata is not a proposed object layout. | Checks the selected member, retains original storage types, isolates reentrant calls, and preserves ordinary effects and reference liveness. | Recommend. More implementation work does not weaken the choice. |

The primary sources linked above were rechecked for this refinement. The transport recommendation is a design inference, not a claim that Rust or TypeScript implements these runtime structural rules.

### Coverage still required

The covered paths include lexical and `var` initialization, transparent expression results, selected `do` completion paths, written returns, fresh object/array nesting, fixed positional and explicitly named call/constructor arguments, and ordinary parameter defaults. The argument/default increment checks later positions, reordered names, captured aliases and generic environments, explicit specialization, separate body-variable environments, effects, replacement, abrupt recovery and reference liveness. [Tuple element construction](tuple-construction-contexts.md) supplies declaration-proved positional contexts, including rest/suffix and compact finite domains, without evaluating later spreads early. [Rest parameter construction](rest-construction-contexts.md) supplies declaration-proved element contexts and carries source occurrences through ordinary collection admission. [Named object-spread construction](named-spread-construction.md) carries eligible fresh data contributions through actual named extraction, retiring only the consumed outer edge. [Fresh iterable-spread construction](iterable-spread-construction.md) supplies potential index contexts and carries live data contributions through actual built-in Array value iteration. [Assignment construction](assignment-construction.md) carries the producing RHS choice through the existing binding/property/element store and internal reference forwarding. The original six assignment cases are covered; contextual setter/index-operator and destructuring destinations remain separate coverage domains. Complete body/default applicability, unresolved alternatives, conflicting numeric preferences, rollback and cached diagnostic/flow reuse remain the broader contextual-selection gate.


## Argument occurrences and parameter defaults

Each call or constructor argument consumes its own destination context. An unambiguous fixed parameter supplies that context, whether addressed positionally or by name; an unrelated first parameter does not supply context to the whole argument list. Resolve the destination's aliases and captures in its declaration environment, preserving explicitly specialized arguments and nested signatures' own generic declarations. Deferring admission of an open outer parameter does not discard the independently known context of a nested generic signature.

Keep a fresh literal's selected alternative with its particular argument occurrence when names are reordered or an implementation wrapper forwards the selected call. A default that actually runs supplies its own result. Constructor evaluation uses the same per-position correspondence, preserving established intrinsic constructor contexts. Initialize parameters and run later defaults in the ordinary order; retain the choice until that parameter's existing admission. A later committed assignment ends the earlier initialization's contribution even if it stores the identical value. Ordinary parameter reads do not export the pending choice. The ordinary copy into a separate body `var` binding preserves the initialization contribution; a replacement function binding does not.

This refinement needs both source context and transport. Accepting an adopted `U` statically, while losing the chosen arm before parameter admission, still creates a callable that fails its first generic use.

| Direction | Ergonomics / autocomplete / wrong-guess cost | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Discard context whenever any nested type parameter is present | Completion omits a known nested generic signature; a valid written `U` fails before evaluation. | Rust has declaration-scoped generic parameters; that does not make a nested binder an unknown outer argument. TypeScript contextual typing also uses the destination. | Saves source checking but shifts work or errors downstream. | Conflates nested own declarations with unresolved outer inference. | Reject. |
| Supply the first parameter's context to every argument | Later arguments show misleading completion and can select the wrong overload or callable. | Neither Rust parameter positions nor TypeScript contextual destinations support this substitution. | Cheap ambient context, but wrong results require later checks or failures. | Loses position/name correspondence and can mix declaration captures. | Reject. |
| Associate a pending choice only with the argument's value identity | An overwritten parameter or independent crossing can inherit an obsolete completion assumption. | Rust enum variant identity is part of its nominal value; this structural union has no such tag. | Global tables add lifetime/lookups; object fields can disturb shapes and ICs. | Same-value replacement and reentrancy cannot distinguish contributions. | Reject. |
| Admit each argument/default as soon as its literal is created | A later argument/default sees unexpected earlier getter effects or never runs. | Rust's explicit construction does not specify JavaScript default/accessor timing. ECMAScript retains source argument and parameter-initialization order. | Can duplicate checks and callable materialization. | Moves failures and liveness-sensitive effects ahead of the existing boundary. | Reject. |
| Carry the source occurrence through invocation binding, invalidating replacement before ordinary admission | Completion agrees with the selected destination; errors and side effects retain their existing positions. | Rust supports coherent declaration/constructor choices; TypeScript supplies a source-context analogy. Neither specifies this runtime receipt mechanism. | A real engine can pass a selected contract in call metadata and guard intervening stores. No wrapper, public tag, shape change or new object IC key is required; known direct calls can eliminate metadata. | Preserves declaration identity, original backing types, source order and live references. Name reordering follows source indices, not equality of values. | Recommend independently of implementation effort. |

Primary references for this refinement: [Rust call expressions](https://doc.rust-lang.org/reference/expressions/call-expr.html), [Rust enum constructors](https://doc.rust-lang.org/reference/items/enumerations.html), [TypeScript contextual typing](https://www.typescriptlang.org/docs/handbook/type-inference.html#contextual-typing), and [ECMAScript FunctionDeclarationInstantiation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-functiondeclarationinstantiation). The proposed occurrence transport and its performance assessment are design inferences, not claims that these languages implement runtime structural adoption.

Class-field initializer transport and admission, including private and auto-accessor backing fields, are specified in [Construction at class-field initialization](field-initializer-construction.md).

## A function literal at a union

A function literal on its own follows the same rule as one that is a member. The usual union is a function type with `null`:

```js
class Button {
  onclick: ((x: uint16, y: uint16) => boolean) | null = null;
}
const button = new Button();
button.onclick = (x, y) => x > y;                // x and y are uint16
let next: (() => uint8) | null = () => 1;        // the 1 is a uint8
let pick: ((x: uint8) => uint8) | ((s: string) => string) = (s) => s.trim();   // s is a string
```

The union offers the literal its function members. A single one gives its signature for whatever the literal leaves open. Of several, those are left whose parameters and result fit the literal and under which its body is well formed. If one is left, the literal has its signature. If several are left, the literal is a value of each of them, and it takes a parameter's type or its result from them where they agree. If none is left, that is an early error.

| Direction | Ergonomics and wrong-guess cost | Prior art, including Rust | Real-engine performance | Correctness and liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **The function members, by the rule for an object literal** | `x` and `y` complete, and `onclick = (e) => …` is typed as people expect | TypeScript and Kotlin give a lambda its types through `null`. Rust does so through `Some(Box::new(…))` | None: decided while checking | One rule for a function on its own and as a member. A literal that fits two members is accepted as a value of both, as an object literal is | **Chosen.** |
| The signature that all function members share, or none | The same, for the unions that people write | TypeScript, when the members differ only in their results | None | Sound, and gives up on a union whose members differ in a parameter | Rejected, as runner-up. |
| The first that fits, in the union's own order | The order decides without a word | None found | None | Consistent with array literals, and not with object literals | Rejected. |
| A single function member, and none if there are two | The author writes the types for the rare union | C#, for a lambda that fits two overloads | None | Sound | Rejected. |
| No context where the union has another member | No completion for the usual form of an event handler, and a wrong use of `x` passes the check | None found | None | `(x) => …` would be typed at `(x: uint8) => void` and untyped at the same type with `null` | Rejected. |
