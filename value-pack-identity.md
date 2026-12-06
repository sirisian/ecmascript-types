# Value-pack identity and reflection

A packet description can have a default sequence of byte lanes. A caller spelling out those same lanes gets the same class, static fields and instance type as a caller who accepts the default.

```js
function Pair(): type { return type [1, 2]; }
class Packet<...I: [].<uint8> = Pair()> {
  static lanes() { return I; }
}
const a = Packet.<>, b = Packet.<1, 2>;
a === b;                                 // true
a === Packet.<I: 1, 2>;                  // true
a === Packet.<...[1, 2]>;                // true
a === Packet.<2, 1>;                     // false
Reflect.typeOf(a.lanes()[0]) === uint8;  // true
```

On the pulled engine the first comparison was false. The default exposed ordinary numbers and the written run exposed unsigned 8-bit values. An ordinary tuple default `[1, 2]` and a transparent alias for it produced the same discrepancy as the builder. Looking up both spellings under the same cache key alone would let the first caller determine the representation seen by the second.

## Binding and observation

1. Determine the run assigned to each parameter. When the run is empty and the parameter has a default, evaluate the default as a tuple type in the declaring environment with the preceding bindings. A supplied run bypasses the default. A value pack with neither contributions nor a default binds the empty tuple.
2. Take the ordered contributions as an explicit spread would. A value position needs a particular constant. The type `uint8` has many inhabitants, so a default of `[uint8]` cannot choose one. A fixed-length spread can supply its individual constants. An unbounded rest cannot determine a specialization. A tuple position's initializer does not create another argument or replace the value denoted by its singleton type.
3. Admit each value to its receiving position. An array domain supplies one element type and can constrain length. A tuple domain can receive the same source literal as `uint8` at one position and `uint16` at another. Use ordinary union admission if the receiving position has a union type. Preserve order, repeats and the admitted numeric representation. Check the complete binding before exposing a specialization.
4. Use the admitted argument tuple for constructor and stored-function identity, fixed specialization cases, later defaults, frozen array views and reflected generic arguments. A fixed element pattern is admitted to the selected position's domain before comparison. Bare construction can obtain the same binding from inference or a default. A borrowed or imported declaration keeps its own evaluation and lexical context.

| Control | Result |
| --- | --- |
| A scalar type parameter defaults to the tuple type `[1, 2]` | Writing the same tuple type explicitly preserves its identity. Its first singleton still contains an ordinary Number. Reusing this tuple as the source of a value-pack default cannot change the tuple itself. |
| `...I: [].<float32> = [0.1]` | Both spellings expose the rounded value `0.10000000149011612`. At the precision boundary, a default of `[16777217]` and a written `16777216` coincide. A written `16777218` remains distinct. Float32 negative zero and positive zero also remain distinct. |
| `...I: [uint8, string, uint16]` | `1, "a", 3` retains those three respective domains. A later default such as `N = I.length` reads the completed pack. Changing a separately supplied `N` can still select a different specialization. |
| A value pack with a wide type or a value outside its domain | A closed invalid application fails during checking. An erased family fails on actual application, including if the method never reads the pack. A supplied valid run bypassing an invalid default remains usable. |
| A builder imported through a re-export | The producer determines the tuple. Saving either spelling before the consumer loads gives the same constructor or stored function in the consumer. An unrelated local builder with the same name has no effect. |

## Constructor replacement

The identity of the selected constructor and the identity of the object it returns are separate observations. Under ECMAScript construction a constructor may explicitly return another object. If it can do so, the checker needs independent evidence to publish the allocated application as a factory's inferred result. For example, an unannotated factory returning `new Box.<Succ(N)>()` may forward an `Other` supplied by that constructor. At `N = 8`, a destination declared as `Other` accepts it and a destination declared as `Box.<9>` rejects it. Writing `9` directly has the same two outcomes. A constructor proved to return the allocated instance can still supply a precise inferred type. This resolves an older test expectation that treated the computed argument itself as a result guarantee. [ECMAScript constructor return handling](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ecmascript-function-objects-construct-argumentslist-newtarget)

## Language design criteria

| Criterion | Consequence of the rule |
| --- | --- |
| Usefulness and expressiveness | A library can publish default indices, instruction lanes or protocol tags and let callers spell the usual configuration explicitly. Heterogeneous tuple positions, distinct orders and distinct values remain expressible. |
| Ergonomics and tooling | Signature help can display the default source and the completed values separately. When `[uint8]` supplies a type instead of one constant, a diagnostic can point to the pack and suggest a singleton such as `[1]`. Reflection shows the same element representation the body reads. |
| Correctness and safety | The argument key, reflected type and runtime body must agree. A key-only repair leaves a first-use-order dependency. Comparing displayed numbers would merge values whose domains or signed zeros differ. Rejecting an indeterminate pack at application also protects a specialization whose body never reads it. |
| ECMAScript compatibility and adoption | Class and function identity, static initialization, Set membership, primitive values and exceptions make the difference observable. Existing programs that used two constructors for an omitted and equivalent written pack now share one. The source tuple Type Object retains its meaning for all other consumers. |
| Coherence and composition | Class, function, method and interface applications use the same receiving rule. Named and spread arguments preserve order. A dependent default and a fixed case observe the admitted pack. A type pack continues to hold Type Objects, including singleton types. An ordinary scalar tuple-type default keeps tuple type identity. |
| Prior art and limits | C++ compares specialization arguments after determining the template parameter values and compares corresponding pack elements. Rust const generics declare the value's type. These precedents separate admitted values from source spelling. Neither language specifies the proposal's frozen JavaScript array view, reflected Type Objects or module evaluation. |
| Production performance and resources | A homogeneous pack with n contributions needs n element admissions and an ordered key. Closed fixed tuples use positional lookup. Multiple competing rest runs may require sequence assignment and run checks. Equivalent applications share a specialized body and its static state. The replay counts distinct constructors and static initializations at 1, 4, 16 and 64 repetitions. These counts do not measure JIT latency or memory. |
| Specification, evolution and other consequences | Keep the rule in generic binding. Resolving a default in the caller would make imports unstable. Passing the tuple through unchanged would expose literals at their source representations. Requiring authors to cast every tuple element duplicates the declared receiving domain. An implementation may intern or cache the admitted tuple when it preserves all observable identities, phase and evaluation order. |

The C++ rules distinguish template argument equivalence and the determination of the constant parameter value. The Rust reference gives the declaration and scope of a const parameter. [C++ type equivalence](https://eel.is/c++draft/temp.type) | [C++ constant template arguments](https://eel.is/c++draft/temp.arg.nontype) | [Rust const generics](https://doc.rust-lang.org/reference/items/generics.html#const-generics)
