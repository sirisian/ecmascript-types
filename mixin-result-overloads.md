# Overloads on a class returned by a mixin

A mixin can add a class between a caller and its base. The base can supply a method that the caller never sees in the mixin's source. Ordinary calls already consult the actual object. A subclass that writes `implements` also needs a way to prove its promise before any caller relies on it.

```js
interface Text { f(x: string): string; }
class B { f(x: string): string { return "B"; } }

function M(Base) { return class extends Base {}; }
class E extends M(B) implements Text {
  f(x: uint8): string { return "E"; }
}

const e = new E(), a: any = e, i: Text = e;
[e.f("s"), a.f("s"), i.f("s"), e.f(1)]; // ["B", "B", "B", "E"]
```

The ordinary and erased string calls already return `"B"` when the `implements` clause is omitted. The earlier handoff reported an Early Error for the ordinary call. That describes an older checker. The outstanding problem was its rejection of a valid interface declaration.

## What establishes each fact

| Evidence at the use | Consequence |
| --- | --- |
| Direct base, or an alias whose constructor identity is established | The checker can combine declared arms and reject a proved missing signature before the Script or Module body runs. A definite incompatible field on the derived instance can settle the question even with unknown ancestry. |
| Only the local arm is known | A string argument may select the inherited arm. The actual receiver, method and result context govern the call. A typo can reach dispatch and throw there. A local argument-expression error still has its own early check. |
| The subclass or returned class explicitly claims `Text` | Verify against the actual inherited declarations at class completion, or at application of a generic class. An applicable ordinary overload, including a registered partial, can satisfy the obligation. Missing or incompatible evidence throws a TypeError even if the class is never constructed. |
| Only an inherited protected method declares the name | An erased receiver can reach the method. Publishing its name as a public interface member fails. The same access rule applies to a direct base and to an evaluated mixin base. |
| A constructor installs a function on each instance | An ordinary call can succeed. Class completion has no declared method to prove from that installation. It never constructs a sample or reads an accessor for evidence. |
| A factory returns different classes on different calls | Each class has its own ancestry and obligations. Success for one call gives no evidence for another. Relinking the constructor object during a static block changes later constructor lookup. It cannot manufacture a declaration on the instance prototype chain. |
| An interface has an entry or result predicate | A body that states a stronger entry condition cannot fulfil the promise. A clause-free body can inherit interface entry alternatives. Results remain obligations on the claiming receiver, including when a saved base method is called on it. A sibling using the same function retains its own contract. |

If the returned base also declares a boolean overload and the subclass declares no local method, a receiver of the subclass type can still call the boolean arm. A receiver explicitly typed as `Text` exposes its string signature. Projecting `Text.f` onto the class for lookup cannot close the inherited overload set.

An author can put the interface on the result where it is made. For example, `function Checked(Base) { return class extends Base implements Text {}; }` checks every class returned by that expression. The same factory can accept `B` and reject an empty class. A constructor signature describes an operation on the produced value. Even a verified callable property on that value cannot certify that a method declaration exists in its superclass. The type `{ new(): Text }` describes construction. An ordinary method uses `{ "new"(): Text }`. The overview uses a reified base for its forwarding mixin. [Constructor operands and mixins](constructor-operands.md)

## Design criteria

| Criterion | Decision and reason |
| --- | --- |
| Usefulness and expressiveness | Verify the actual returned class. Forwarding functions, fresh subclasses, conditional suppliers and imported factories can expose genuine inherited overloads. Authors can put the promise at the factory or the consuming class. Requiring every wrapper to redeclare a forwarding method loses the inherited implementation's identity and overloads. |
| Ergonomics and tooling | Show known arms as candidates in an open group. Show a declared interface as a promise whose class definition or generic application must succeed. Reporting a missing member when that boundary is reached gives an actionable declaration error even if no instance is ever constructed. |
| Correctness and safety | Compare declared presence, parameter and result types, reference modes, storage capability and applicable predicates in their declaring environments. Use the effective inherited family and field precedence. An erased call, interface projection or different activation cannot certify a declaration. Verification neither borrows a value nor changes reference lifetimes. |
| ECMAScript compatibility and adoption | Preserve factory, computed-key and static-initializer effects and existing dispatch. A failed class can leave ordinary effects already performed. Using the new evidence requires no decorator, wrapper or additional execution of user code. |
| Coherence and composition | Use the same interface relation for direct, re-exported, specialized and mixin-produced classes. Keep per-receiver promises when a method is extracted or inherited again. An application that fails cannot publish a reusable success. Known independent errors retain their phase. |
| Prior art and its limits | TypeScript's mixin rules combine a class expression and the instance type of its constructor constraint. Its types are erased. Rust's opaque return types expose declared trait bounds and hide the concrete return type from callers. Neither model supplies declarations by observing a JavaScript method call. ECMAScript supplies the evaluation order and actual superclass value. |
| Production performance and resources | Check declaration metadata at class completion, once per actual class or successful specialization. A verifier may index keys, arms and captured applications. An unindexed walk scales with ancestry, declarations and the signature pairs compared for each target. Predicates add work only where they apply. Receiver-specific metadata can use weak keys so a shared base does not retain subclasses. No extra instance or speculative factory execution is required. |
| Specification and evolution | The presence of a declaration and the point at which it can be verified are portable. A later constructor-origin proposal can improve early diagnostics where it proves exact identity, inherited members and all relevant effects. This design works across an opaque module boundary today. |

## Alternatives tested

| Direction | Distinguishing example | Decision |
| --- | --- | --- |
| Require an explicit factory result type | A factory without an annotation can return a valid class, while an object supplied by construction can expose `f` without declaring it. | Support explicit interface promises at class formation. A factory return annotation alone cannot prove the declaration. |
| Infer the origin from a returned parameter or class expression | `return Base` can preserve identity. Two evaluations of `return class extends Base {}` create distinct constructors. A branch can select a different base with different overloads. | A future bounded proof may retain facts common to all paths. Using the argument as the result's exact constructor gives wrong answers. Inspecting a local function body also cannot solve a separately supplied callback. |
| Leave the whole question to the first method call | A method installed on one instance can return the requested string. A class claiming the wrong result would meanwhile be usable through a declared interface. | Keep ordinary dispatch for open reads. Verify the declared obligation before the class can publish the claim. |

For example, an inherited method that always returns `3` can serve a child whose interface requires `return > x` only on calls whose result satisfies that condition. Calling the saved method with `x = 4` returns `3` on the base, throws on the claiming child, and returns `3` on an unclaimed sibling. The interface imposes a real runtime boundary while the shared function keeps its identity.

[Ordinary calls across unresolved heritage](open-method-overloads.md) | [Generic interface admission](dependent-implements-admission.md) | [TypeScript mixin constructors](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-2.html#support-for-mix-in-classes) | [Rust opaque return types](https://doc.rust-lang.org/reference/types/impl-trait.html#abstract-return-types) | [ECMAScript class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation)
