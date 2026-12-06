# Scalar conversion to a class with a native superclass

A default derived constructor forwards arguments to its superclass when a program uses `new`. A scalar conversion to a participating class requires a route to that particular class. The checker diagnoses a missing route as soon as it can establish the operand, the class and the available declarations.

```js
class E extends Error {
  code: uint8 = 0;
}

function fromCode(v: uint8) {
  return E(v);                        // early type error
}
// Writing v := E gives the same diagnostic.
```

With the class declaration alone, `new E("message").message` returns `"message"`. Adding the invalid function prevents evaluation of the whole source. A program that wants both message construction and code conversion can give them separate declarations.

```js
class CodeError extends Error {
  code: uint8 = 0;
  operator CodeError(v: uint8) {
    const error = new CodeError();
    error.code = v;
    return error;
  }
}

const e = CodeError(7);
e.code;                               // 7
(e := CodeError) === e;               // true
new CodeError("message").message;     // "message"
```

## Which declarations count

| Evidence at the conversion | Consequence |
| --- | --- |
| The selected target declares a constructor with one non-rest parameter, including a defaulted parameter, or an inbound conversion operator | Preserve normal selection and argument checks. The declaration can reject a particular operand at its boundary. |
| Only the superclass has such a declaration | Its conversion produces the superclass. Default construction can still forward arguments when constructing the subclass. |
| A generic primary and a specialization declare different conversions | Use the body selected by the closed type arguments. Open arguments defer the decision. A type alias for the closed application names that same target. |
| A partial may contribute a conversion to the selected family | Consult registrations in effect at use. A call can fail, a partial can register, and a subsequent call through the same function can succeed. |
| An object already belongs to the target, or the operand is an object literal | Apply the existing membership or object-literal construction rules. A scalar proof supplies no judgment about these operations. |
| The source is erased, or the heritage, selected target or future provider is uncertain | Check at execution. The check can report an ordinary `TypeError` at the conversion. |

## Evidence and timing

The original control used an uncalled function and subclasses of `Error` and `TypeError`. Its body type-checked on the pulled engine, then threw if called. A plain typed class with no conversion rejected the same body during source checking. Declaring a converting constructor or an inbound operator on the subclass made both conversion spellings succeed.

A native name identifies a constructor only when its binding and data property establish the intrinsic at capture. A const alias can preserve a native value across a later assignment to `globalThis.Error`. A getter, Proxy, `with` lookup or earlier implicit conversion can change the value or run user code. A check must preserve those observations. A deferred use of a live class binding also needs evidence for its identity at that use. A block-local class or a captured family can supply evidence that a publicly reachable Script binding cannot.

Imports add two times at which evidence becomes available. A linked graph can establish the origin before evaluation, including through a re-export. A sibling evaluated first may already have changed the native binding. If the producer has run, the checker can instead read the retained family and its ordinary declarations. An exported conversion function or its private helper may run after a consumer installs a partial. An external callback can install one in the interval between two calls. Both cases need the live registration table.

## Design criteria

| Criterion | Reason for the decision |
| --- | --- |
| Usefulness and expressiveness | `new CodeError("message")` and `CodeError(7)` express two independently useful operations. An inbound operator permits both even when a constructor already has an established purpose. |
| Ergonomics and tooling | `E(v)`, `E?.(v)` when present, and `v := E` can report the same missing conversion. A diagnostic can name the operand and target even if the function containing the expression is never called. |
| Correctness and safety | A successful construction with one argument does not establish that an operand converts. Check the actual target family, respect erasure and defer across a possible installer. Checking never executes a getter, Proxy trap or conversion body. |
| ECMAScript compatibility and adoption | Existing JavaScript subclasses keep derived construction and native initialization. An ordinary, nonparticipating class keeps its existing class-call exception. Typed code can opt into scalar conversion on the derived class. |
| Coherence and composition | Apply the existing declared-conversion forms to a closed target. Membership, literal filling, overload selection and reference handling retain their separate rules. A parent operator producing a parent instance cannot satisfy a promise to produce a child instance. |
| Prior art and limits | ECMAScript specifies default derived construction and the separate message behavior of `Error`. C# lets a type declare a conversion to or from another type. Its declaration boundary is instructive here. A JavaScript partial that publishes an operator at execution also requires a rule for when that operator becomes visible. |
| Production performance and resources | The checker can cache the dependency order and inventories of potential providers. It can consult existing ordinary-class records without constructing an application. The execution-path conversion algorithm needs no added lookup. In runs of 1, 4, 16 and 64 successful conversions, each spelling evaluated the operand and entered the declared constructor exactly once per result. These counts measure observable work. |
| Specification, evolution and other consequences | Always deferring would move a reproducible error to the first invocation. Treating any inherited constructor as a conversion would give scalar input new meaning without a declaration and could produce surprising native initialization. Recognizing a built-in by spelling would misjudge shadowed or rebound values. A future inheritable conversion would need an explicit rule for producing the derived instance, as well as rules for overloads, specialization and partial registration. |

ECMAScript specifies the default derived constructor in ClassDefinitionEvaluation and message handling in the Error constructor. The C# reference describes declaration and invocation of its user-defined conversions. [ECMAScript class definition evaluation](https://tc39.es/ecma262/#sec-runtime-semantics-classdefinitionevaluation) · [ECMAScript Error constructor](https://tc39.es/ecma262/#sec-error-message) · [C# user-defined conversion operators](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/operators/user-defined-conversion-operators)
