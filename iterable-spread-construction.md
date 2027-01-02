# Fresh iterable call-spread construction

A fresh Array used as a call spread has potential element destinations before its actual iterator runs. Contextual construction and actual protocol consumption are separate judgments:

```js
type Item = { fn: (value: string) => string }
          | { fn: <U: type>(value: U) => U };
function run(a: Item) { const fn: any = a.fn; fn.<number>(7); }
run(...[{ fn(value: U): U { return value; } }]);
```

The source method adopts the generic declaration supplied by its potential destination. When ordinary Array value iteration actually consumes that live data contribution, its selected alternative reaches parameter admission. The boundary cannot silently replace it with the overlapping nongeneric arm. The source Array does not acquire a tuple backing contract merely because its elements receive different construction contexts.

## When a spread can be diagnosed early

When ordinary iteration is intact, a fresh dense array of primitive literals can expose the arguments of a single positional signature. A typed declaration supplies that contract even when the call uses ordinary JavaScript syntax. The checker can point out a bad value or a missing argument. It accounts for optional positions, defaults and rests.

<!-- run: static -->
```js
function draw(x: uint8, y: uint8) {}
draw(...[1]);
```

A replacement iterator can change the values and the count. Holes may read inherited properties. With an uncertain iterator, checking uses the contributions available at runtime. The early check never selects an overload, bypasses iteration or gives a spread permission to forward a reference.

## Choosing source contexts

Project the potential source sequence onto the established signature without executing values. Concatenate finite fresh Array-literal positions and direct arguments, counting elisions as positions. Apply explicit-name pinning and the existing fixed/rest destination rules. Homogeneous Array rests supply their element type; determined tuple rests supply effective positions after substitution, including finite runs and required suffixes. Preserve declaration identity, captured arguments and callable views. A reference destination has no fresh value context.

This projection is conditional on sequential index consumption. It does not assert that an installed iterator yields those positions, yields that count, or succeeds. A custom hook may consume, reorder, replace or ignore source elements; it sees the values as constructed, and the actual call keeps its ordinary binding and checks. No iterator is pre-run or replayed to obtain a context. Completion can show the potential element contract while making no promise about a mutable protocol. Unavailable correspondence supplies no guessed neighbour's type.

| Available direction | Ergonomics / completion / wrong-guess cost | Prior art and limits | Real-engine performance | Correctness / liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Withhold all Array-spread contexts | A simple fresh spread loses its generic binder even when the potential position is clear | Rust coercion sites propagate declared argument/aggregate types; Rust lacks JS call spreading | Simple, but loses known specialization information | Drops independently available construction information | Reject as the design endpoint |
| Treat literal indices as proof of actual iterator output | Completion appears certain; a replaced iterator makes the prediction wrong | Rust IntoIterator defines its traversal separately; JS iterator hooks are mutable | Cheap syntax test, unsound under protocol changes | Confuses indexed storage with yielded values and count | Reject |
| Run iteration or trial admission to infer destinations | Context can depend on effects that have not reached their source position | Rust static trait resolution does not authorize arbitrary JS execution | Buffering, replay and speculative conversion costs | Changes effect order, exceptions and liveness-sensitive checks | Reject |
| Give every element the union of all destinations | Completion exposes unrelated positions and can choose the wrong generic declaration | Rust positional fields are distinct; an iteration Item type is not a per-position constructor contract | Broader unions weaken specialization and increase checks | Conflates possible read types with construction destinations | Reject |
| Supply declaration-proved potential contexts, then obey actual iteration | Predictable direct construction; custom traversal still has ordinary checked consequences | Rust coercion sites support contextual creation; IntoIterator separates traversal. Neither specifies JS runtime receipts | Compact source/signature projection; compiler metadata only, with no object fields, wrappers, shape transitions or IC keys | Preserves declaration identity, actual protocol effects and references; context does not prove admission | Recommend independently of implementation effort |

## Capturing actual consumption

The producing completion owns the selected children. A temporary capture belongs to one actual built-in Array-value iterator resumption over that same source. Read the current index through the normal iterator operation, validate the producing data descriptor and every nested contribution, and retire only the consumed source-index edge. Later replacement of that outer slot cannot alter the already captured argument. Nested replacement remains relevant at admission. Same-value replacement before capture invalidates the source association.

Match the iterator's actual source and read index. A custom iterator-producing hook may return the original Array value iterator, even after advancing it. A next-method getter may return the native operation; its lookup still runs once and its mutations precede capture. Built-in bound forwarding remains transparent: follow its immutable target/receiver records to the actual native resumption, with inner bound receivers taking precedence. A user next wrapper, Proxy call, custom generator or iterator result returning the same value gains no source selection. Built-in keys/entries modes do not contribute the source child itself. A native iterator over a different Array also gains no selection from value equality.

| Available direction | Ergonomics / completion / wrong-guess cost | Prior art and limits | Real-engine performance | Correctness / liveness | Other / decision |
| --- | --- | --- | --- | --- | --- |
| Never carry selections across iteration | Construction promises a generic callable that the first receiving check can remove | Rust values retain their declared representation; its ownership model is only an analogy | Minimal bookkeeping but repeated/lost specialization | Fails the established immediate-construction requirement | Reject |
| Match by yielded value or consumer counter | Equal values, skipped indices and custom traversal can borrow the wrong choice | Rust iterator Item types do not identify JS storage occurrences | Global identity lookups or guards on guessed indices | Loses occurrence identity and replacement rules | Reject |
| Tag public values or iterator results permanently | Stored/replayed results unexpectedly regain contextual authority | Rust nominal enum tags are not this structural union's representation | Retention, layout and IC costs | Leaks choices into later reads and reentry | Reject |
| Require exact native function identity and reject all bound forwarding | Binding native next to its receiver unexpectedly loses an otherwise identical capability | ECMAScript bound calls forward immutable target/receiver records; Rust has no direct analogue | Cheap identity test but unnecessary loss of known information | Safe omission, but not justified by any intervening user operation | Reject as the final rule |
| Admit each yielded child immediately | Later next calls or arguments observe earlier getters/failures | ECMAScript invocation follows argument evaluation; Rust does not decide JS accessor timing | Can duplicate checks and materialization | Changes failure precedence and reference check timing | Reject |
| Capture only proven native consumption, including built-in bound forwarding | Native traversal retains the constructed contract; user-provided results remain ordinary | ECMAScript native iteration and bound forwarding determine the operation; Rust ownership only motivates keeping values distinct from places | One source index table and short-lived step state; native paths can compile away metadata. No shape/IC changes | Actual source/index identity, live nested paths, normal admission order and isolated reentry | Recommend independently of implementation effort |

The interpreter registers native next implementations across realms and scopes capture to the actual iterator receiver, including bound forwarding. It records the first native value read for that step, clears the frame in a finally path, and transfers the eligible internal completion to the argument occurrence. It stores no pending selection on the public iterator-result object. Nested independent operations retain their own contexts. The selected member is checked at the ordinary receiving boundary, with no fallback on failure and no change to the union storage contract or reference lifetime.

## Coverage and remaining scope

Coverage includes functions, arrows and methods in both union orders; fixed and homogeneous/tuple rest parameters, required suffixes, multiple fresh spreads, direct prefixes/suffixes, named pinning, elisions, empty sources, constructors, callable views, explicit specialization, captured aliases and imports. Controls cover identity and numeric positions, source order, mutation before/after capture, nested mutation, custom hooks/next/generators, bound forwarding, other sources, skipped indices, getter counts, abrupt iteration/arguments, selected failure, reentry and recovery. Module, Script, eval, Function and feature-off surfaces are included.

This increment implements finite fresh source sequences without nested source spreads and the existing declaration-proved fixed/rest partitions. Unknown-length nested source spreads, value-dependent multiple-rest/optional partitions and unresolved/alternative tuple domains still require separate coverage under the same chosen design. It does not grant a choice to arbitrary iteration or stored values. Assignment receiving boundaries remain the preserved required-success queue; full body/default applicability, rollback, diagnostic reuse and broader convergence remain open gates.

Primary references: [Rust coercion sites](https://doc.rust-lang.org/reference/type-coercions.html#coercion-sites), [Rust IntoIterator](https://doc.rust-lang.org/std/iter/trait.IntoIterator.html), [ECMAScript CreateArrayIterator](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-createarrayiterator), [IteratorStepValue](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-iteratorstepvalue), and [bound-function calls](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-bound-function-exotic-objects-call-thisargument-argumentslist). The recommendation is an inference from these mechanisms and the proposal's existing construction/liveness commitments; Rust has neither this gradual structural admission nor mutable JavaScript protocol lookup.
