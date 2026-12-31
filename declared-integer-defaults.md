# Declared integer defaults

```js
type Entry<T: type> = { id?: T = 9007199254740993 };
type Row = Entry.<uint64>;
const row: Row = {};
String(row.id);                          // "9007199254740993"
String(JSON.parse.<Row>("{}").id);       // "9007199254740993"
String(Composite.<Row>({}).id);          // "9007199254740993"
String(Reflect.getReflection(Row).properties[0].initial); // "9007199254740993"
```

The type supplies the context for a declared default. In this example the digit that distinguishes the two adjacent integers is lost if the initializer first becomes a Number. At `Entry.<number>` that rounding is exactly what the author requested. At `Entry.<uint8>` the declaration cannot supply the requested value, even if every construction supplies its own `id`.

## What forms the default

| Declaration or input | Result | Reason |
|---|---|---|
| `[uint64 = 18446744073709551615]` | The unsigned maximum | All 64 bits are significant. |
| `[int64 = -9223372036854775809]` | Early type error | Apply the sign before checking the lower bound. |
| `[uint8 = 255.00000000000001]` | Early type error | The mathematical value has a fractional part. |
| `[uint64 = 90071992547409930e-1]` | `9007199254740993` | The adjusted value is integral. |
| `[uint64 = 9007199254740992 + 1]` | `9007199254740993` | The existing constant arithmetic rules apply. |
| `[uint8 = 300 - 100]` | `200` | Check the folded result. |
| `[uint8 = ~0]` and `[int8 = ~0]` | `255` and `-1` | The position supplies the representation. |
| `[uint64 = Number(9007199254740993)]` | `9007199254740992` | The call supplies an ordinary Number value. |
| `[uint8 = uint8(9007199254740993)]` | `1` | The explicit conversion reduces the exact operand modulo 256. |
| `(x: uint8 = 300) => uint8` | Early type error | The parameter's type gives the rule, as it does for a function's own default and for `[uint8 = 300]`. |
| `Reflect.makeType` given an already evaluated `initial` | Check the supplied value | A reflection node contains no expression to reinterpret. |

Apply the same rules to optional object and interface properties, to tuple positions, and to the parameters of a function type, a method signature and an abstract method. The declared type still checks any refinement. A union gives an ordinary `number` member its usual priority. Otherwise the narrowest exact integer wins among integer members, with unsigned first at equal width. A fraction that rounds to an integer can still belong to a floating-point or decimal arm.

Resolve an inlinable constant using its declaring bindings. On a selection, only the operand that produced the result can supply digits. Keep the ordinary evaluation order, evaluability restrictions and budget. An explicit Number annotation ends literal propagation. Ordinary function parameter initializers keep their call-time semantics.

The converted value contributes to identity. For example, `[uint64 = 9007199254740993]` and `[uint64 = 9007199254740993n]` describe the same type. Changing the final digit to `2` describes a different type. A fresh construction can fill an omission. An existing object keeps its own set of properties. A [typed parse](serialization.md) reads a provided value from its own token.

## Where to choose the representation

A valid design has to preserve both ends of the range, permit ordinary Number rounding when requested, keep different specializations independent, and give all consumers the same value. The cost of implementing a direction in the interpreter does not decide it.

| Direction | Ergonomics and autocomplete | Prior art and limits | Engine cost and inline caches | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Evaluate as Number first | A completion showing `uint64` promises a range the user cannot write reliably. A wrong guess silently changes an identifier. | Fits ordinary ECMAScript Number evaluation. Rust already uses the expected integer type. | Cheap common path. Distinct defaults can collapse to one interned type. | Admits signed underflow and rejects the unsigned maximum. No reference benefit. | Reject. The precision loss is irreversible. |
| Require `n`, a cast, or a quoted value outside the safe range | Tooling must suggest a second spelling. A cast can turn a typo into a wrapped value. | BigInt syntax exists in JS. Rust permits unsuffixed integer literals in a known integer context. | Avoids some parsing work but adds conversions to the normal path. | A BigInt is exact. A cast changes admission, and a string changes the input type. | Reject as a requirement. Keep the existing explicit forms. |
| Store source and convert at each omission | A bad default can hide until a particular call or parse. Reflection needs a separate answer. | A JS parameter initializer runs at a call. Rust const contexts are closer to type formation. | Repeated parsing and dispatch on construction. Capturing an environment also keeps it live. | Delays required errors, can repeat effects and makes type identity depend on syntax. | Reject. Even unused closed defaults need a judgment. |
| Annotate one shared literal with the first type that uses it | Autocomplete changes with the specialization, while execution depends on application order. | Rust infers within a typing context. Its generics do not supply this form of runtime type application. | A single slot is cheap. Invalidating it on every application adds instability. | Pollutes later instantiations and can run a refinement against the wrong value. | Reject. A syntax node identifies a source, not a unique destination. |
| **Form the value at the closed position** | The type shown in completion supplies the rule. Range errors point to the initializer. | Closest to Rust integer inference and const evaluation. ECMAScript still determines the value of a completed Number expression. | Parse the digits once, specialize at type formation and keep one converted constant per descriptor. No extra field or tag on constructed instances. | Checks sign, integrality, range, refinements and copying. A pending obligation retains lexical identity and grants no borrow. | **Choose.** Identity, construction and reflection can consume the same value. |

## Representing absence in reflection

A required tuple position and a trailing default of `undefined` can both display `initial: undefined`. An optional property can independently have either case. A builder must be able to round-trip the distinction, preserve the old `initial: undefined` placeholder and copy values without exporting a live mutable alias.

| Direction | Ergonomics and autocomplete | Prior art and limits | Engine cost and inline caches | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Use `undefined` alone | Reading one field is simple but a rebuild silently removes a default. | Rust `Option` separates absence from the payload. JS values can themselves be `undefined`. | One uniform shape. | Conflates required and defaulted positions. Copying cannot restore presence. | Reject. Breaks identity and minimum tuple length. |
| Omit `initial` when absent | Builders must check own presence and an old placeholder acquires a new meaning. | JS object descriptors use field presence. This is unlike Rust's explicit tag. | Two element shapes and polymorphic field loads. | Expressive for new nodes, ambiguous for existing builders. Requires copying a supplied value. | Reject. Existing examples emit a placeholder. |
| Use a sentinel or a tagged wrapper in `initial` | Every consumer learns a new value protocol. A sentinel can be mistaken for a valid payload at `any`. | A wrapper follows Rust `Option` most literally. This API already exposes a raw JS value. | A wrapper may allocate per position. A sentinel needs a public identity. | A disjoint wrapper works with defensive copies. A public value sentinel collides with the value domain. | Reject. Replacing the payload breaks existing direct reads. |
| **Expose `hasDefault` beside `initial`** | Both fields appear in completion. A non-`undefined` value still works on its own. Use `true` for explicit `undefined`. | Same presence distinction as Rust `Option` and the existing function type parameter records. | One stable shape per reflection record kind and one Boolean on those records only. | Check conversion and placement, copy aggregates on both crossings, and reject references or shared mutable defaults. | **Choose.** Builders that clear a value must clear both fields. |

For a hand-built node, a non-`undefined` `initial` supplies a default even if a spread copied `hasDefault: false`. To remove a default, set `initial: undefined` and `hasDefault: false`. A property must be optional to carry a default. Tuple defaults must obey the same trailing-position and rest rules as source declarations.

## Making a property required

Consider `std.required(type { id?: uint64 = 9007199254740993 })`. The result must tell both autocomplete and the constructor whether the caller has to supply `id`. Rust's [struct literals](https://doc.rust-lang.org/reference/expressions/struct-expr.html) require fields unless another expression supplies them. Rust has no directly equivalent reflected property transform.

| Direction | Ergonomics and autocomplete | Prior art and limits | Engine cost and inline caches | Correctness and liveness | Decision and other effects |
|---|---|---|---|---|---|
| Keep the default on the required property | Completion says required but an omission might still work. | A Rust struct update can fill fields from an explicit base. Here the caller supplies no base. | Requires an extra construction case or keeps unused data in the type cache. | Violates the optional-property rule and retains an unreachable value if omissions fail. | Reject. The builder could fabricate a type that source cannot declare. |
| Fail the transform on defaulted input | A formerly valid helper call can fail when an optional member gains a default. | Rust can reject an incomplete literal. This would reject a type transformation before construction. | Cheap to validate with no extra object shapes. | Preserves the invariant and stores no value. | Reject. It makes a general property mapper partial without improving the result. |
| **Remove the default** | Completion requires `id`. An omission points at the missing member. | Matches the field obligation of a plain Rust struct literal. | Clear both fields on the existing descriptor shape. The result can share the ordinary required type. | No stale payload, borrowed reference or extra construction path remains. | **Choose.** Making the result optional again cannot recover the discarded value. |

`std.readonly` changes only writability and preserves the default. `std.parameters` carries the two fields into the tuple and applies the tuple placement rules.

## Scope of the analogies

The [Rust integer literal rules](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) infer an unsuffixed integer from context. The compiler's overflow lint normally rejects out-of-range literals. The [negation rule](https://doc.rust-lang.org/reference/expressions/operator-expr.html#overflow) accounts for the signed minimum. Rust's separate floating literal syntax limits the analogy for a spelling such as `3.0`. [Const evaluation](https://doc.rust-lang.org/reference/const_eval.html) and [Option](https://doc.rust-lang.org/std/option/) illustrate timing and presence. Neither defines this proposal's runtime interning, JS reflection, or borrowing model. ECMAScript's [numeric literal grammar](https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#sec-numericvalue) supplies the source value and the distinction between Number and BigInt.
