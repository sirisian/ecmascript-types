# Result promises on displaced overloads

A plugin that adds a faster method for dogs should be able to reuse a reader's existing result guarantee. A client calling the reader with a dog could already rely on that guarantee. The same implementation can also expose a new named call with its own result.

```js
class Animal {}
class Dog extends Animal {}
class Reader {
  read(base: Animal): number where return > 3 { return 5; }
}
class PetReader extends Reader {}
const reader = new PetReader();
const original = reader.read;

partial class PetReader {
  read(pet: Dog): number { return 2; }
}
```

| Call | Body | Outcome |
| --- | --- | --- |
| `reader.read(new Dog())` | New dog overload | Throws `TypeError` on completion. The base accepted this positional call and promised a result above 3. |
| `reader.read(pet: new Dog())` | New dog overload | Returns 2. Only the new declaration accepts the label. |
| `reader.read(base: new Dog())` | Base overload | Returns 5. The old label still selects the base body. |
| `original.call(reader, new Dog())` | Saved base method | Returns 5. The saved function still has the base's overload set. |

A shared label acts like the positional call when both declarations admit it. The same distinctions apply to static methods. A caller can fix an invalid result in the selected body or choose a deliberately introduced API that states its own guarantee. A type assertion on the receiver cannot rescue a result that violates the inherited promise.

## Which declaration supplies a promise

Resolve each inherited method group on the supplied argument occurrences and names, using the call's result context. A group contributes the effective promise of its unique winner. A group that would have failed to resolve the call contributes none. A less specific viable declaration in the same group does not acquire a result check merely because it could bind the values. A more distant ancestor can have its own independently usable view. This includes a base whose every signature an intermediate class redeclares when that intermediate also adds a competing overload. Exact overrides keep their established contract relationships.

For one required by-value class parameter, a narrower selected parameter gives the old clause a live binding of the required type. A reassignment in the body is visible at the result check. The clause retains its declaring captures, private environment, home and application. The implementation obtains applicable readings once for the activation, runs the selected body, and checks those readings on normal completion, fulfillment, or final iterator return. Reentrant and overlapping invocations can owe different promises. An exception from the body takes its ordinary path. No second call to the base or second argument conversion is needed.

An entry condition is an admission question. If the sole base declaration accepts every animal and the sole replacement winner for an exact dog requires `dog.ok`, the positional dog call exposes the incompatibility even when the parameter labels differ. A known partial diagnoses the unestablished contract during checking. An opaque registration with an established conflict throws before installing either the method or another member. The comparison uses declaration evidence and does not read `dog.ok` during registration. Equivalent entries over renamed parameters can pass on an evaluated target. Several competing old declarations require a proof of which one previously admitted the call.

## Alternatives and design criteria

| Criterion | Promise of the previous winner | Apply every viable base promise | Reject every overlap that carries a predicate | Require a distinct name or explicit base view |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin can specialize an existing positional call and add a named entry to the same implementation. | A losing alternative can rule out a result the old method actually allowed. | A compatible implementation needs a different API as soon as its base states a refinement. | A separate method can document a distinct contract. Existing clients cannot acquire the specialization transparently. |
| Ergonomics and tools | Signature help can show accepted labels and name the old declaration responsible for a positional promise. A result failure belongs at completion. | Explaining a failure requires showing even the candidates that lost. | A declaration error is local, including for an implementation that always meets the old guarantee. | Completion can list separate names, but names and wrappers spread through consumers. |
| Correctness and safety | Earlier successful calls keep their result. A new-only call and a formerly ambiguous view add no borrowed obligation. Admission is checked separately. | Extra checks can run observable getters and reject formerly valid results. | Sound when the prohibition also applies to separately obtained constructors, at the cost of valid programs. | A base reference can retain its contract, but ordinary dynamic lookup through the same receiver still needs a rule. |
| ECMAScript compatibility and adoption | Saved functions, ordinary receiver binding, abrupt completion and timing of user code remain observable. Predicates add a completion check on affected typed calls. | Additional predicate effects become visible even when ordinary ranking and the selected body stay the same. | Adding a result annotation to a library can prevent a working plugin from registering. | Library authors can adopt separate names today. Changing a published method name or call convention imposes migration work. |
| Coherence and composition | Dispatch uses the ordinary rules for names, specificity, result context and ambiguity. Equal overrides and inherited interfaces supply their existing effective results. | Viability and actual selection would supply different sets of semantic obligations at the same call. | The outcome of extending a subtype would depend on whether an otherwise equivalent base result was written as a predicate. | Making safety depend on the static view needs an explicit boundary for reflection, erased calls and extracted functions. |
| Prior art and fit | Ada's class-wide postconditions support retaining a dispatching operation's guarantee. ECMAScript overloads additionally need an old winning call and its labels. | Ada accumulates applicable class-wide promises. Mere overload viability does not establish that relationship between two independent methods. | Rust selects a method from receiver candidates and diagnoses ambiguity. That supports a clear winner, but supplies no general ban on an ECMAScript partial with contracts. | Rust's explicit method disambiguation can identify an intended operation. Requiring it here would also change unambiguous calls. |
| Production performance and resources | Share evaluated arguments and candidate admission. Re-rank applicable inherited groups and retain the distinct result readings through completion. Proven stable views could cache this routing. | Simpler selection can cost more observable predicate work and hold unrelated captures through suspension. | Publication does the work once. A conservative proof can keep a valid hot path from being expressed. | Wrappers can avoid historical ranking but introduce another callable and sometimes another property lookup. |
| Specification and evolution | The selection rule also discriminates named, omitted and reordered calls. Additional binding shapes need an explicit correspondence between formal and occurrence. | A new losing overload can silently change an existing call's behavior and introduce effects. | Extending support piecemeal changes which declarations load. All registration paths must agree on each exclusion. | A new way of selecting a base view would need rules for `super`, borrowed functions, modules and erased callers. |

Ada specifies class-wide preconditions and postconditions for dispatching operations. Rust describes receiver candidate search and explicit disambiguation. ECMAScript bound functions retain their wrapped function and receiver. Carrying a result obligation on the invocation preserves that behavior for saved and borrowed calls. Late partials and named arguments determine which overload supplies the extra promise. [Ada Reference Manual section 6.1.1](https://www.adaic.org/resources/add_content/standards/22rm/html/RM-6-1-1.html) | [Rust Reference, method-call expressions](https://doc.rust-lang.org/reference/expressions/method-call-expr.html) | [ECMAScript bound functions](https://tc39.es/ecma262/#sec-bound-function-exotic-objects)

## Evidence and implementation boundary

The one-parameter rule established here handles a required simple by-value class binding and a strictly narrower selected type, including predicates inherited through an equal-signature class override or an implemented interface. In distinct ordinary overload groups the source checker currently establishes result-only composition when the relevant class parameter and result types are known. More elaborate combinations can still reach a conservative diagnostic. The isolated entry comparison uses a concrete narrower class and the existing predicate implication proof. A static diagnostic can precede evaluation, while a factory target can make the same error observable at registration.

In the replay, two positional and subclass-only named calls per repetition evaluated two arguments and entered two selected bodies. At 1, 4 and 16 repetitions the inherited getter ran 1, 4 and 16 times, respectively. The losing base body ran zero times. Reusing a bound method or calling through `Reflect.apply` preserves the same rule. A conversion to a dog that the old animal overload would not have accepted can run once and supply a new call. In a base group whose two widening candidates tie without a result context, requiring the narrower written result selects one old promise. The returning body produces an object with `level === 2` without that context and fails the promise with it. In async, generator and async-generator examples, two overlapping calls to the same body owe different results.

Declaration checking compares the established signatures on the same key. The isolated entry proof uses the two class parameter types and the existing predicate implication test. Ordinary untyped function calls do not acquire a dispatch history. A merged typed method discovers its ancestor views on lookup and call without adding a JavaScript property to the receiver. Candidate admission is shared within a dispatch. A deep hierarchy may still require ranking several ancestor views, and hidden equal-parameter declarations can contribute candidates to an earlier view. A production cache would need stable method identities, effective contract revisions, argument placement and contextual results. Getter and body counts measure observable effects. They do not establish a bound on production dispatch time.

The two-parameter counterexample now has a call-specific correspondence. With a base promise of `return > x.limit`, a derived method that switches the labels of its two class parameters must sometimes read its first binding and sometimes its second. The positional and labeled pairs, observable conversions, repeated getters, and the remaining case of an omitted base default are worked through in [Argument correspondence in displaced results](overload-argument-correspondence.md). Larger entry groups, abstract inputs and method specializations still require independent coverage arguments.
