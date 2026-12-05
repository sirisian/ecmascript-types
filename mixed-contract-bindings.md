# Mixed property and iterator bindings in inherited contracts

A base method can promise a result greater than a field of an iterator element. Its child can accept the whole stream. The caller still gets the base guarantee, and a getter used by that guarantee can run before the child body.

```js
class Base {
  score([{ x: limit }]: any): number where return > limit { return 9; }
}
class Child extends Base {
  score(stream: any): number { return 9; }
}
```

The converse matters too. In `score({ p: [limit] })`, reading `p` obtains the iterable. If the child binds `{ p: [first] }` and the base needs the second element, the two bindings share the property read and the open iterator. Before this change both mixed shapes could enter the child and then throw a `ReferenceError` for the base local. The published specification described fixed property paths and finite iterator paths separately. [Fixed object properties](inherited-pattern-bindings.md) | [Finite iterator positions](inherited-iterator-positions.md) | [Nested iterators](nested-iterator-bindings.md)

## Which observation happens first?

Consider one outer element with a getter `x` and a synchronous iterator. The getter returns 4 while the inner resource is open and 10 after its close. The first inner element is 5. Two ancestors promise `return > x` and `return > first`. The child returns 9. Both operations can execute user code, so choosing when to obtain them changes whether the call succeeds.

| Selected parameter | Nearest ancestor's demand | Observations while the outer element is current | Result |
| --- | --- | --- | --- |
| Whole argument | Get `x` | Get 4, iterate, close inner, close outer, run body | 9 |
| Whole argument | Iterate | Iterate, close inner, get 10, close outer, run body | Result check throws `TypeError` |
| `[{x: q}]` | Iterate | Selected getter obtains 4, inherited traversal closes inner, close outer, run body | 9 |
| `[[q]]` | Get `x` | Selected traversal closes inner, inherited getter obtains 10, close outer, run body | Result check throws `TypeError` |

Changing the order in which modules publish the same two ancestors leaves these outcomes intact. The hierarchy determines effective result order. A result failure occurs after the child ran. A throwing getter or close during parameter preparation prevents the child from running.

## Rule

1. Identify a subject by its argument occurrence and the entire sequence of fixed property occurrences and iterator ordinals. Count repeated keys separately within each object pattern. The property `"0"` differs from iterator position zero. A matching plain local remains the actual selected binding even when renamed or reassigned. An unmatched leaf takes the ordinary by-value parameter copy. An ordinary reference object retains its identity.
2. Let the selected binding perform its ordinary operations. Reuse a static property read at the same occurrence or the selected iterator on the same input. If a selected default or conversion supplies another object, finish binding that replacement and observe any inherited path on the original input. A selected computed read has its own effects. If selected binding throws, immediately unwind all active iterators.
3. At an open iterator element, finish the eligible observations before advancing or closing its parent. For remaining work, follow the effective order of entry alternatives and retained result clauses, then the order of the referenced bindings in each declaring pattern. Obtain the first missing step of each demand. On the first demand for an iterator, finish its required finite prefix in ordinal order and close it according to ordinary rules. A property read can be shared while its other children wait their turn.
4. Outside an open iterator, a reached entry or retained result starts a missing traversal when it needs it. A rejected entry can leave a result-only argument untouched. A selected array that already opened the root can require the same observations before that refusal. Each invocation establishes its result operands before suspension. Setup failure throws during ordinary, generator and async generator calls. A promise-returning async method rejects its promise.

For an order-sensitive sharing example, three ancestors need `element.p.x`, the iterator of `element`, and `element.p.y`, in that order. Read `p` once, read `x`, finish the traversal, then read `y` on the saved property value. Reading both children when visiting `p` first would move the second getter across a user-defined close. If the selected method explicitly binds `p.y` and then `p.x`, those two selected getters run in its source order.

## Alternatives

| Direction | Where it helps | Decisive example or cost |
| --- | --- | --- |
| Require each override to repeat every declaring pattern | Makes all subjects visible as local names and keeps independent runtime planning small. | Two ancestors can bind the same element as an object and as an iterable. An overriding method with a whole-argument parameter can honor both, and no single nested parameter pattern expresses both operations on that element. |
| Destructure each declaring pattern separately | Gives each declaring method a recognizable execution of its own syntax. | Reopens a one-shot source, can read a getter twice, and can run unrelated property or initializer effects. A second traversal may already be exhausted. |
| Always read properties first, or always iterate first | Gives a protocol-wide priority that is easy to state. | Getter-first changes what an explicitly selected inner array observes. Iterator-first changes the value an explicitly selected object binding receives. Both can move a throwing operation ahead of an earlier selected failure. |
| Save the element and read it at result time, or recursively collect it at entry | Deferral avoids some unused checks. Collection makes later lookups simple. | Deferral can use a closed resource, including after an `await`. Collection can run indefinitely or execute a sibling getter no guard mentions. |
| Preserve selected binding and complete remaining demands in effective order | Supports both mixed shapes, shared prefixes and arbitrary existing selected parameter shapes. | Requires the language to specify order across ancestors. Extending an already open prefix can expose getter or cleanup errors before a later entry refusal. |

## Language design criteria

| Criterion | Assessment |
| --- | --- |
| Usefulness and expressiveness | A base can express a promise about a row field or a streamed element of a field. An implementation can consume the same API through a different parameter shape. The rule also covers further alternation such as `{p:[{q:[v]}]}`. |
| Ergonomics and tooling | No additional syntax or repeated parameter names are needed. A diagnostic can identify the declaring method, the full path and the phase. For an unexpected getter order, the selected pattern and nearest effective origin identify which action came first. |
| Correctness and safety | Preserve selected reads, by-value copies and live matching locals. Abrupt cleanup proceeds from inside out and keeps the earlier error even when outer cleanup also throws. Distinct occurrences stay separate when the same object is passed twice. |
| ECMAScript compatibility and adoption | Keep normal selected object-member order, iterator acquisition, elision, exhaustion and close. The additional effects arise from inherited obligations. Tests distinguish existing ordinary destructuring from the newly specified behavior of overrides. |
| Coherence and composition | Entry identity, result reuse and runtime projection use the same path, including property occurrence and ordinal. A selected default that happens to receive an existing input may share its observations, while a defaulted path still supplies a snapshot. Saved methods and both publication orders give the same effective hierarchy. |
| Prior art and limits | ECMAScript specifies observable property gets, recursive binding and iterator cleanup. Rust can combine struct and slice patterns over stored values. Its slice matches do not establish an order for user-defined JavaScript getters, iterator cleanup or separately published inherited predicates. |
| Production performance and resources | A participating iterator does work through its furthest demanded ordinal. Elisions can skip the value getter. Overlapping property paths share the raw read. Independent occurrences acquire separately. An implementation needs space for demanded paths, short-lived source values and outstanding by-value bindings. No finite pattern imposes a bound on arbitrary code executed by a getter. |
| Specification, evolution and other consequences | A first outstanding step and the deadline at each open element specify the interleaving without mandating an engine data structure. Separate rules remain necessary for declaring expressions that need a lexical environment and collections whose size is set by the input. |

Ordinary ECMAScript binding determines how an actual pattern obtains properties and visits iterator elements. IteratorClose determines which abrupt completion survives cleanup. The ordering between *different inherited predicates* is the proposal's additional design decision. [ECMAScript binding initialization](https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-destructuring-binding-patterns-runtime-semantics-bindinginitialization) | [ECMAScript IteratorClose](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-iteratorclose) | [Rust Reference, slice patterns](https://doc.rust-lang.org/reference/patterns.html#slice-patterns)

## Evidence, migration and limits

The regression programs vary repeated keys, property `"0"` versus ordinal zero, absent parents, elisions and rest collection in the selected pattern, defaults and conversion in the selected pattern, value classes and ordinary objects, reentry, cleanup errors and separately compiled partials. The counterexample involving `p.x`, iteration and `p.y` distinguishes this rule from both protocol-wide priority and eager traversal of all children of a shared property.

The resource probe uses four calls at alternating depths of one, two and four iterator/property pairs, with final ordinals zero and twelve. For a whole-argument implementation, depth four and ordinal twelve require four acquisitions, sixteen steps, four iterator-value reads, four property reads and four closes **per call**. A child that explicitly reads ordinal zero in the final array adds one value read and one property read. It shares all four iterators. These counts describe protocol operations on the fixture. Fresh-realm timings include parsing, checking and execution.

An override whose inherited mixed operand previously raised `ReferenceError` can now succeed, fail its stated predicate, or propagate a getter or close error before the body. A program relying on that earlier failure needs to handle the outcome of the actual contract. An override can spell out a binding when it intentionally requires that selected order. Unrelated ordinary destructuring gains no inherited observations.

Reopen the choice if a counterexample shows that paths recorded as the same actually require distinct effects, a selected operation changes order on the same input, or a competing order preserves selected values, one-shot resources and cleanup while removing a user-visible ambiguity. [Declaring binding defaults](declaring-binding-defaults.md) covers terminal primitive literals and a single name on fixed object paths. Executable initializers under an iterator, general expressions, enclosing defaults and computed keys still need rules for evaluation and cleanup order. An inherited predicate over an entire rest needs a termination and resource rule for unbounded iterables. Conditional generic result admission remains a separate question.
