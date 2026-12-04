# Generic builders in defaults and integer bounds in case filters

A computed default uses the parameter's declared kind. This lets a library express both a type transformation and a numeric layout calculation in the generic declaration that owns the default.

```js
function Elem<T: type>(): type { return T; }
class View<T: type, U: type = Elem.<T>()> {}

function Next(n: uint8): uint8 { return n + 1; }
class Packet<N: uint8, M: uint8 = Next(N)> {}
class Packet<const N> { marker(): string { return "default"; } }

View.<string> === View.<string, string>     // true
Packet.<4> === Packet.<M: 5, N: 4>        // true
Packet.<4> === Packet.<4, 6>              // false
new Packet.<4, 5>().marker()               // "default"
```

Resolve the written generic arguments of a builder where the call occurs. Bind the selected function in its own environment. Its ordinary arguments participate in case selection. When the checker prepares a local overloaded helper, it needs the same group that the program's binding will hold. Selecting a different body can publish the wrong class member before execution. A builder whose inputs include an unbound type parameter stays pending, including when the only reference occurs inside `.<T>`.

A scalar value default takes the returned value through the same domain check as a written argument. A function that returns the Type Object `type 3` can supply a type default. Feeding that result to a `uint8` parameter is an error. A variadic default denotes a tuple type. Omission calls for the default at binding. A shortened specialization selector may also need the primary's default to decide whether a fully written application matches.

## Integer case filters

```js
class Band<N: uint8, M: uint8 = N> { tag() { return "middle"; } }
class Band<const X: uint8> where X < (259 := uint8) { tag() { return "low"; } }
class Band<const Y: uint8, Y> where Y > uint8(3) { tag() { return "high"; } }
```

Both bounds have value 3. Applications with 2, 3 and 4 select the low case, the primary and the high case respectively. Reversing the declarations or renaming a capture preserves the answer. Changing the comparisons to `<=` and `>=` admits 3 twice and invalidates the pair. If the second clause reads `Y > 3 || Y < 2`, the witness 1 also invalidates the pair. A contradiction on just the first alternative cannot establish disjointness.

The new proof covers an ordered comparison with an integer literal explicitly converted to the capture's own fixed-width integer type. Lexical resolution must establish an intrinsic target. The checker uses the converted integer and preserves precision when its width exceeds 53 bits. User-defined functions, a shadowed target and an unknown threshold supply no new declaration-time evidence. Authors can express a known integer bound directly or use one body with a conditional for an open predicate.

## Design comparison

| Criterion | Bind by declared kind and prove closed intrinsic bounds | Alternatives and tradeoffs |
| --- | --- | --- |
| Usefulness and expressiveness | A packet can derive its extent from an earlier argument and a library can reuse a generic type builder with no value arguments. A defaulted selector can attach members to just that set of applications. | Requiring every builder to return a Type Object would require a wrapper or duplicate explicit values. A separate value-default syntax could express the operation but duplicates information in the parameter declaration. |
| Ergonomics and tooling | Signature help can show the default source, its receiving domain and the member selected by a closed application. Diagnostics can point to a wrong-kind result, an inadmissible value or an overlapping boundary. | Inferring the builder's parameters from ordinary arguments has no answer for `Elem.<boolean>()`. Treating a singleton type as its member makes errors depend on how the builder constructed its result. |
| Correctness and safety | The selected body, its lexical inputs, domain admission and specialization identity agree. The proof uses the integer after wrapping. A disjunction requires a verdict on every alternative. | Dropping a cast makes `259 := uint8` unsound as a bound. Executing an arbitrary builder to classify all possible case inputs cannot establish that their intersection is empty. |
| ECMAScript compatibility and adoption | The changes apply to proposal syntax. Written arguments are evaluated in the caller and the selected function uses its own bindings. Ordinary argument order and abrupt completion still apply. An old annotation that supplied type arguments to a nongeneric builder now reports a type error. Removing that list restores the ordinary call. | Always entering the primary can run a different function from the same explicit call in expression position. Adding an implicit unwrap would change the meaning of a returned Type Object at a typed API boundary. |
| Coherence and composition | Omitted, named and fully written forms denote the same admitted scalar binding. Constructors, stored applications, aliases, interfaces and imported builders use their defining scopes. A local name in the importing module cannot change a producer's default. | A special rule only for class selectors would leave ordinary defaults and checked consumers inconsistent. Leaving casted thresholds entirely opaque would distinguish the two intrinsic conversion spellings from their resulting literal. |
| Prior art and its limits | Rust distinguishes type and const generic parameters. C++ distinguishes type and constant template arguments and defines constraints over specified forms. ECMAScript supplies the evaluation order and lexical function semantics. | Rust's restrictions on const generic expressions and C++ constraint subsumption address different languages. Neither supplies the ECMAScript proposal's first-class Type Object identity, module timing or interval proof. |
| Production performance and resources | Scalar defaults reuse ordinary binding and the specialization cache. Finite-width literal conversion and interval comparison run without user code. At 1, 4 and 16 independent family evaluations, requesting the implicit, equivalent explicit and unequal applications initialized exactly one selected class and one primary per family. | An unrestricted solver or speculative execution would add work per pair of cases. For a group with many competing cases, pairwise comparison can be quadratic in the number of declarations. Interpreter counts establish activation behavior. Production latency, allocation and JIT costs require separate measurements. |
| Specification, evolution and other consequences | The argument's role, source context and error boundary are explicit. Portable tests can distinguish a rejected check before a body from a runtime boundary failure, including across re-exports. Later proofs can cover more constants once a portable result is specified. | Deferring every decision to execution loses errors on unused code and the selected member's checking contract. Allowing arbitrary engine-specific deductions would make whether a declaration is legal depend on the implementation. |

The primary references cover generic parameter kinds, template argument matching, constraint ordering and ordinary call evaluation. [Rust Reference](https://doc.rust-lang.org/reference/items/generics.html) · [C++ draft on template arguments](https://eel.is/c++draft/temp.arg) · [C++ draft on constraint ordering](https://eel.is/c++draft/temp.constr.order) · [ECMAScript EvaluateCall](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall)

## Remaining controls

A tuple returned as a value-pack default exposes the expected two elements. In the reference engine its class specialization still compares unequal to a class with the two values supplied separately. The same result occurs on the pulled engine. This calls for a separate check of element-domain normalization across all pack defaults. Another existing test expects a closed `Box.<uint8>` construction assigned to a `Box.<uint16>` binding to fail before script entry. Both engine revisions reject it at runtime. That timing question also affects constructors without any computed default.
