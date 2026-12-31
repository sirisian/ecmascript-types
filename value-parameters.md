# Value parameters in a body

The body of a generic declaration is checked once, for every argument that its parameters can have. A value parameter has a type there, but no value yet:

```js
class Counter<N: uint32> {
  value: uint.<N> = 0;
  add(by: uint.<N>): uint.<N> {
    this.value += by + 1;   // 1 is a uint.<N> here
    // const s: string = N; // TypeError: N is a uint32
    return this.value;
  }
}

function width<N: uint32>(value: uint.<N>): uint32 {
  return N;
}

new Counter.<8>().add(1);   // 2
width((5 := uint16));       // 16, since N is found from the argument
```

This holds in every member of a class: in its fields, accessors, static members and constructor as well as in its methods.

## Which type does an expression have that names a value parameter?

| Must hold | Its domain | A literal that takes the type beside it | Unknown until it has a value |
| --- | --- | --- | --- |
| A mistake with `N` is found where it is written | Yes | Yes | No |
| One check of the body holds for every argument | Yes | No, whether a value fits depends on the argument | Yes |
| `N: uint32` works like `const n: uint32` | Yes | No | No |
| `Reflect.typeOf(N)` and the checker agree | Yes | No | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Its domain** | `N` completes as a `uint32`. Beside a `number` it is written `number(N)`, or declared `N: number` | In Rust, `const N: usize` is a `usize`. In Swift, `let N: Int` is an `Int` | A constant of a known type | One rule for constants and parameters. Nothing is kept alive | **Chosen.** |
| A literal that takes the type beside it | `length === N` works for any domain, and `const x: uint8 = N` until an argument doesn't fit | C++ converts it, and checks every instance of a template | The same | Needs a check of the body for each argument | Rejected. |
| Unknown until it has a value | Every mistake shows when the program runs | None found | The same | Sound, but the domain is written in the declaration | Rejected. |

## Does a literal fit a type whose width is open?

`5` is a `uint8` and a `uint16`, and 300 is a `uint16` only. In a function over `uint.<N>` neither is known.

| Must hold | Refuse it if no width holds it | Refuse it unless every width holds it | Refuse every literal | Check it for each argument |
| --- | --- | --- | --- | --- |
| `value + 1` can be written | Yes | For a `uint.<N>`. An `int.<1>` doesn't hold 1 | No | Yes |
| `-1` for a `uint.<N>` is found where it is written | Yes | Yes | Yes | Yes |
| No value is ever changed without a message | Yes, 300 throws a RangeError where `N` is 8 | Yes | Yes | Yes |
| One check of the body holds for every argument | Yes | Yes | Yes | No |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness and reference liveness | Decision |
| --- | --- | --- | --- | --- | --- |
| **Refuse it if no width holds it, and check the rest when it runs** | Generic code uses literals as other code does | Swift accepts any literal in a function over `FixedWidthInteger`. There [-1 became 0 for an unsigned type](https://forums.swift.org/t/negative-integer-literal-converted-to-generic-unsigned-integer-type-without-warning/55883), which was reported as a bug, so the check matters | The literal is a constant of each specialization | The type of the result is known, and a value that doesn't fit is an error | **Chosen.** |
| Refuse it unless every width holds it | 0 and 1 work for a `uint.<N>`, and only 0 and -1 for an `int.<N>`. The rest needs a `where` clause | Rust asks for a trait such as `From<u8>`, which has the same limits | The same | Sound, and nothing is left for later | Rejected, as runner-up. |
| Refuse every literal | `value + uint.<N>(1)` | Rust for an unbounded `T` | The same | Sound | Rejected. |
| Check it for each argument | The error stands where the function is applied, not where the mistake is | C++ and Zig | Each instance is checked again | Two checks of one body, and errors in code that the caller can't change | Rejected. |

[Counts](counts.md#does-a-value-parameter-decide-it) has the rule for a counter that is compared with a value parameter.
