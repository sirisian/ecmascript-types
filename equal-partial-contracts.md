# Inherited predicates on equal-input methods

A clause-free override of an ordinary method keeps the contracts of the declarations it overrides. A partial class can establish that relationship after a program has saved the overriding function. Each call needs the actual declaring method, the receiver and initialized parameters of this invocation, and the set of contributions that had completed when it entered. This applies separately to each overload, property key, static or instance side, and matching class application.

## A distinguishing program

```js
class Base {}
function derive(P) {
  return class extends P {
    score(value: uint8): uint8 { return value; }
  };
}
function install(P, floor: uint8) {
  partial class P {
    score(n: uint8): uint8 where return > floor { return n; }
  }
}
const Derived = derive(Base);
const receiver: any = new Derived();
const saved = receiver.score;
install(Base, 3);
saved.call(receiver, 3);  // TypeError after the derived body returns 3
```

Installing the partial before forming the subclass gives the same result. A call with 4 succeeds. When two calls to the factories capture floors of 2 and 7, borrowing the first saved method on the second receiver still admits 5. Borrowing the second on the first receiver refuses 5. A predicate that reads `this.floor` instead uses the actual receiver. A predicate that reads `super.floor` starts its lookup from the declaring method's home. The original formal names map to the initialized implementation parameters by position. An overload taking a string keeps its separate contract.

## Publication and timing

Capture the effective origins before formal parameter initialization. A partial registered by a getter during destructuring, or by the selected body, changes the next invocation. It cannot change which result predicates the current invocation must satisfy. Ordinary calls check their own return. Async functions check the fulfilled value. Generators and async generators check the natural final value when iteration completes. Yielded values have their separate element boundary.

If the base arrives in a separate module, publication changes calls through already saved and bound methods. An unsuccessful contribution never attaches its clauses. A descendant created while its ancestor's static block runs joins the branch after that ancestor's successful completion. Check the branch before connecting it. A failed ancestor leaves the escaped functions on their initial contracts, while a successful partial on the root remains installed for eligible classes.

An explicit method specialization tests the specialization-only clauses of the current declaration. A stored specialization invoked after registration observes the new contract. Asking for the same admissible specialization again preserves its identity. Asking for a binding excluded by the new contract throws at specialization, including when that binding had previously been cached. A result clause involving an input value still waits for the call.

The checker can decide a clause when it has every input that clause reads. Knowing `return` is 4 supplies one input to `where return > N`. With `N` open, leave the comparison for the application and its call. With `where return > 2`, the checker can reject a return of 1, even on a generic method. A getter on the receiver of `where return > this.floor` runs at the return boundary of the actual invocation.

## Comparing language rules

The alternatives are to freeze contracts when the method is formed, rediscover contracts at each check using current lookup, or retain the actual origins for each invocation after successful publication. A closed-world design that forbids independently arriving contributions is also possible. Engineering effort follows the choice of observable behavior.

| Criterion | Freeze at formation | Rediscover at each check | Retain origins at invocation | Close the hierarchy |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A library saved before plugin loading misses the plugin guarantee. | Simple direct calls see additions. Borrowed methods can consult the wrong factory and suspended calls can change obligations. | Direct calls, saved callbacks, borrowed functions and iterators work with independently loaded plugins. | Useful for fixed bundles. Libraries must coordinate loading or introduce wrappers to extend existing classes. |
| Ergonomics and tooling | Two functions with identical declarations can differ solely because they were obtained at different times. | Explaining a failure requires tracking publications through every getter, await and yield. | Signature help can show known origins and identify the stating clause. Tools can locate the failed specialization, entry or result even when future contributions are unknown. | Build tools can enumerate everything. Loading an extension later needs a separate abstraction. |
| Correctness and safety | A derived body can return 1 through a base promising a result above 1. | Reading the caller's scope, receiver's class or a later epoch can change the meaning of the source. | Evaluate one selected body, use each source's actual lexical and private bindings, retain independent entry alternatives and enforce all result promises. | Static checking is simpler if completeness is enforceable across all evaluated code. |
| ECMAScript compatibility and adoption | Preserves existing saved function identity but leaves typed views inconsistent after publication. | Observable predicate reads can change mid-call. Replacing functions would also affect identity and prior references. | Preserves identity, ordinary receiver binding and iterator or promise completion. Code that depended on an unchecked result now fails at its specified boundary. | Requires restricting dynamic class factories and module evaluation, both already supported. |
| Coherence and composition | A clause-free override behaves differently according to registration order. | Interfaces and equal or disjoint overloads can be confused by a property-name-only lookup. | Compose by concrete arm and actual family, retaining independent interfaces. Compatible explicit specializations stay canonical. | Fits a separately sealed hierarchy. It changes the extension model for ordinary open classes. |
| Prior art and its limits | A conventional static hierarchy can finalize contracts at formation. It has no late-registration case. | ECMAScript performs dynamic property lookup for a method call, but preserves a saved function's lexical environment and home. | ECMAScript method creation supports the scope distinction. Ada's class-wide preconditions supply alternatives and its postconditions accumulate. Neither precedent determines the time of a JavaScript partial publication. | Whole-program reasoning needs an explicit closure guarantee. Ordinary ECMAScript modules do not establish it for future evaluations. |
| Production performance and resources | Low recurring cost, with missed checks. | Re-walking the class graph at entry and completion increases cost for hot or long-running calls and can double observable reads. | Index declarations by key and side. Recompute affected arms on successful publication. Retain only the effective readings and parameter state needed by an admitted call; cache a specialization against the contract it passed. | Front-loads analysis and avoids publication work, with coordination and startup costs for extensible libraries. |
| Specification, evolution and other consequences | Makes module order part of the meaning of a declared result guarantee. | Exposes publication during an in-flight call and makes diagnostics depend on unrelated evaluation timing. | Specify publication, activation capture and failure separately. The rule also applies when a later proof permits additional forms of overriding. | A separate sealed feature could use this model without removing partial extension from open classes. |

Sources for the language comparison are [ECMAScript method definitions](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-method-definitions-runtime-semantics-definemethod) and [Ada Reference Manual 6.1.1](https://www.adaic.org/resources/add_content/standards/12rm/html/RM-6-1-1.html).

## Evidence and remaining obligation

The replay distinguishes entry from result by counting getter and body executions. A refused entry reads the receiver getter once and never enters the body. A refused result observes exactly one completed body. At 16 subclasses, 32 calls to saved methods perform 32 body executions and 32 result-predicate reads, with 16 refusals. The pulled engine enters all 32 bodies and reads the predicate zero times. The review gives timing samples as well as counters. They include checking, parsing and realm setup and do not measure production throughput.

The remaining admission question concerns a child that writes its own predicate. Both versions let a dynamic child introduce `where x > 0` above a base that accepts zero. Registration succeeds and a later call on zero fails at entry. The hierarchy must refuse this strengthening when the relationship becomes established. A repeated predicate using a different formal name and a legitimately wider interval must remain admissible. The proof also needs to distinguish the same captured binding from two factory activations that merely reuse its name. Counting entry failures alone cannot test the required admission phase. Conditional method-generic result compatibility, including the two `Reflect.isAssignable` controls, remains a separate obligation.
