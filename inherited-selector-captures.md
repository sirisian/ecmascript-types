# Inherited specialization captures

A base method can promise something about a type argument that its override never names. Consider a method returning 9 for every call.

```js
class B {
  m<const N: number>(x: any): number where return > N { return 9; }
}
class D extends B {
  m<_>(x: any): number { return 9; }
}
const d: any = new D();
const low = d.m.<4>, high = d.m.<10>;
low.call(d, 0);  // 9
high.call(d, 0); // TypeError at the result
```

Both calls enter the same child body. The two function objects are distinct. Another lookup of `d.m.<0x4>` yields `low`. A lexical `const N = 100` outside the base must have no effect. With an entry `where x > N`, a refused call stops before the body. With a specialization condition `where N < 8`, failure belongs to the application itself.

## Which inputs the promise observes

1. Select the implementation by the existing overload and specialization rules. Keep the complete ordered inputs after placement, domain admission and required defaults. A value slot supplies its admitted representation. A type slot supplies its Type Object, including a singleton type. A variadic run keeps its elements in order.
2. For each declaration already associated with the implementation, match its own list against those inputs in its original lexical environment and the receiver's application of its class. An attached selector that omits an entry uses its original owner's default-matching rule. A structurally disjoint selector contributes no promise for that application. Other overloads do not participate in this match.
3. Use the matched declaration's bindings wherever its promise reads them. An entry reads its initialized call operands. A terminal default such as `{x: v = N}` reads the declaring `N` only when needed. A result retains the originating bindings until normal return, fulfillment or generator completion. A stored function and a reentrant call each retain their own application.
4. For a repeated predicate, compare what the capture denotes. That requires the same position or run, nested path, domain and meaning in the expression. For instance, `Map.<_, const V>` captures the second component even if the child captures both. A suffix after a variable-length run counts from the end. Two equal names in different positions cannot establish that an override's entry admits every inherited input.

On an established receiver, an inherited specialization-only filter that is provably false can eliminate an application during checking, including in an unused function. With an erased receiver, a lookup of that application fails when evaluated. A predicate that reads an ordinary argument, receiver or result waits for that operand. Static proofs of numeric conditions use the capture's actual domain. A singleton numeric type held in a type slot is a Type Object.

## Alternatives and design criteria

The first alternative reads names in the child or zips the two lists of captures. The second reconstructs evidence by repeating the original argument expressions or dispatching the complete base overload group. A third requires overrides to reproduce the base selector. The chosen rule retains the admitted inputs and matches each applicable contract declaration.

| Criterion | How the alternatives compare |
| --- | --- |
| Usefulness | A wildcard child can implement one operation for many types while preserving different base promises. Name or ordinal matching loses a component when the child captures fewer names. Requiring identical selectors prevents that implementation. Replaying the base overload group may choose a different declaration from the one whose promise was inherited. |
| Ergonomics and tooling | Renaming a capture, discarding it, or capturing a whole constructor argument leaves source promises intact. Tools can identify the stating clause, the applied input and the path that binds the operand. Repeating the base text increases maintenance, and a base redispatch makes the effective promise depend on unrelated siblings. |
| Safety and correctness | Equal spelling can read an outer variable or the wrong slot. Rerunning an argument computation can see a new value. Copying selectors still requires distinct state for two suspended calls. Retained inputs and scoped matching distinguish an entry refusal, a failed result after body effects and a structural miss. |
| ECMAScript compatibility and adoption | No new syntax or ordinary call arguments are required. Function identity, `.call`, import bindings, promise fulfillment and generator completion keep their ordinary observation points. Code that relied on unequal wildcard applications producing one key will see distinct keys. Repeating evaluation could add side effects before any call. |
| Coherence and composition | Direct and inherited selection use the same domain, bound, arity and component rules. Attached selectors test omitted entries against the declaring owner. Keeping a matched frame per origin composes with class generics, independent lexical environments, stored functions and terminal parameter defaults. An ordinal among capture names cannot express a tuple suffix or recover an entire argument from one of its components. |
| Prior art and its limits | C++ partial-specialization matching deduces parameters from an actual argument list and considers constraints. Rust distinguishes type and const parameters. Both support reasoning from the argument and its declared kind. Neither specifies identity for JavaScript function objects or the timing of an inherited JavaScript result clause. The JavaScript cases above settle those questions. |
| Production performance and resources | With input width W and A associated declarations, retaining the input vector costs up to O(W) references per distinct live application before sharing. Independent matching can visit the sum of the traversed selector and argument structures. A cache can reuse results for the same declaring environment, receiver application and inputs. The reference engine interns saved specializations per function, so many distinct applications of one live function can grow that cache. Replaying an entire overload group also pays for unrelated siblings. Guest getter counts and fresh-realm timings do not measure retained heap or establish a JIT cost. |
| Specification and evolution | The rule defines the input, lookup scope, identity and phase while leaving the matching algorithm open. Broader proofs for aliases or named nested positions require evidence that both paths and domains denote the same projection. A valid case with equal canonical inputs and different observable obligations would require revisiting the identity rule. Late publication requires its own association and compatibility rule. |

The prior-art comparison uses the deduction and constraint conditions in the C++ draft and the parameter-kind definitions in the Rust Reference. [C++ partial specialization matching](https://timsong-cpp.github.io/cppwp/std23/temp.spec.partial#temp.spec.partial.match) | [Rust generic parameters](https://doc.rust-lang.org/reference/items/generics.html)

## Evidence and remaining work

The pulled engine lost the base capture on direct and stored calls. It could also read a same-named outer variable, or intern two different inputs as one function when the child used a wildcard. The reviewed engine distinguishes positive and negative values, scalar and variadic type/value captures, nested components, fixed extents, differing domains and unmatched bounds. Reversing the order of two input slots with the same name makes two result promises independently capable of failing. The tests include a computed argument, a reentrant call and functions resumed in the opposite order from creation.

When the subclass imports and extends the declaring class directly, separate-module calls enforce the promise for ordinary, async, generator and async-generator methods. A separate module whose caller shadows a fixed type alias in the base selector also enforces the original declaration's promise. With a base method contributed by a partial to a dynamically referenced class, both publication orders still allow the child to return 9 for a bound of 10. A factory whose superclass is only known at runtime gives the same outcome without the partial. The family registry currently omits selector methods from its ordinary-method list. Rebinding can only operate on declarations the family or checker associates.

The next comparison should vary an equal selector, a strict subset, disjoint selectors and an ambiguous overlap. Check partial-before-child and child-before-partial, saved handles on either side of registration, and rejection before any member is installed. Preserve alternative entries over their valid inputs and all result promises applicable to the same inputs. A failure under direct inheritance and the same closed arguments would reopen the matching rule itself. Conditional generic result admission and computed or whole-rest binding operands remain independent questions.
