# Defaulted positions in callable specializations

An API can use one implementation when two types agree and a conversion path when they differ. A case that omits a scalar position follows the owner's declared default for that position. In this example the default for `Output` is `Input`, so the short case covers equal pairs.

```js
function route<Input: type, Output: type = Input>(a: Input, b: Output): string {
  return "convert";
}
function route<const E>(a: E, b: E): "same" {
  return "same";
}

route(true, false);                       // "same"
route.<boolean, string>(true, "x");        // "convert"
const equal = route.<Output: boolean, Input: boolean>;
equal(true, false);                       // "same"
equal === route.<boolean>;                // true
```

Explicit type arguments bind to the owner's labels. An implicit call first resolves its value overload and infers that owner's parameters. A stored application selects without value arguments to count. The same completed arguments have the same selector relationship on all three paths. A directly named group can also expose an additive overload. A generic function value exposes the owner's contract and its replacements. Named value arguments evaluate in written order and then occupy their parameter positions.

## Which contracts follow from the selector

For `U = T`, both `<const E>` and `<const E, E>` denote the diagonal. Either spelling overlaps `<_, string>` at exactly `<string, string>`. The column also admits `<boolean, string>`, and the diagonal also admits `<boolean, boolean>`. Neither covers the other. An explicit `<string, string>` case resolves that intersection. The two diagonal spellings are duplicate declarations when their filters can both hold. Disjoint filters can use the same shape.

Instantiating the owner's contract at the selector also determines what the function body may promise. If the owner takes `x: U` and returns `U`, with `U = string`, a `<boolean>` case taking `x: string` is a replacement. Returning a number violates that promise before any call. Changing its parameter to `x: number` makes it an additive overload. A mismatch in any independently known parameter already proves the additive role, even if a different parameter or the owner's result mentions a throwing default. A declaration that needs the default to decide its contract must resolve it. Reflection can distinguish those roles. A specific result such as `"same"` remains available to a caller whose arguments and filter select that declaration.

A default belongs to the owner. A type argument can have the same name in the caller, in a case capture, and in the body of a re-exporting module. Only the owner's lexical binding supplies the default. A fixed type name in a case likewise resolves in the case's own scope. An importer can rely on the selected result when it has evidence for that group and the inputs to the selection. If the producer can replace the function, the import follows the live binding. A local function shadowing the import has its own declarations.

## Alternatives and design criteria

| Criterion | Match the completed owner binding | Treat an omitted selector slot as any argument | Require a fully written selector |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A generic API can state its same-representation fast path once, even with a default defined by a module-private helper. | Useful for a body accepting any output. An explicit wildcard already expresses this. | Works for a visible equality. A private helper or a default involving an unnamed argument can require a new exported alias or capture. |
| Ergonomics and tooling | Signature help can expand the omitted slot and show the selected return for a closed call. Conflict diagnostics can identify the two declarations and their intersection. | A call with an explicitly overridden output can enter a body a reader expected only for default storage. | Makes arity visible. Authors must reproduce the owner's substitution, lexical meaning and later changes manually. |
| Correctness and safety | A replacement preserves the instantiated parameter contract and a covariant result. Named arguments preserve their effects and methods retain their receiver. | A same-type body would need another dynamic check on unequal inputs. A wildcard can also compete with a previously distinct fallback. | Concrete written constraints can enforce the same promise. An inaccessible or copied default can lose the relationship the owner advertised. |
| ECMAScript compatibility and adoption | Ordinary calls keep their evaluation order. Equal stored selections reuse the same function within one evaluation. Programs relying on the erroneous primary dispatch change. Spell the intended wildcard or fixed argument during migration. | Saves a comparison but broadens the affected case, changing selected bodies for existing typed and untyped clients of that API. | Existing short selectors become declaration errors. Converting them requires knowing what the omitted argument meant. |
| Coherence and composition | Uses the class-selector rule and the ordinary owner's binding. Direct calls, saved functions, reflection, methods and re-exports preserve the distinctions their existing contracts require. | Omission in an application and omission in a selector would mean different things, even in the same group. | Matching can stay uniform after expansion, but every author and tool must recover the right declaration to perform that expansion. |
| Prior art and limits | TypeScript fills an uninferred parameter from its default. Rust distinguishes a particular instantiation of a function item. C++ compares coverage of partial specializations. ECMAScript defines argument evaluation and the call receiver. | These precedents supply no general rule that an omitted position in a runtime function specialization is unconstrained. | Writing a complete specialization is familiar. The precedents have different dispatch and function-value semantics, so they do not require this source restriction. |
| Production performance and resources | Check declaration coverage and replacement contracts once for a stable group. At invocation compare only reached slots, reuse an owner-filled default, and share each required default within that selection. Repeated calls of a stored selection use its bound function. | Skips per-slot comparison, at the price of broader dispatch. Ambiguity still requires comparing surviving cases. | Can precompile written shapes. Forming a computed default or comparing structural arguments still costs work where the written form requires them. |
| Specification and evolution | Publish the owner's default as part of its selection contract. Changes can alter downstream selection. An author can pin a case by writing the argument. Error timing follows binding and dependency availability. | Keeps the wildcard broad when the owner evolves, so previously unreachable representations may start entering the same body. | Freezes each copy. Updates need coordination across adapters, imports, tools and the owner. |

TypeScript's inference rule applies to the static type of an invocation. Rust function items have an identity specific to the item and type arguments and may coerce to a function pointer. C++ describes partial ordering through deduction. JavaScript additionally has observable function objects, reassignable exported bindings and effectful value arguments. [TypeScript generic parameter defaults](https://www.typescriptlang.org/docs/handbook/2/generics.html#generic-parameter-defaults) | [Rust function item types](https://doc.rust-lang.org/reference/types/function-item.html) | [C++ partial ordering](https://eel.is/c++draft/temp.spec.partial.order) | [ECMAScript call evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-evaluatecall)

## Effects, failure and cost

For 1, 4 and 16 calls, an engine observer counted entries into a type-producing helper after Script execution began. An inferred call with an unfilled position, a call that explicitly omitted that position, and a call with the equal argument supplied each entered the helper 1, 4 and 16 times. A supplied argument following a mismatching selector prefix entered it zero times at every size. The selected bodies and fallback bodies also ran exactly once per successful call. These are interpreter operation counts. Production latency, allocation and compiled-code growth remain unmeasured.

Declaration checking can compare each pair of attached cases in the worst case. Application matching examines eligible cases and their reached pattern positions, and ordering can be quadratic in the number of matches. A production implementation can compile stable selector shapes and share the admitted result of a default within one selection. Cross-call caching would additionally need the identities of the owner, captured environment, input tuple and any dependencies on which the answer rests. Ordinary calls with no case group need no selector work.

In the direct and re-export graphs, a wrong closed literal result was rejected before any module body. When a default called a type-producing helper, the dependencies ran and the wrong result was rejected before the consumer entered, including for a stored application. A case whose first position already fails leaves even a throwing selector default unused. An abrupt completion from a required default follows the existing checking or runtime boundary.

Reopen the decision if ordinary normalization supplies distinct arguments for forms treated as equal, an overridden argument enters the equal-pair representation, the default observes a consumer's shadow binding, or argument effects run twice. A closed class receiver also exposes a member supplied by its selected case when its family and bindings are established. A computed selector can require producer initialization before the consumer receives that contract. [Member types of selected class cases](selected-class-members.md)
