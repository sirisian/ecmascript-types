# Declared class conversions in overload selection

A function with one `Path` parameter can accept a `FileName` when `Path` declares a converting constructor for it. Adding a boolean overload should preserve that call. Adding a second destination with an equally good conversion raises a different question. Which conversion did the caller intend? The answer matters when constructors allocate, throw or change the arguments to the same call.

```js
class FileName {}
class Path { constructor(name: FileName) {} }
class URLPath { constructor(name: FileName) {} }

function open(path: Path): string { return "path"; }
function open(flag: boolean): string { return "flag"; }

const dispatch: any = open;
open(new FileName());              // "path"
dispatch(new FileName());          // "path"
```

Adding `open(path: URLPath): string` makes both calls ambiguous. A checked call reports `rt-ambiguous-call` before the script body. The erased call throws a TypeError during execution. Neither constructor runs. Writing `open(new Path(name))` communicates the intended destination. An overload receiving `FileName` directly wins over conversion. An unconstrained direct generic can also receive the existing value. A fully unannotated fallback loses to a single applicable declared conversion.

## Which operations can run

For a by-value class parameter, determine whether the declaration and ordinary class membership establish a direct conversion. A one-parameter constructor, a source instance's parameterless conversion, and the destination's one-parameter inbound conversion use the proposal's existing order for that destination. Source lookup uses the nearest declaring class for the requested target. A source operator for one target and a constructor for a different target both give the outer argument the same conversion rank. Ordinary specificity, other arguments and a contextual written result can still decide the call.

Two source operators at the same declaring class can make one destination ambiguous. An exact competing overload still wins cleanly. If the ambiguous destination wins, a checked call diagnoses the conversion before entry and an erased call throws during binding. A single nearer source operator for that destination shadows the inherited pair. A constructor taking an unrelated class is inapplicable even when it appears first. With no applicable constructor, a suitable inbound operator can win. A source that would need two declared conversions to reach a destination cannot enter the outer overload on that basis. The pulled engine sometimes ran both constructors at a sole erased boundary. Write both constructions explicitly when both operations are intended.

Argument expressions and spread iterators run in source order. Compare placements using the observed values and declaration evidence. A uniquely chosen signature binds parameters in their normal order. In the replay, `p(b: read("b"), a: read("a"))` records `baLRp`. The two reads precede the two selected conversions and the call body. A constructor that throws stops the call, including when an unannotated fallback exists. A constructor that removes the second argument's prototype produces `FTypeError`. Its first effect survives and neither the second constructor nor the fallback runs. An actual reference at a by-value parameter supplies its referent. A parameter requiring a reference keeps the original storage type and authority.

## The result promised to a wider caller

```js
class Animal {}
class Dog extends Animal {}
class Good {}
class Better extends Good {}
class Unrelated {}

function route(a: Animal, path: Path): Good { return new Good(); }
function route(a: Dog, file: FileName): Better { return new Better(); }

function use(a: Animal, f: FileName): Good { return route(a, f); }
```

With an Animal and a FileName, the first overload converts the second argument. With a Dog and the same FileName, the second overload receives both arguments directly. Its result must fit the wider caller's `Good` contract. Changing `Better` to `Unrelated` is a declaration error, including inside an unused function or an imported module. Moving the conversion to the Dog overload gives a different result. The Animal overload can keep winning both calls, so these two calls supply no reason to forbid unrelated written results.

For equally long, required, fixed by-value signatures, compare established inhabited inputs. Start with one signature's inputs and widen one class argument to each proper resolved ancestor in turn. Keep the other actual argument types fixed. Use the ordinary overload ranking on both argument lists. A wider result obligation requires a unique winner at each call and a usable, single conversion at every receiving position that needs one. An ambiguous conversion supplies no successful return to protect. Check both declaration orders. For directly inferred unconstrained type parameters, each arm gets its own bindings from the supplied arguments. A closed opposite parameter can supply evidence. For positions open on both sides, try boolean and then string at all those positions. Compare closed or directly bound written results after substitution. The inherited method comparison also needs to see the converting signature when receiver refinement can change the selected implementation.

## Alternatives against the design criteria

| Criterion | Admit a declared direct conversion, execute after selection | Require ordinary membership during overload selection | Run candidate conversions to test them | Require explicit user conversions |
| --- | --- | --- | --- | --- |
| Usefulness and expressiveness | A FileName works for the sole Path destination. The caller can name a preferred destination when two compete. | Adding an unrelated boolean signature can break a previously usable API. | Can discover effectful conversions, including ones whose success depends on a value. | Every FileName caller spells the construction, even with one destination. |
| Ergonomics and tooling | Signature help can show the source, destination, declaration and competing signatures. A selected constructor's exception belongs to that conversion. | A reader needs to know whether the function has other signatures to predict a simple call. | Predicting selection can require reading or running user code. | The operation and destination are visible at the call, with more noise at adapter-heavy boundaries. |
| Correctness and safety | Preserve reference identity, propagate selected failure and reject witnessed incompatible results before execution. | A rule confined to established members avoids speculative effects but leaves existing single and grouped calls inconsistent. | A losing constructor can mutate another argument or escape a reference. Exceptions cannot undo those effects. | Intent is explicit. Subclass dispatch still needs return-type checks when ordinary signatures overlap. |
| ECMAScript compatibility and adoption | Preserves single evaluation and existing argument side effects. Code relying on the old fallback, or on two implicit constructor calls after erasure, can request the intended operation explicitly. | Preserves the pulled behavior of overloaded functions, including its disagreement with a sole parameter. | Introducing an overload can introduce side effects or exceptions before any selected parameter binds. | Existing implicit conversions at ordinary typed boundaries would require migration under a uniform rule. |
| Coherence and composition | Builds on the conversion declarations and rank table. Named arguments, spreads, references, inferred type parameters and separately compiled modules retain their own rules. | A visible constructor declaration explains a sole call but ceases to explain the same argument after an unrelated overload is added. | Conversion order, declaration order and argument placement can change behavior after a refactor. | A uniform explicit policy composes well, but changes the proposal's existing assignment and parameter model. |
| Prior art and its limits | C# bounds a conversion to one user-defined operator. C++ distinguishes standard and user-defined conversion sequences. ECMAScript supplies argument evaluation order. | Rust's built-in coercion sites have a restricted set of conversions. Rust does not provide this proposal's runtime overloaded calls. | These models provide no precedent for discovering the winner by invoking arbitrary losing user code. | Rust's explicit From, Into and TryFrom operations give a coherent alternative. From carries an expectation of infallibility absent from these constructors. |
| Production performance and resources | The checker compares signature pairs and relevant ancestors. Dispatch can share a proof for each argument position and destination in one call. Only selected user operations allocate conversion results. | Cheap membership tests and fewer admitted candidates. Requiring callers to wrap values can move allocation before dispatch. | Allocation and user-code time can grow with the number of competing destinations, including on ambiguous calls. | No implicit conversion search. Constructing before dispatch commits the caller to that allocation or exception. |
| Specification, evolution and other consequences | Specify evidence, rank, error phase and execution separately. A future rule for applied classes must account for type arguments and invalidation across effects. | Simple for groups in isolation. Maintaining both behaviors requires a special rule for adding an overload. | Would need a portable choice of trial order and a policy for irreversible effects and errors. | A clear, portable redesign with a larger source compatibility cost and a different single-parameter language. |

Giving every constructor priority over every operator across different destinations would also break abstraction. Moving an adapter from a source operator to a destination constructor could change which unrelated API is called. The identity of the requested destination is the proper scope for precedence.

ECMAScript specifies the order of evaluating arguments and consuming spreads. C# permits at most one user-defined operator in a conversion. The C++ draft specifies when two user-defined sequences can be ordered, including a case involving the same conversion function. Rust distinguishes built-in coercions from its explicit conversion traits. Each precedent informs a separate part of this proposal. [ECMAScript ArgumentListEvaluation](https://tc39.es/ecma262/#sec-runtime-semantics-argumentlistevaluation) � [C# conversions, �10.5](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/conversions#105-user-defined-conversions) � [C++ conversion sequence ranking](https://eel.is/c++draft/over.ics.rank) � [Rust coercions](https://doc.rust-lang.org/reference/type-coercions.html) � [Rust From](https://doc.rust-lang.org/std/convert/trait.From.html)

## Evidence and remaining questions

For eight erased calls with one, four and sixteen arguments, both engines evaluated the arguments 8, 32 and 128 times, respectively. The pulled engine entered the fallback eight times at each width. The reviewed engine entered the typed body eight times and performed exactly 8, 32 and 128 selected conversions. These are interpreter operation counts. Production latency, allocations inside constructors, cache sizes and invalidation costs have not been measured. A production implementation can index declaration identity and destination. Caching across calls would also require guarding the ordinary prototype path and the active overload set. Plain JavaScript calls outside a typed overload set need no such search.

The replay exercises checked and erased calls, source and inbound operators, constructor precedence, competing destinations, result context, named and spread argument effects, references and module entry. It also preserves counterexamples for the next decision. A single parameter accepts an applied class on either side of a conversion. Adding a boolean overload still rejects each call. A declared interface parameter on the converting constructor has the same discrepancy. Establishing side-effect-free evidence for these cases, particularly when generic arguments differ or structural membership could read a property, remains open. A counterexample where ordinary class admission itself fires a trap, reruns an argument, or promises a result that a successful narrower call can violate would require revisiting this decision.
