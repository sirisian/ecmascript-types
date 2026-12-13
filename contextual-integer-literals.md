# Numeric literals in integer contexts

The last digit of an identifier can matter even when a JavaScript Number cannot store it.

```js
const id = 9007199254740993.0;
const exact: uint64 = id;
const ordinary: number = id;

String(exact);                  // "9007199254740993"
String(ordinary);               // "9007199254740992"
String(uint8(id));              // "1"
String(uint8(ordinary));        // "0"
```

The unannotated `const` qualifies for inlining. Each use has its own context. Reading `id` without a context gives the ordinary Number. Reading `ordinary` gives the Number already stored there. Neither binding carries a runtime copy of the spelling.

## What the destination asks for

**An implicit integer context requires a representable integer.** Read the digits, adjust for the decimal point and exponent, apply the signs through parentheses and then test integrality and range. A refinement tests the resulting value. The same rule applies to [declared defaults](declared-integer-defaults.md), arguments, returns and elements.

| Source | Destination | Result |
|---|---|---|
| `90071992547409930e-1` | `uint64` | `9007199254740993` |
| `-(9223372036854775808.0)` | `int64` | The signed minimum |
| `255.00000000000001` | `uint8` | Fractional, even though Number rounds it to 255 |
| `1e-900` | `uint8` | Fractional, even though Number rounds it to zero |
| `0e-999999999` | `uint8` | Zero |
| `1e400` | `bigint` or `uint.<2048>` | The integer with 400 zeros after the leading one |
| `Number(1e400)` | `bigint` | Infinity fails the integer check |

A known incompatible initializer is a static error. When only a runtime peer reveals the type, arithmetic with a literal outside that type raises a `RangeError`. Equality can answer false. For a `uint8` zero, `x === 1e-900` and `Object.is(x, 1e-900)` are both false. The checker can still diagnose an impossible test in control flow. A union with a `number` member keeps its normal precedence, as in `uint64 | number`.

**An explicit fixed-width conversion truncates toward zero and wraps.** Both `uint8(9007199254740993.9)` and `9007199254740993.9 := uint8` yield 1. The difference is visible even for integral powers of ten.

```js
String(1e30 := int64);          // "5076944270305263616"
String(Number(1e30) := int64);  // "5076964154930102272"
```

**A count has its own context.** The exponent in `uint8(3) ** 300.0` is 300. The result is 113 modulo 256. The odd count `9007199254740993.0` gives 3 even though Number rounds the count to an even integer. The existing shift checks still apply. A known shift of 8 places on a `uint8` is a static error.

**The rule for folding a whole expression stays separate.** In a `uint8` binding, `7.0` supplies 7 and `7 / 2` uses integer division to supply 3. The spelling `7.0 / 2` falls outside that integer folding rule. Its Number result, 3.5, fails the binding check.

## Which value does a conversion receive?

```js
let calls = 0;
function pick(b) {
  return uint8((calls++, b ? 9007199254740993.9 : 3));
}
String(pick(true));              // "1"
String(pick(false));             // "3"
String(calls);                   // "2"
```

Evaluate the expression once. The conditional, logical operator or comma expression identifies the operand that supplied the result. A literal at that position contributes its digits to the conversion. A computed Number contributes its value. A generic target applies the conversion at each specialization. In `uint8(256.0 || f())` the truthy left operand wins before the conversion produces zero. Reading a dead reference in a comma prefix still throws. An unselected branch performs no read.

## Design choices

### Which inputs keep exact digits?

The [Rust reference](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) describes contextual inference for unsuffixed integers and a separate floating literal category. [Go representability](https://go.dev/ref/spec#Representability) is a closer analogy for an integral value written with a decimal point. Its untyped constants cover more expressions. [ECMAScript NumericValue](https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#sec-numericvalue) remains the ordinary JavaScript path.

| Direction | Ergonomics and tooling | Prior art and limits | Real engine cost | Correctness and reference lifetime | Decision and other effects |
|---|---|---|---|---|---|
| Form a Number first | Completion shows `uint64` yet adding `.0` can silently change an ID. | Fits ordinary JS. Rust separates the literal categories. | Reuses the Number path and existing shapes. | Loses digits and can admit underflow. No extra reads. | Reject. Disagrees with defaults and exact conversions. |
| Require an integer token or an explicit cast | A diagnostic can suggest removing `.0`. Suggesting a cast risks wrapping. | Closest to Rust’s syntax split, stricter than Go. | Simple token check with stable inline caches. | Keeps evaluation order but rejects integral spellings already allowed by the type rule. | Reject. Breaks valid source such as `3e2`. |
| Preserve precision through arbitrary calculations and storage | A later annotation could change the result of an earlier JS operation. | Goes beyond Go constants and Rust inference. | Extra carriers, allocations and polymorphic property and call sites. | Crosses Number boundaries. Recomputing would risk duplicate reads and stale references. | Reject. Changes ordinary JS behavior. |
| **Use the mathematical literal at each contextual use** | Completion predicts the range. Diagnostics can quote the offending source. | Rust supplies the contextual model and Go the mathematical test. | Share parsed digits at the source site. Specialize for a known type, with no per-instance fields or cache keys for spelling. | Preserves explicit Number boundaries and the existing constant, union and liveness rules. | **Recommend.** One rule covers bindings, typed peers and defaults. |

### When does a selected operand convert?

| Direction | Ergonomics and tooling | Prior art and limits | Real engine cost | Correctness and reference lifetime | Decision and other effects |
|---|---|---|---|---|---|
| Convert every possible result before branch selection | Moving a literal into a logical OR expression could change which function runs. | Rust expects Boolean conditions. JS logical operators return operands. | Duplicates conversions across control-flow edges. Stable shapes alone do not help. | A wrapped zero can change truthiness and expose a dead reference. | Reject. Changes observable control flow. |
| Convert only the evaluated Number | An IDE would need to warn that adding a conditional can lose a digit. | Matches a JS Number call. Rust can find a [common type for branches](https://doc.rust-lang.org/reference/type-coercions.html#least-upper-bound-coercions). | Cheap and monomorphic at a fixed target. | Preserves single evaluation but loses the selected literal. | Reject. Equivalent direct and selected conversions diverge. |
| Re-evaluate to recover the source | Effects can run twice with no visible hint at the call. | Neither Rust nor JS replays argument evaluation for conversion. | Duplicates calls and inline-cache traffic. | Can change the branch or access an invalidated reference. | Reject. Violates evaluation order. |
| **Select once and convert the successful result** | The displayed target and ordinary short-circuit behavior both apply. | Combines JS selection with contextual results as in Rust. Rust’s [logical operators](https://doc.rust-lang.org/reference/expressions/operator-expr.html#lazy-boolean-operators) themselves return Booleans. | A compiler can place conversions on result edges. No public wrapper, instance shape change or new property lookup. | Preserves abrupt completion, skipped operands and the timing of each read. | **Recommend.** Both conversion spellings and generic targets use the same rule. |

### How large can a count be?

An integer exponent is a count even if its Number would be infinite. Rust’s [`u8::wrapping_pow`](https://doc.rust-lang.org/std/primitive.u8.html#method.wrapping_pow) has an independent `u32` exponent. This proposal also accepts literal counts beyond that range.

| Direction | Ergonomics and tooling | Prior art and limits | Real engine cost | Correctness and reference lifetime | Decision and other effects |
|---|---|---|---|---|---|
| Convert to the base type or Number | A visible `uint8` would unexpectedly change an exponent of 300. A Number can lose parity. | JS uses Number in ordinary Number arithmetic. Rust gives the exponent its own type. | Cheap conversions, stable caches. | Can turn a large shift into zero or change the power. No lifetime benefit. | Reject. Violates independent counts. |
| Limit the exponent to a machine word | Easy to describe in completion, but a new ceiling rejects valid counts. | Rust’s `u32` argument is a close analogy for such a limit. | Bounded work and fixed representation. | Changes which literals succeed and leaves reference behavior unchanged. | Reject. The proposal has no such limit. |
| Materialize every count exactly | Results are predictable until resource exhaustion. | Ordinary arbitrary-precision arithmetic permits large values. Rust’s method bounds the input. | A short token can demand enormous allocations. No shape change. | Correct if allocation succeeds. Resource failure may preempt required evaluation. | Reject as an implementation requirement. |
| **Specify the exact count and bound the work by the result width** | Diagnostics identify a negative, fractional or excessive shift count by its spelling. | Shares Rust’s separate exponent and wrapping result. The upper bound applies to the work. | Keep a sign, a magnitude test and the necessary low bits. No receiver or cache changes. | Check signs and integrality first, read the base once and preserve ordinary operand effects. | **Recommend.** Allows exact results for large counts without specifying a carrier. |

For width `N`, an even base to a positive power of at least `N` is divisible by `2**N`. For an odd base the period modulo `2**N` divides `2**N`. For example `1e999999999` is positive and divisible by `2**8`, so `uint8(3) ** 1e999999999` gives 1 and `uint8(2) ** 1e999999999` gives 0. A shift uses the full magnitude test even if the count’s low bits are all zero.
