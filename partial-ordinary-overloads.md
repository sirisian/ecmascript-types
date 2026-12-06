# Ordinary overloads added by a partial class

A plugin can extend a reader with a string input while clients continue to use its inherited numeric method. The subclass acquires its first own descriptor. Which body runs depends on the ordinary arguments to that method.

```js
class Reader {
  read(n: number): number { return n + 4; }
}
class TextReader extends Reader {}
const reader = new TextReader();
const saved = reader.read;

partial class TextReader {
  read(s: string): string { return s + "!"; }
}

reader.read(n: 2);       // 6
reader.read(s: "q");     // "q!"
saved.call(reader, 1);  // 5
```

A snapshot of the numeric method still points to the numeric implementation. If a descendant already owns a method that participates in ordinary overload inheritance, a saved reference to that descendant method continues to resolve through its actual home. These are different functions. The same distinction holds for static methods on constructors.

## Alternatives and design criteria

| Criterion | Reject the inherited name | Replace the whole callable set | Compose the ordinary declarations |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A plugin needs a new name or a wrapper even for string input. | Existing numeric clients lose their declared operation. | The example supports both calls. A partial with two arms can override an exact numeric signature, call `super`, add a string signature and retain an inherited boolean arm. |
| Ergonomics and tooling | Reports a duplicate on an empty subclass. | Signature help drops inherited parameters as soon as a plugin loads. | Show the retained and own overloads with their own names and results. A misspelled label on a stable target is a call error. A second own partial for the key is a genuine duplicate. |
| Correctness and safety | Preserves the original call by rejecting useful compatible programs. | A base-typed caller can receive an incompatible value. | Apply ordinary ranking before body entry. Diagnose ambiguity on omission and check the result in either direction when more than one arm accepts an input. A change of winner with dependent obligations needs a proof for its call domain. |
| ECMAScript compatibility and adoption | Makes the legality of an extension depend on whether the checker knows the superclass. | Matches ordinary descriptor replacement but discards the typed class's overload behavior. | Preserve ordinary lookup, the actual home for `super`, saved identities and the selected body's effects. Untyped callers of the new callable get ordinary overload resolution. A call that supplied surplus arguments to a lone body can fail when the name becomes overloaded. Pass the declared argument list or keep the original function if that behavior is required. |
| Coherence and composition | A directly declared class and an equivalent factory can disagree. | Separate module load order can silently remove an arm. | Use the same composition as a class-body declaration on either side. Judge each generic application and publish all members together. A failed registration leaves previous functions and sibling applications intact. |
| Prior art and its limits | Rust restricts where inherent implementations may be declared. That ownership rule would prevent these third-party extensions. | ECMAScript prototype lookup explains why a saved base function survives a new own descriptor. It supplies no typed overload ranking. | TypeScript exposes several call signatures for one implementation. Here different bodies execute. Rust reports ambiguous method lookup, while this proposal must also define when newly registered code first meets an existing runtime group. |
| Production performance and resources | A key lookup decides the declaration. | Replacing the descriptor alone is cheap but invalidates previously typed consumers. | Check only the participating key and side. With A own and B inherited arms, the direct comparison considers at most A x B pairs, plus the cost of testing each pair. The shape keeps references to surviving signatures. No new dispatcher is allocated on each call by this change. Existing method dispatch, family registration and cache invalidation still apply. |
| Specification and evolution | Makes a flattened checker shape observable. | Requires a separate rule for identical source written directly in a class. | Define membership by resolved parameter types, dispatch by ordinary call binding and ranking, and publication by actual ownership. Source-known conflicts are early. An opaque registration checks before publication. Separate compilation can defer the meeting of two declarations. |

ECMAScript specifies the prototype search and the receiver of an ordinary property read. TypeScript documents its public overload signatures and single implementation. Rust requires the defining crate for an inherent implementation and describes errors for multiple remaining method candidates. [ECMAScript OrdinaryGet](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget) | [TypeScript function overloads](https://www.typescriptlang.org/docs/handbook/2/functions.html#function-overloads) | [Rust inherent implementations](https://doc.rust-lang.org/reference/items/implementations.html#inherent-implementations) | [Rust method calls](https://doc.rust-lang.org/reference/expressions/method-call-expr.html)

## Evidence and boundaries

| Change to the example | Observation in the reference engine |
| --- | --- |
| Add a boolean arm in the base and also override numeric in the partial | Numeric calls can reach the base exactly once through `super`. The inherited boolean and new string calls reach their respective bodies. |
| Save the base function and also save a descendant's own ordinary method before registration | The base function keeps its original arguments. The descendant function keeps its identity and reaches the new string arm. A named call, `.call`, `.apply` and a bound method preserve ordinary dispatch. |
| Add an incompatible result on the more specific nominal arm, then swap which class owns it | Both directions fail. The known declaration reports an inherited-contract error. An opaque registration throws before installing its marker. |
| Give each arm a different optional parameter and the same string result | An omitted argument makes the pair ambiguous. A known target reports an overload declaration error and an opaque target rejects registration. |
| Form a matching generic application which already declares the key | If it already exists, registration fails on all matching applications. If it forms afterward, that application fails at formation. A previously formed compatible application keeps its successful registration. |
| Preserve an immutable constructor alias before the partial | Invalid static inputs and labels on this alias fail during checking. On a mutable constructor binding the current checker can lose its origin across registration on a subclass and defer the identical failure. |
| Use several overloads with the same method name instead of many independent names | Composition compares the arms for that single key. The saved resource replay separately varies the number of keys, how many receive an addition, and how many times each group is called. Its timings include checking and execution in fresh interpreter realms. They are not production inline-cache timings. |

The engine composes concrete, nongeneric ordinary method signatures with established parameter and result types. An ordinary method on a generic class can qualify once its class arguments are bound. Multiple own declarations in the same partial participate together. Another partial cannot claim that own descriptor a second time. A getter or field containing a function keeps its original member kind.

The general language rule also has to preserve the obligations of the displaced callable on the arguments for which it previously won. Two counterexamples explain why a comparison of return types alone cannot decide every group.

* If the base accepts `Animal` and promises `return > 3`, a narrower `Dog` arm that produces 2 can break a base caller's promise. Through the factory path the current engine returns 2. The direct checker keeps this group outside the new acceptance and reports an inherited-contract diagnostic.
* If the base accepts every `Animal` and a new `Dog` arm requires `x.ok`, an opaque factory can publish the extension and subsequently refuse a dog that the base admitted. Compare a positional call with a call using a label available on only one arm before choosing which entry to forward.

The conservative implementation also leaves open combinations involving reference and rest arguments, unknown parameter or result types, narrowing contracts and competing specialized cases. Equal-parameter single-method overrides continue to use their existing entry, reference and result checks. For broader composition, determine which old callable actually won and how its formals were bound. Preserve that call's applicable promises without re-running a getter, a default, an argument conversion or a losing body. This criterion also distinguishes a prior successful call through untyped JavaScript from a call admitted by a published typed signature.
