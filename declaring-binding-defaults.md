# Declaring binding defaults in inherited method contracts

A base method can promise `return > limit` for an argument destructured as `{limit = 4}`. A child that accepts the whole options object still owes the promise. The default determines the operand when the supplied property is undefined. When the default reads a name, the declaration that made the promise determines which binding it reads.

```js
function makeBase(limit) {
  return class {
    m({x: minimum = limit}: any): number where return > minimum { return 9; }
  };
}
class D extends makeBase(4) {
  m(options: any): number { return 9; }
}
const d: any = new D();
d.m({});        // 9; the captured limit is 4
d.m({x: 10});   // TypeError at result checking
```

## Which binding supplies the operand

1. Start with the selected method's admitted parameter. Follow the existing [fixed path rules](mixed-contract-bindings.md). One property read or finite iterator traversal at an argument occurrence can feed several declarations. A missing leaf supplies `undefined`. Destructuring a missing enclosing object can throw before reaching the leaf.
2. A terminal unconverted, by-value binding can default to a primitive literal. Include parentheses, cooked no-substitution templates, signed Number and BigInt literals with defined unary operations, and `void` of an admitted literal form. Treat the absence of an initializer as an undefined fallback. Use ECMAScript SameValue to compare the outcomes on undefined input. Thus `4` matches `0x4`, `-0` differs from `0`, and `4n` differs from `4`. Unary plus on BigInt can throw and falls outside this class.
3. For the same argument, path and literal fallback, the actual parameter local supplies its current value. Renaming the child local preserves this correspondence. When the fallbacks differ, take the declaring operand's by-value copy from the observed input and apply its own default on `undefined`. Use this same distinction for entry implications and repeated result predicates. A later selected parameter can reassign an earlier local before entry. For example, `function f({x: q = 7}, k = (q = -1)) { return q; }` yields `-1` for `{x: 4}`, although the property still holds `4`.
4. A terminal binding on a path consisting entirely of fixed properties may default to one identifier, including a parenthesized name. Resolve it only on `undefined`. Free names keep the declaring method's capture, realm and applied generic context. An earlier named formal supplies its admitted binding. For an earlier fixed-pattern local, use its live counterpart or prepare its own operand on demand. A self or forward reference throws before the body even when the child has initialized all its formals. Supplying a defined value skips that lookup. The identifier `undefined` is itself shadowable.
5. Prepare operands when an entry alternative is reached, and retained result operands after successful entry, before the body can execute or suspend. A single origin reuses the initialized value through completion. Separate origins can obtain different values even with identical source text. At the same path they share the raw getter result. With two declarations that both use `= seed`, the selected initialization and an inherited lookup can each call a global accessor once. Copy value classes for a by-value operand and preserve ordinary object identity.
6. An earlier pattern dependency can itself involve an iterator. An already participating iterator retains the required finite input before it advances or closes. An unopened iterator starts only when a lookup actually needs it. The restriction on a name initializer concerns the path to the defaulted leaf. It is possible to support `m([a = 4], {x: v = a})` without choosing when to run an arbitrary name lookup inside an open iterator.

## Observable choices

| Situation | Observable result |
| --- | --- |
| A single active base origin reads `{x: v = seed}` at entry and result | One read of `x`. An undefined input causes one lookup of `seed` before the body. Null, zero, false and the empty string all skip it. |
| Independent entry refuses before a result needs `v`, child accepts the whole object | Neither the getter nor the lookup runs. A throwing lookup in a reached operand prevents body entry. |
| Whole-object child, base has `{a, x: v = a}`, the getter for `x` changes a value from 2 to 5 | A clause using only `v` triggers the `x` getter first. If `x` gives undefined, the later read of `a` sees 5. Ordinary selected destructuring reads `a` first and sees 2. |
| Two applications of a factory capturing 4 and 10, same method syntax, both promise a result above the default | An absent input makes returning 9 fail the promise made with 10. A supplied 5 lets both pass. |
| Two generator calls see the free name at 4 and then 10 | Finishing the second first rejects its 9. The first still succeeds with 9. Both saved methods and separately published base partials retain the same behavior. |
| An ordinary iterator element initializer reads state at 4 and its iterator's return method changes it to 9 | A lookup before close sees 4. Saving the raw element and deferring the lookup until after close sees 9. If the initializer throws RangeError and close throws SyntaxError, the RangeError survives. |

## Alternatives and language design criteria

The alternatives considered are replaying the declaring parameter pattern in full, substituting the selected implementation local, requiring each child to repeat the base pattern, deferring all work to result checking, and sharing raw observations while initializing each reached declaring operand. The last choice supports these cases.

| Criterion | Comparison and decision |
| --- | --- |
| Usefulness and expressiveness | Requiring repeated syntax rules out a whole-object implementation of the base API. Substituting the child local loses the base fallback when the child uses 7 and the base uses 4. A declaring operand lets both APIs express what they accept and promise. |
| Ergonomics and tooling | Replaying the pattern resembles ordinary syntax but can read an unrelated property absent from every guard. With demand-driven preparation, a diagnostic can name the declaring method, path, source location and phase. Editors may show correspondence for equal literal defaults. Two equally spelled free names alone do not establish correspondence. |
| Correctness and safety | Deferral across a mutation or suspension can change the predicate operand. Replaying can invoke a getter twice or use an exhausted one-shot iterator. Sharing the observation and copying the chosen declaring value handles both. A renamed self or later formal still shadows an outer binding. Checkers use the same notion of correspondence as invocation. |
| ECMAScript compatibility and adoption | Actual selected destructuring keeps its ordinary order, undefined-only trigger, short-circuiting and abrupt completion. A whole-object override incurs the observable work required by a reached inherited promise. Existing code with distinct selected order has a predictable point at which inherited reads occur. |
| Coherence and composition | Whole-pattern replay, unconditional child substitution and result-time evaluation can each give a different answer after a saved call, mutation or close. Separating a reusable input observation from the per-origin operand composes with multiple ancestors, partial publication order, application, reference identity and suspension. |
| Prior art and limits | ECMAScript binding initialization and parameter environments distinguish an absent value, an uninitialized local and an outer capture. Rust's `Option::unwrap_or_else` supplies an example of conditional fallback execution on absence. Neither dictates when separate inherited JavaScript declarations can share an effectful getter or an initialized local. |
| Production performance and resources | Replaying all parameters can visit arbitrary siblings or open another iterator. A demand-driven implementation can cache shared observations by argument and path, and operands by declaring origin and invocation. For a chain of missing properties, the essential guest work is one getter per reached property and one terminal lookup. Live aliases or independent lexical lookups may require building a declaring environment. This reference engine also scans formal layouts and compares origins; protocol counts alone do not bound total checking or runtime cost. |
| Specification, evolution and other consequences | The rule identifies the raw input, binding owner, trigger, observation deadline and abrupt-completion phase. It permits changes to environment representations. Reopen it if a case makes two SameValue literal defaults observably different, if a retained lookup sees another origin's binding, or if an approach to general expressions preserves ordering and cleanup with fewer effects on refused calls. |

The comparisons use the ECMAScript algorithms for keyed binding, iterator binding and function parameter initialization, together with Rust's documented lazy fallback. [ECMAScript destructuring binding](https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-destructuring-binding-patterns-runtime-semantics-bindinginitialization) | [ECMAScript FunctionDeclarationInstantiation](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-functiondeclarationinstantiation) | [Rust Option::unwrap_or_else](https://doc.rust-lang.org/std/option/enum.Option.html#method.unwrap_or_else)

## Migration and open decisions

A whole-argument override that previously entered its body and then threw `ReferenceError` can now satisfy or violate the base predicate, or propagate an abrupt getter or lookup before the body. Spelling the same literal default at the same path selects live binding semantics if subsequent writes should affect the promise. Surface a failed inherited result at the declaring predicate. An uninitialized parameter failure points to the default being evaluated.

General initializers (including calls, direct eval and escaping closures), initializers on enclosing pattern nodes, computed declaring keys and a predicate over an entire declaring rest require additional rules. A name default beneath an iterator also needs a decision on the before-close deadline and observable effects when an independent entry later refuses. Ordinary controls distinguish direct reads of later formals from closures that read them after initialization. A whole rest can be unbounded. The fixed rules above resolve none of those scheduling or termination choices.

An inherited binding default can read a specialization capture. If the base writes `{x: v = N}` and an override uses a wildcard, the declaring selector supplies `N` from that application. Directly inherited, nested and variadic captures follow the same rule. Discovery of selector methods added by a later partial and conditional generic result admission remain separate questions. [Inherited specialization captures](inherited-selector-captures.md)

The follow-up compares general declaring expressions, computed keys, name lookup before iterator close, and the exhaustion deadline of a whole declaring rest. [Inherited method selection and completion](inherited-method-completion.md)
