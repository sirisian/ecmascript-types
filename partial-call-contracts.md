# Guarded and generic overloads on partial classes

A plugin can add a base overload after a consumer has saved a derived method. Two different things can already have been promised. A saved method accepts an ordinary call through its effective overload set. Applying type arguments to that method selects a particular generic declaration. Both promises matter across module boundaries.

## Three distinguishing programs

Suppose a derived method accepts every `Animal` and returns a number. A partial adds a base method taking a `Dog` and returning a string, guarded by `where dog.ok`. The program can save the original method as a numeric callback. If the inherited `Dog` arm wins, its written result breaks that callback's contract. Reject the combination as soon as its declarations and family are established. Evaluating a dog's getter during registration would require picking a particular dog and would say nothing about another dog. Changing the result to a number permits registration. A subsequent call with a dog whose getter returns false reads it once and throws before either body. A call with an ordinary animal enters the derived body.

A result predicate has a different observation point. In the replay, a base string arm returns an erased variable under `where return > 0`. Its first call enters the body and throws after obtaining zero. A second call after assigning four returns four. A boolean call reaches the derived arm. The body trace is `BBD` in either load order.

```js
class Base {}
class Derived extends Base {
  n<T: type>(value: T): T { return value; }
}
const d: any = new Derived();
const f = d.n;
const text = f.<string>;

partial class Base {
  n(value: string): string { return "base"; }
}

f.call(d, "v");          // "base"
d.n.<string>("v");       // "v"
text.call(d, "v");       // "v"
text === f.<string>;    // true
```

Both bodies above satisfy the ordinary string result. Only the generic body accepts an explicit type argument. The application retains its declaring environment and receives `this` at invocation. In a second program the selected generic body makes an ordinary recursive call with a string. It reaches the base string body exactly once. An implementation that disables dispatch throughout the generic body loses that call. Putting the generic on the base or making both arms static preserves the same distinction. Two applicable generic declarations can compete at a call after binding their type arguments. A stored application with both declarations still viable is ambiguous. A named type argument identifying one owner resolves that ambiguity.

For conversion, give the derived method parameters `(Animal, Target)` and result `number`. Let a constructor convert `Input` directly to `Target`. The base partial adds `(Dog, Input)`. On an ordinary animal and an input the wider method can return a number after one conversion. On a dog and the same input the narrower arm can receive both arguments directly. A string result breaks the wider promise. With the plugin loaded last, its registration throws before publishing any method. An explicit subsequent call through the saved method still converts once and returns seven. With the plugin first, the derived class fails admission and the base remains published. The replay repeats this with a source operator and a destination inbound operator. A compatible result of eight wins with zero conversions.

## When the evidence exists

| Obligation | Earliest evidence | Observable result |
| --- | --- | --- |
| Retained signatures and return compatibility | Ordered declarations with a stable target, or the actual class or partial registration | Reject an incompatible result before the first possible invocation. A failed late registration leaves the earlier method callable. |
| Direct method inference | A fixed, required by-value call domain establishes the ordinary type bindings for each candidate | Compare the independently instantiated results. A concrete string arm can invalidate a method promising a number at every type argument. |
| Explicit generic identity | The effective generic declarations and the written type arguments, followed by value arguments when a call needs them | A nongeneric arm cannot consume the type arguments. Named inputs retain source evaluation order. A stored specialization retains its selected declaration. |
| Ordinary conversion eligibility | Completed, identified classes and a direct, usable registered constructor or operator | A comparison can establish a result conflict without constructing an instance. An ambiguous inner conversion or a two-step path supplies no successful wider return. |
| Entry, result and conversion effects | The selected invocation and its actual receiver, arguments and result | Convert a selected argument once, then check the relevant contract. A failure propagates. Losing arms run zero bodies and conversions. |

A partial-class selector decides which receiving class application gets members. A specialized callable case has its own applicability rules. An ordinary parameter or result predicate describes the selected call. Treating all three spellings of `where` as invocation fallbacks would change which body runs and when an effectful getter fires.

## Alternatives against the design criteria

| Criterion | Validate settled facts and bind explicit owners | Freeze or mask guarded and generic overloads | Try candidates or validate only at invocation |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin can add a guarded narrow arm, a callback can keep its numeric result, and a caller can retain a generic operation. | The programmer must rebuild subclasses or forward the plugin method under another name. | Dynamic predicates can distinguish arbitrary cases, but routine contract failure can invoke an unrelated implementation. |
| Ergonomics and tooling | A known conflict points to the declarations. Signature help can expose ordinary calls and eligible explicit applications. A named type argument can select between owners. | A source reordering silently changes callability, including for already-bound callbacks. | Discovering an incompatible plugin can require the first customer call with a particular subtype. Counts of attempted calls become part of debugging. |
| Correctness and safety | Independent bindings, return covariance and class identity protect the earlier result. Only the selected boundary can perform a conversion. | Masks avoid some combinations but leave a different set of callable declarations when the base was loaded earlier. | A trial can spend a resource or throw before a better candidate runs. Delayed checking can expose a callable with a known false result promise. |
| ECMAScript compatibility and adoption | Receivers, once-only argument evaluation, exceptions and saved function identity retain their usual meaning. Explicit application gives adopters a stable body when an ordinary overload set grows. | Existing extracted calls work only in the order in which their client was tested. | Catching an exception and trying another body changes the meaning of JavaScript effects. An explicit conversion or explicit branch can already express intended recovery. |
| Coherence and composition | Reversing plugin and consumer order changes which declaration fails admission, while preserving the valid earlier publication. Distinct activations providing the same spelling remain independent. | Two independent module entry sequences can make the same plugin appear compatible with different clients. | Different values, getters or environments choose different failure phases for the same already-established signature conflict. |
| Prior art and its limits | Rust checks overlapping implementation commitments. C++ orders constraints using restricted structural evidence. JavaScript supplies the call and receiver semantics. None determines the timing of an open partial class in this proposal. | Fixed class membership is straightforward in closed languages. A JavaScript import or callback read does not seal a class hierarchy. | JavaScript authors can write ordered trial calls themselves. That is an observable control-flow choice, and general predicate implication is a much stronger problem than structural ordering. |
| Production performance and resources | An engine can cache declaration evidence per affected class, side and key. One eligible generic owner requires no value ranking. Several owners need binding, placement and ranking. | Immutable sets are cheap, at the cost of duplicated wrappers and subclasses for applications using plugins. | Every ambiguous or failed call may re-evaluate expensive conversion code, inspect values, allocate specimens or retry. |
| Specification and evolution | The existing overload, callable specialization and ordinary conversion rules determine the three phases. An independently tested change can extend the available evidence for another predicate or conversion form. | A second lookup policy would need rules for saved, fresh, bound and reflected methods. | Specifying trial order and rollback would make ordinary exceptions, user code and external effects part of overload selection. |

Rust's overlap rule illustrates the value of refusing conflicting declarations. C++ constraint subsumption illustrates the limits of reasoning from an arbitrary expression. Neither precedent grants permission to execute user code to prove compatibility. ECMAScript's call operation gives the selected function its receiver and evaluated arguments. [Rust Reference, implementation coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence) · [C++ draft, partial ordering by constraints](https://eel.is/c++draft/temp.constr.order) · [ECMAScript, EvaluateCall](https://tc39.es/ecma262/#sec-evaluatecall)

## Boundaries and follow-up evidence

The registration proof for generic results covers direct ordinary type inference on a closed fixed input list. A boolean literal or strict identity test between known Type Objects can establish or exclude the witness without running the predicate. An independently callable filter can still exclude an otherwise plausible binding. A losing structural parameter that would require reading a getter cannot establish a conversion during registration. In the structural control, both registration and the exact winning call leave the getter counter at zero. Two class factories with identically spelled inputs and targets also remain distinguishable. An explicit call using the actually declared converting pair still runs its constructor once.

The two type-filter controls differ only in the second argument to `Reflect.isAssignable(T, string)` or `Reflect.isAssignable(T, boolean)`. With a string-specific competing arm, the first filter admits a conflicting string binding and the second excludes it. The reviewed reference engine still installs both. It can already distinguish the analogous pair written using `T === string` and `T !== string`. A general solution must establish the identity and applicability of a called predicate in its declaring context or enforce the outstanding obligation at a later point. Treating the two results as interchangeable would either break a promise or reject a productive program.

An equal-input override raises a separate obligation. In a dynamic class factory, a clause-free `n(uint8)` returning one can override a late base method stating `where return > 1`. The current engine still returns one. A child that strengthens an unrestricted base precondition is also admitted in this dynamic case. The existing equal-input contract rule requires retaining the actual declaring activation of an inherited clause and checking a stated override against it. A shared syntax node is insufficient when two factory evaluations capture different values. Keep these cases open alongside conditional or dependent method-generic result obligations whose applicability requires additional evidence. A solution for them must distinguish the two factories, preserve receiver and result timing, and work in either publication order.

The engineering tradeoff follows from the call semantics. More work at publication is justified for evidence already available without user effects. Reconsider the boundary if a pure, declaration-identity-preserving rule establishes an additional conversion or applicability relation. The replay and module traces provide distinguishing positive and negative cases for such an extension.


## Interpreter measurements

The scale control makes 1, 4 or 16 subclasses, saves each method, registers one base overload, and makes one stored explicit call and one ordinary call per subclass. In the pulled engine both calls enter the generic body. In the reviewed engine each declaration runs once per subclass. At 16 descendants the counts change from 32 generic and zero base calls to 16 of each. The review file records the timing samples' medians. Each measures a fresh realm's whole Script, including parsing and checking. These samples demonstrate scaling of the observable work and do not isolate registration latency or production-engine throughput.
