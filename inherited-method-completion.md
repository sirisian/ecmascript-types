# Inherited method selection and completion

A client can call the same method on a base object, on a derived object, through a saved function, or across a plugin boundary. The ordinary call determines the body. An inherited result must be read in the context of the declaration that promised it, using the bindings associated with that particular call.

## A winning method with fewer parameters

```js
class Animal {}
class Dog extends Animal {}
class Base {
  read(x: Animal, n: number = 8): number where return > n { return n + 1; }
}
class Child extends Base {}
const child: any = new Child(), saved = child.read, dog = new Dog();
partial class Child {
  read(x: Dog): number { return 4; }
}
```

| Call or predicate | Observable result |
| --- | --- |
| `child.read(dog)` or `child.read(x: dog)` | The child returns 4 to its result check. Reading the unpaired old `n` supplies 8 and the check throws. |
| `child.read(dog, 8)` | Only the base accepts both arguments. It returns 9. |
| `saved.call(child, dog)` | The saved function initializes its own parameter and returns 9. |
| Old promise reads only `this.bound` | The child body runs, then the getter runs once on the actual receiver. A bound of 8 rejects 4. |
| Old predicate guards its read of `n` | The guard runs at result checking. A false guard skips the old default. A true guard reads the old winner's binding. |
| Bare optional `n?: number` | An unpaired omission supplies `undefined`. A guard testing for that value can still impose a result promise. |

Bind supplied occurrences first and pair remaining omissions in order. A paired formal reads the selected live local, including reassignment. An old omission without a counterpart is a separate operand. Its first reached read evaluates the default in the old winner's declaring environment and uses the ordinary receiving type. The invocation reuses that value and keeps separate unpaired cells for separate old winners. This also covers inherited clauses originally written above an equal-signature override. Returning a fixed lower bound independently of all parameter bindings remains expressible as `where return > 8`.

Demand has an observable consequence. If the old default reads a captured variable and the child body changes it from 2 to 8, a first read at completion sees 8. Evaluating every old initializer at entry would see 2 and would also run work for a false guard or an abrupt body. Dropping every result when one formal is missing loses the receiver-only promise. Refusing all such declarations prevents a useful specialization even when every shared call supplies its operands. These examples favor a retained, demand-initialized binding. Async fulfillment, generator final return, and async-generator final return keep the invocation's evidence across suspension.

## Which declaration owns the promise?

For ordinary overloads, rank the entire old group on the actual route, including its labels and contextual return. An unrestricted broad arm under a more specific winner supplies no entry witness on that route. An unrelated ordinary arm cannot hide a genuine strengthening. If both old class parameters receive a proper subclass at the same rank, the old positional call can be ambiguous. A label can still expose a unique old winner. Adding an ordinary overload may resolve an old ambiguity. A replaced specialization group, by contrast, has its own application selection and must preserve a genuine ambiguous application before a child body runs.

| Previous selector group | Required behavior with a child returning 9 |
| --- | --- |
| Wildcard promises `return > x`. A fixed `<uint8>` promises `return < x`. | At `<uint8>(12)` the check passes. At `<uint8>(0)` it fails. The wildcard at `<string>` has the opposite outcomes. |
| The more specific case has a false eligibility filter | Use the applicable wildcard or eligible owner fallback. An ineligible case contributes no result check. |
| Two incomparable applicable cases | Throw before the child body. Calls matching only one case retain that case's promise. |
| Ordinary argument types or labels select different declarations | Use each candidate's actual placement. Swapping two named values changes the check. Argument expressions run once in source order. |
| Saved specialization or a later plugin | Follow the group belonging to the declaring family. The saved function retains its identity. Only the child body runs on a shared successful call. A suspended call keeps its original selection. |

At publication the entry proof uses concrete class witnesses and ordinary ranking before comparing predicates. The reference checker uses a sufficient proof for known fixed lists. A selector that can win on part of a child's domain is relevant to the entry comparison. A general case is shadowed on the whole child domain only with evidence of coverage, dominance, and eligibility. Running every candidate's body or invoking an unrelated predicate cannot establish that evidence.

## Interface scope and publication evidence

A root class implementing an interface places its promise on its own method, including when that function is borrowed. A claim made only by a subclass reaches inherited function calls on receivers in that subclass family. Check the nominal receiver and the declaring home. Do not attach the subclass condition to every call of the shared function. In the replay a base method returns 3 and the subclass's interface requires `return > x`. At 4 the same saved function returns 3 on the base, on an unclaimed sibling, and on a plain object. It throws on the claiming subclass. The entry-only variant also verifies which calls reach the body.

| Evidence available | Phase and consequence |
| --- | --- |
| Direct, preceding matching partial on the known base in the same execution sequence | A subclass changing that method's return from string to number gets an early inherited-contract diagnostic. Its static initializer has no effects. An unrelated later or conditional contribution does not supply that evidence. |
| Base registration or subclass identity comes from an opaque function | Validate the evaluated class family before publishing an incompatible declaration. An invalid subclass fails before its static initializer. The successful base contribution remains installed. |
| Stable constructor alias established before subclass registration | Declared input, return and label conflicts can be checked early. Valid old and new calls remain available through the alias. |
| Mutable constructor binding across registration | Without a proof of its current value, defer the call. A computed publication key can rebind the variable once while the saved constructor still denotes the original class. Keeping its former type unconditionally rejects valid code. |
| An erased call with extra arguments to a lone JavaScript function | It can use `arguments.length` and accept the extras. A subsequently installed overload group guarantees the lists actually declared. A saved original function keeps ordinary surplus-argument behavior. |

A generic method promising a number at inferred `T` conflicts with a string-returning arm on a shared string binding if its eligibility filter is the intrinsic `Reflect.isAssignable(T, string)`. The boolean-target filter excludes that witness. Read the declaring realm's actual data descriptors and compare intrinsic identity. A lexical shadow, replacement function or accessor gives no proof. In both registration orders these checks perform zero candidate-body calls and zero replacement getter or callback calls. The failed publication is atomic. The tested boolean case remains callable.

## Destructuring and resource lifetime

| Declaring operand | When effects occur |
| --- | --- |
| General expression, direct eval, enclosing default, or computed key, with a selected whole input | Once a reached entry or retained result needs the opaque binding, run that declaring formal's binding program once in its lexical environment. A defined property skips its initializer. Ordinary sibling order, getter errors, and temporal dead zones apply. A closure created by a default can later read an initialized formal. |
| Single fixed property with a general default, also read by the selected pattern | Reuse the observed property. In the replay the getter runs once, the missing-value initializer once, then the child body runs. |
| Independently computed or otherwise opaque overlapping destructuring | When the second binding would require a potentially different key or protocol without a shared observation, the reached obligation throws before the body. A selected whole parameter permits the declaring program to perform its ordinary operations. |
| Name default beneath an iterator | Capture the raw element, and on undefined read the declaring name before advancing or closing. A getter that distinguishes an open iterator from a closed one sees it open. A throwing getter triggers ordinary cleanup. |
| A later entry refuses | If the child opened the iterator while binding its own prefix, the iterator lookup and close have already happened. When the child takes the whole input, refusal before the result is needed leaves the iterator unopened. |
| Whole declaring array rest | Use the selected rest local when the collection starts at the same ordinal. Otherwise retain the demanded suffix of the same traversal. A selected elision still counts toward the ordinal. Completion of a finite input produces the entire suffix. A supply that never ends can keep the binding from completing. |

A fixed prefix cannot stand for an entire rest. The executable control yields three values, then reports exhaustion. An adversarial control yields the same three and throws on the fourth request. All participating shapes obtain one iterator and perform four `next` calls. The finite control reaches the child body. The throwing control propagates the sentinel first. This experiment bounds the run while distinguishing exhaustion from prefix truncation. A genuine infinite stream can keep supplying values indefinitely, as it can in ordinary JavaScript rest binding.

## Language design criteria

| Criterion | Evidence and tradeoff |
| --- | --- |
| Usefulness and expressiveness | A narrower API may omit an old defaulted parameter, change a paired default, add selector cases, or use an inherited method to implement an interface. Reachable promises stay expressible without wrappers. An arbitrary overlapping binding program needs a usable observation. |
| Ergonomics and tooling | Show the selected method, the old winning signature, and the actual operand. For a false guard the old default has no value. A publication diagnostic can identify the witness label or type binding. A receiver-specific interface error can identify the claiming class. |
| Correctness and safety | Blanket omission loses true promises. Checking every selector rejects valid results. Eagerly calling a generic gate can execute unrelated code. Identifying the winner, the receiver and the actual intrinsic addresses distinct failures. Iterator state and temporal dead zones are observable parts of a binding. |
| ECMAScript compatibility and adoption | Saved methods, ordinary receiver lookup, argument evaluation, suspension, key evaluation and iterator close retain their semantics. Programs previously receiving an unchecked 4 can now throw. A statically established declaration conflict can prevent a module body from starting. |
| Coherence and composition | Direct and opaque registration orders enforce the same promise. Ordinary overload ambiguity and specialization ambiguity have different existing meanings. Root and subclass interface claims remain distinct through a borrowed function. Module re-exports and suspended completion retain declaring environments. |
| Prior art and limits | ECMAScript supplies ordinary binding and cleanup. C++ associates defaults with the static declaration at a virtual call, which an erased JavaScript function need not have. Rust function parameters give a comparator for explicit arguments and patterns. They do not choose a default for a displaced JavaScript method. |
| Production performance and resources | Index placements by occurrence. Rank only relevant older groups. Declaration checks may compare multiple routes and arm pairs. An unpaired default is evaluated at most once per winner and invocation. Finite-prefix retention scales with demanded positions. Whole-rest retention takes space proportional to the collected suffix and may be unbounded. |
| Specification, evolution and other consequences | Phase, effect traces, binding identity and atomic publication are testable independently. A coverage proof can admit more overlapping patterns if it proves the same key, input, getter count and cleanup schedule. A claimed optimization must preserve all of those observations. |

ECMAScript defines destructuring initialization, iterator close, and the function parameter environment. The C++ default-argument rules and Rust function-parameter grammar make the alternative calling conventions explicit. [ECMAScript destructuring](https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-destructuring-binding-patterns-runtime-semantics-bindinginitialization) · [ECMAScript function declaration instantiation](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-functiondeclarationinstantiation) · [C++ default arguments](https://eel.is/c++draft/dcl.fct.default) · [Rust function parameters](https://doc.rust-lang.org/reference/items/functions.html#function-parameters)
