# Numeric arguments in inferred overloads

A library can offer a compact integer entry point and a generic entry point that accepts the caller’s numeric type. The distinction that determines overload selection is whether this argument occurrence can still construct a value in a written numeric context. Once evaluation has produced a value, its domain and payload are the available evidence.

```js
function pick<T: type>(v: T): string { return "generic " + String(T) + " " + String(v); }
function pick(v: uint64): string { return "uint64 " + String(v); }

const f: any = pick;
pick(9007199254740993);             // uint64 9007199254740993
f(9007199254740993);                // generic number 9007199254740992
f((9007199254740993 := uint64));    // uint64 9007199254740993
```

At the first call, the written integer target can use the source digits. The direct parameter can default the occurrence to Number. Both have the literal rank here, so the written concrete parameter wins on specificity. At the second call, ECMAScript has already produced a Number. The generic receives an exact Number match and the concrete overload would need numeric adaptation. At the third call the uint64 value is already constructed. Both receive its exact domain and the concrete parameter wins.

The same distinction applies to a smaller number. With a uint8 overload, a visible call with the eligible constant expression `2 + 1` takes uint8. A variable declared `number`, an immutable alias of that variable, a getter yielding Number, and a function returning Number all take the generic path in this pair. For a source value outside uint8, such as `256`, the generic overload accepts Number. A contextual result can also change which candidates are viable. When the generic returns `T` and the uint8 overload returns an unrelated class, a Number destination for `pick(3)` selects the generic and the class destination selects the concrete overload. A shared direct default contributes no concrete numeric preference. At another position accepting uint8 in one candidate and float32 in the other, the existing literal ranking still selects float32 for `1`.

## When an inferred result becomes a public promise

```js
class Animal {}
class Dog extends Animal {}
class Good {}
class Other {}

function route<T: type>(x: Animal, a: T, b: uint8): Good { return new Good(); }
function route<U: type>(x: Dog, a: uint8, b: U): Other { return new Other(); }
```

Take two values already constructed as uint8. Both candidates can infer uint8 in their direct positions without reading source text or converting either value. On the pulled engine, Animal selected the first declaration and Dog selected the second, even through a caller that knew only Animal. That caller’s written Good result was false. The same counterexample works with ordinary Number in place of uint8. Reject the declaration before entering a Script or any module body. Returning a subtype of Good from the Dog overload permits both calls.

The declaration check needs an inhabited domain and two confirmed winners. It can use ordinary Number, bigint, legal fixed-width integers, binary and decimal floating-point values, representable rational types, and complex types with a Number or binary-float component. A direct ordinary type parameter preserves each established domain. Repeated occurrences join their supplied types. For example, uint8 and Number can infer a union that admits either as a result. If the Dog overload loses on both calls, this pair of calls creates no result obligation. A required `never` or `rational.<1>` slot supplies no witness. A rational needs a positive denominator, and the signed one-bit integer admits only −1 and 0. Width two admits zero as 0/1. A union of empty types is empty, and so is an intersection with a known empty component. An unresolved type or a candidate requiring other inference needs its own evidence.

## Calls that separate source construction, checked values and erased values

Consider a wider overload taking `(Animal, T, T)` and a narrower overload taking `(Dog, uint8, string)`. Both bodies report which overload ran. An eligible literal can improve the concrete candidate. A checked Number keeps its existing domain, and the generic infers `number | string`. With an erased callee, the evaluated Number can compete at the ordinary intrinsic checked boundary.

| Arguments after the Dog receiver | Selected body | Reason |
| --- | --- | --- |
| Visible call with `3, "s"` | Dog | The written uint8 destination admits the literal. |
| Visible call with a variable declared Number or `(3 := number)`, then `"s"` | Animal | The checked Number keeps its domain. This also holds when the caller sees Animal. |
| Erased call with Number 3 and `"s"` | Dog | The evaluated magnitude fits uint8, and the repeated generic’s two matches widen to a union. |
| Erased call with Number 256 and `"s"` | Animal | The concrete candidate cannot receive 256. |

A fit check uses the intrinsic boundary’s own range. A Number of 0.125 fits rational8 as 1/8. The evaluated Number for 0.1 has reduced denominator 36028797018963968 and exceeds that bound. A finite value that overflows float16, decimal32, or a complex64 real component likewise cannot select that scalar candidate. An erased call to the sole concrete function still reports its boundary error. The existing separate rule for entering a numeric union through an evaluated Number uses its fixed-width integer and binary-float members.

For checked redispatch, retain the receiving occurrence through named arguments, spread and specialized method groups. For example, let a visible method receive `(Animal, uint8 | 1)` and a subclass add `(Dog, float32)`. A call through the wider method with a Dog and `1` reaches the wider body with Number 1. The erased call can reach the float32 body. Optional and defaulted parameters, a rest collecting Number values, and two rests separated by a class and a numeric parameter preserve the checked Number. A custom iterator’s actual yielded value determines singleton membership. Taking an ordinary Number as evidence preserves its exact match against `number` and its weaker match against `number | string`. A getter, comma prefix and iterator keep their original evaluation order and count.

## Alternatives against the design criteria

| Criterion | Source construction and established-domain inference | Give the generic an exact Number match at every call | Favor concrete numeric conversions wherever possible |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A library can offer a compact representation and a generic fallback. Explicit construction carries a wide integer through an erased API. | A new unconstrained generic captures visible literals previously accepted by the written integer. Callers must annotate literals to recover the compact path. | Numeric annotations on variables and generic fallbacks lose force. A representable value can silently take a different representation or enter an unexpected body. |
| Ergonomics and tooling | Signature help can show the source target, the inferred default, the selected result, and which range excluded a candidate. Explicit construction communicates a required representation. | A single default is easy to explain. Predicting the fate of exact source digits requires noticing a new generic declaration. | Knowing a numeric value or its effects can become necessary to predict a call even when its declared type is visible. |
| Correctness and safety | Compare each candidate’s own result. Require two actual winning calls for a result obligation. Pure intrinsic range checks prevent a losing conversion from throwing. References retain their independent storage rules. | A universal exact rank misclassifies a contextual construction choice as existing value identity. A literal beyond binary64 precision can reach the wrong body already rounded. | Reusing source digits after erasure cannot recover them. Trying conversions by execution could also expose losing exceptions, mutations and allocations. |
| ECMAScript compatibility and adoption | Untyped evaluation keeps its usual Number and BigInt behavior. Arguments run once. Code relying on an unintended concrete winner can request that destination explicitly. | Visible typed calls lose useful behavior already pinned by the proposal’s literal-ranking tests. Erased Number calls are predictable. | Preferring an applicable intrinsic at an erased call is compatible with some existing calls. Extending priority to every concrete target can displace an exact ordinary Number receiver. |
| Coherence and composition | Uses the same source eligibility as parameter construction and preserves established domains through named calls, inheritance, specialization and module imports. Repeated generic arguments expose real rank differences. | Visible and erased syntax look more uniform, at the cost of a different outcome when the same literal meets a sole written target and when a generic is added. | An unrelated overload can change the treatment of already typed arguments. Replaying source across a module or callback would require provenance unavailable to ordinary JavaScript values. |
| Prior art and its limits | Rust contextually types unsuffixed literals. C# gives certain representable integral constant expressions implicit conversions. ECMAScript supplies Number evaluation. Fortress supplies the result obligation for multiple dispatch. Their combination here needs the proposal’s own ranking. | ECMAScript’s default numeric evaluation supports this rule after erasure. Rust’s integer fallback is i32 and C#’s conversions have different source and destination restrictions. | Conventional overload conversion systems can rank an applicable destination. They supply no evidence that this ECMAScript extension can repeat an evaluated expression or preserve unavailable digits. |
| Production performance and resources | Checking uses the finite pairs already considered. Dispatch can share each intrinsic scalar test per argument and candidate target. Exact rational and wide-integer checks depend on precision. Checked placement can be reused without tagging every JS Number. | Cheap to rank at the source. Its displaced concrete calls may need new explicit constructions. | Eagerly materializing candidate values incurs work proportional to viable destinations and can allocate wide numeric values that are discarded. A pure preflight avoids those effects. |
| Specification, evolution and other consequences | Specify source eligibility, value admission, ranking and early declaration failure separately. A compiler can cache static evidence and invalidate a method choice when the available group changes. Other inference and user conversions require further rules. | Deterministic, but changes a published overload preference whenever a generic is added. | Needs a coherent policy for distinct feasible destinations, failure timing and effects. Requiring an explicit cast for every ambiguous conversion is viable, though it does not resolve the incompatible result declaration. |

Primary definitions cover ECMAScript’s numeric literal evaluation, Rust’s unsuffixed literal inference, C#’s specific implicit constant conversions and Fortress’s Return Type Rule. [ECMAScript numeric literals](https://tc39.es/ecma262/#sec-literals-numeric-literals) · [Rust literal expressions](https://doc.rust-lang.org/reference/expressions/literal-expr.html) · [C# conversions](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/conversions#10211-implicit-constant-expression-conversions) · [Fortress modular multiple dispatch](https://people.mpi-sws.org/~skilpat/papers/multipoly.pdf)

## Evidence and limits

The 640 generated arrangements per revision cover ten established numeric domains, four declaration layouts, both class-argument positions, both declaration orders, checked and erased calls, and compatible and incompatible results. In the reviewed engine 240 incompatible declarations fail before entry, their 240 compatible counterparts reach both bodies, and 160 controls keep the wider body. On the pull 160 arrangements returned an unrelated result, 160 reached a compatible narrower result, and 320 stayed on the wider body. Sixteen three-module graphs exercise four imported numeric aliases in both declaration orders. The eight incompatible reviewed graphs fail before the first module body. The other eight evaluate all three modules. Eight broad and eight narrow calls with 1, 4, and 16 numeric tags evaluate 32, 80, and 272 argument expressions respectively on both revisions. These are observable counts. Production allocation, cache behavior and latency remain unmeasured.

The rule would need revision if an admitted witness cannot reach its predicted bodies, an ineligible source regains lost digits, a losing candidate can change the winner without a stronger match, or an argument runs twice. Competing user-defined conversions remain open. A single parameter of class Left can accept a Source through its constructor. On both the pull and the reviewed engine, adding an unrelated boolean overload makes the same call report no match. Giving a second destination its own Source constructor also reports no match, with neither constructor entered on an erased call. Explicitly constructing Left enters its constructor and the selected body once. The next comparison must separate discovering a viable conversion from performing the winning one.
