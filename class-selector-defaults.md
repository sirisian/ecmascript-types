# Defaulted positions in class specializations

A shortened class case constrains every scalar position it omits. The constraint comes from the primary declaration. If a library declares `Table<Key: type, Stored: type = Key>`, a case written `Table<const K>` can use a representation for equal key and storage types. Both `Table.<string>` and `Table.<string, string>` select it. `Table.<string, number>` reaches another case or the primary.

```js
class Table<Key: type, Stored: type = Key> {
  kind() { return "general"; }
}
class Table<const K> {
  kind() { return "same type"; }
}

new Table.<boolean>().kind();                      // "same type"
new Table.<Stored: boolean, Key: boolean>().kind(); // "same type"
new Table.<boolean, string>().kind();               // "general"
```

## Which declaration wins

A case `Table<_, string>` provides a second representation for string storage. Its overlap with `Table<const K>` consists of exactly one pair, `<string, string>`. Either case has applications the other misses, so that pair is ambiguous. Adding the intersection case `Table<string, string>` selects it there. Reordering the declarations gives the same answers. Writing `Table<_, _>` covers either case as a general fallback.

| Primary default and selector | Criterion for a match |
| --- | --- |
| `Stored = string`, selector `<boolean>` | The first argument is boolean and the second is string. |
| `Stored = Key`, selector `<const K>` or `<_>` | The two arguments are equal. Only the first spelling gives the body a name for that argument. |
| `Stored = [].<Key>`, selector `<const K>` | The storage type is the array of that application's key type. A tuple or a different element type can select another case. |
| `M: uint8 = N`, selector `<const K>` with `N: uint8` | The two bound values agree in their declared domain. Applications can supply either or both positions explicitly. |

The primary supplies the meaning of the default, including earlier arguments, its own lexical type names and the class family from that evaluation. A matching partial uses the same rule. A capture in the partial or an importer's local type of the same name cannot replace the primary's default. A named application uses the primary's parameter labels.

Testing eligibility and comparing declarations answer different questions. Eligibility uses the actual ordered arguments. Specificity asks which set of applications each selector covers. Substituting one argument tuple into both selectors to decide specificity loses the distinction between the diagonal and the string column. An equivalent expanded selector is a duplicate even before the class is first used, unless the existing rules prove that the declarations' filters are disjoint. A diagnostic can show the default's source, the corresponding expanded relationship and the two competing selectors.

## Alternatives and criteria

| Criterion | Use the primary default | Read omission as a wildcard | Require every scalar position to be written |
| --- | --- | --- | --- |
| Usefulness and expressiveness | A specialized storage policy can follow the library's dependent default. Positional and named clients select the same body. | Supports writing a case for any storage policy. That set already has the spelling `_`. | Expresses the same simple cases. Supporting an anonymous earlier position in a dependent default can require introducing a capture. |
| Ergonomics and tooling | Signature help can show the default and its primary parameters. A caller can expand a shortened application without changing behavior. | Identical omitted text would mean the declared default in an application and any argument in a selector. An override could silently enter a case designed for default storage. | Makes arity explicit but asks an adapter author to reproduce defaults, potentially including a module-private alias or a computation. |
| Correctness and safety | A case relying on equal argument types receives that guarantee. Overlapping, incomparable cases remain ambiguous. | A case can receive a nondefault argument for which the proposed guarantee fails. | Enforces written constraints. Copying a default freezes one version of its meaning and can break across module boundaries. |
| ECMAScript compatibility and adoption | The completed argument tuple continues to identify one constructor. Cache hits and failed initialization keep their existing behavior. | Keeps constructor identity but changes which body initializes an explicitly overridden application. | Rejects source the proposal already admits. A migration may need access to names private to the primary. |
| Coherence and composition | Class cases, matching partials and alias cases can all consult the same primary. A dependent omission carries the same equality through matching, ordering and checking duplicates. | Weakens a selector without changing its spelling. A previously separate fallback can become a duplicate. | Leaves fewer syntactic forms to compare. An explicit expansion must still preserve declaring scope and dependent equality. |
| Prior art and limits | TypeScript shows a trailing generic default referring to its earlier parameter. C++ compares template specializations over the arguments they match. | Neither precedent gives JavaScript class selectors an implicit wildcard in every omitted position. | Explicit specialization arguments make constraints visible. Neither precedent requires exposing the lexical implementation of a JavaScript library default to its consumer. |
| Production performance and resources | A compiled selector can compare normalized arguments, share a reached default within one selection and reuse the existing family cache. | Omits a comparison, at the cost of different observable selection. | Can precompile a written pattern. It still has to form and compare any dependent expressions written out. |
| Specification, evolution and other consequences | Changing a public default can change which applications a short selector covers. A deliberately pinned case should write its fixed argument. | Keeps the wildcard case broad when the primary evolves, including for newly introduced representations. | Provides a stable written pattern, but changing a primary's default may require edits to every adapter that meant to follow it. |

The TypeScript Handbook uses a default array of the earlier element type. The C++ draft orders applicable partial specializations and treats incomparable matches as ambiguous. The proposal adds observable JavaScript class initialization and permits partial class declarations in separate modules. [TypeScript generic parameter defaults](https://www.typescriptlang.org/docs/handbook/2/generics.html#generic-parameter-defaults) | [C++ partial specialization matching](https://eel.is/c++draft/temp.spec.partial.match)

## Effects and limits

A test with 1, 4 and 16 independent evaluations of a family requested the default application, the fully written equivalent and one unequal sibling in each evaluation. The reviewed engine initialized the selected case 1, 4 and 16 times and the primary 1, 4 and 16 times. The pulled engine initialized the primary 2, 8 and 32 times. In both engines, the two equivalent requests returned the same constructor within an evaluation. These counts measure visible initialization. Production latency and memory remain unmeasured.

A failed prefix skips an otherwise throwing default when the actual argument was supplied explicitly. If matching reaches that default, the original exception propagates. If a selected class body throws, a retry can succeed and the two spellings then reuse that constructor. Reopen the choice if equal completed applications select different bodies, a default reads a capture from another declaration, or merely ordering two candidates runs a user computation again.

Two ordinary primary defaults also expose independent engine limitations. A generic builder called as `Elem.<T>()` loses its explicit argument, and a builder returning an integer for a value parameter is checked as if it had to return a type. A separate disjointness control accepts simple `X < 3` and `Y > 3` filters but cannot currently prove the same split with a typed cast around the threshold, even with both selectors fully written.

The callable design extends the same equality to direct, inferred and stored function applications. [Defaulted positions in callable specializations](callable-selector-defaults.md)

A separate class-member example has a timing question. Assigning the string result of a method declared only on the selected case to a numeric binding throws after execution starts, even with the fully written class selector. The typed alias control rejects an incompatible assignment before any module body starts. A constant or argument-dependent call in an alias default uses ordinary metered evaluation. In a re-export graph, the computed incompatibility is reported after the producer and bridge run, before entry to the consumer.
