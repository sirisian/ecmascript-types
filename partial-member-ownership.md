# Method ownership in partial classes

A plugin can add an own method to a subclass that previously inherited its implementation. A type checker needs the inherited member to check calls and the declaring class to decide whether the plugin has found a duplicate. The two facts answer different questions.

```js
class Base {
  m<const N: number>(x: any): number where return > N { return 5; }
}
class Middle extends Base {}
const instance: any = new Middle();
const before = instance.m.<4>;

partial class Middle {
  m<_>(x: any): number { return 9; }
}

before.call(instance, 0);  // 5, from Base
instance.m.<4>(0);         // 9, from Middle
instance.m.<10>(0);        // TypeError after Middle returns 9
```

The subclass prototype gains its first own descriptor at `m`. A second partial claiming that key fails. A plugin that instead supplies only `m<string>` would remove published numeric specializations and fails before installing any member. The same reasoning applies to a method on the class constructor. A method on the opposite side has a different home.

## Observable distinctions

| Program | Required observation |
| --- | --- |
| Save a function found on the base, then install the first own replacement on the intermediate | The old callback still runs the base body. A fresh lookup runs the partial body with its own home and the inherited promise. |
| Save a descendant’s already-own specialization before the intermediate receives its replacement | A fresh read from the descendant still yields the same function. Subsequent calls honor the published contract. |
| The directly declared class and a factory result have identical actual heritage and declarations | Both accept the covering replacement. Knowing the heritage earlier can change when a proven conflict is reported. |
| An interface requires a method the class already inherits | The interface contributes a contract. The implementation retains its actual declaring method, including its effective result promise. |
| One completed generic case inherits the method and a second case declares it | A partial matching both fails as a whole. If only the first exists, registration can succeed and the incompatible second case fails during later formation. |
| A computed key performs a nested registration which claims the name first | The nested publication survives. The outer partial adds none of its members. A conflict established before the computed key prevents that key from running. |
| A partial invokes `super.m` | The installed body resolves `super` from the subclass home and can call the original base body. |

## Design criteria

| Criterion | Count every visible key as occupied | Permit any first own descriptor | Track ownership and preserve the published contract |
| --- | --- | --- | --- |
| Usefulness and expressiveness | Forbids a covering implementation on a known subclass. | Admits the implementation but can also remove required specializations. | Permits a new implementation, including an ordinary equal-parameter override, while callers retain their admitted specializations. |
| Ergonomics and tooling | Reports an inherited name as a duplicate own declaration. | Failure can surface only when a later caller uses a displaced promise. | A duplicate identifies the receiving side and key. A contract error identifies the incompatible inherited specialization, entry or result. |
| Correctness and safety | Produces different acceptance for equivalent class factories. | Exposes missing inputs and incompatible results to typed consumers. | Check coverage, entry implication, parameter and result obligations, and all matching completed applications. Keep failure atomic across both sides. |
| ECMAScript compatibility and adoption | Treats inherited lookup as occupying the receiving prototype. | Follows descriptor placement but loses proposal-specific callable promises. | Preserve ordinary descriptor placement, lookup, evaluated keys, `super`, saved function identity and JavaScript effects. |
| Coherence and composition | Conflates interface lookup, own methods and inherited implementations. | A later matching case or intervening plugin can invalidate an earlier call. | Judge each selected application on its own declarations. Preserve independent interface promises. Recheck after member evaluation if code may have changed the target. |
| Prior art and its limits | ECMAScript distinguishes reading a property from finding its own descriptor. | An ordinary JavaScript property definition can install an own descriptor on a subclass; JavaScript supplies no generic callable-contract comparison. | Build on that distinction. TypeScript’s `override` check relates a subclass member to a declared base member, but does not specify late runtime publication or saved specialization identity. |
| Production performance and resources | A flattened key set is cheap to query but loses necessary information. | Runtime descriptor lookup alone misses source-known conflicts and per-application proofs. | Retain declaration placement in the method shape and compare relevant contracts while merging a partial. Calls through a stored method reuse the existing invocation machinery. An inherited property record can be reused on further links after its first inherited copy. |
| Specification and evolution | Treats the checker’s flattened representation as a language restriction. | Ties admission to what the property-definition operation alone accepts. | Specify ownership and stable callable behavior independently of data structures. Any richer overload or selector coverage proof must also preserve the obligations on previously callable inputs. |

ECMAScript’s ordinary property read searches a prototype when the receiver lacks an own descriptor. Its own-property and definition operations apply to the indicated object. TypeScript documents how the compiler verifies that an explicitly overriding method corresponds to a superclass member. [ECMAScript OrdinaryGet](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinaryget) · [ECMAScript OrdinaryDefineOwnProperty](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html#sec-ordinarydefineownproperty) · [TypeScript noImplicitOverride](https://www.typescriptlang.org/tsconfig/noImplicitOverride.html)

## Implementation boundaries and follow-up

The engine recognizes a single concrete annotated method on the inherited side. It can install a covering standalone selector or compare two ordinary non-generic methods with equal ordinary parameter types. A function-valued field or getter has its own descriptor kind. An occupied key, inherited storage obligations, and the actual fields of the selected class case retain their existing checks.

[Ordinary overloads added by a partial](partial-ordinary-overloads.md) follows the numeric and string example through checking, registration and invocation. Competing selector cases and argument-dependent obligations still need the winning base promise for the actual specialization and ordinary arguments.

The interface controls also expose an independent question about the scope of a promise. If only the subclass declares an interface requiring `x > 2`, a call to the superclass’s shared method on an unrelated superclass instance already fails at `x = 1` in the pulled engine. Applying the ownership change still gives that result. Distinguish the declaring class, receiver and saved function before deciding how an interface claim can constrain such calls. The review retains root-claim and subclass-claim examples.

A subclass interface claim applies to calls on receivers belonging to that subclass. The base function keeps its declaring home when borrowed. [Inherited method selection and completion](inherited-method-completion.md)
