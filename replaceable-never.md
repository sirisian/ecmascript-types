# A `never` function that can be replaced

A function declared to return `never` ends the path that calls it. In a module nothing can replace a function declaration, so that is a fact. In a Script it isn't: any code that the checker doesn't know can run `globalThis.fail = () => 5`, and test code does exactly that.

```js
function fail(): never { throw new Error('x'); }

function g(c: any): uint8 { c(); fail(); }     // loads

function h(c: any, s: string | null): string {
  c();
  if (s === null) fail();
  return s;                                    // a string, as far as the program says
}
```

Both load in a Script as they do in a module. What rests on the call is only what the program *says*: nothing after it is called dead, and no check is left out. If a mock lets `fail` return, `g` throws where its body ends, and `h(…, null)` throws at `return s`. `await stop()` for an `async function stop(): Promise.<never>` follows the same rule.

What is wrong either way is still refused, like `return 'x'` after the call in a function that promises a `uint8`.

## What does a written `never` still count for after an unknown call?

| Must hold | Nothing | It ends the path | It ends the path, and the call throws if it returns | It only holds back the missing return | A typed global can't be replaced | Judge both ways |
| --- | --- | --- | --- | --- | --- | --- |
| `g` loads in a Script, as in a module | No | Yes | Yes | Yes | Yes | Yes |
| `h` loads, and so does the `await` form | No | Yes | Yes | No | Yes | Yes |
| A test may replace `fail` with a mock that returns | Yes | Yes | No | Yes | No | Yes |
| No function gives a value outside its written type | Yes | No | Yes | Yes | Yes | Yes |
| What is wrong either way is still refused early | Yes | Yes | Yes | Yes | Yes | Yes |

| Direction | Ergonomics | Prior art, including Rust | Real-engine performance | Correctness | Other | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Judge both ways. After such a call the checker refuses only what is wrong whether or not it returns. The checks that rest on it stay in the program** | `g` and `h` load. If a replaced `fail` returns, `g` throws at its end and `h` throws at `return s` | Kotlin [adds a throw](https://github.com/jacoco/jacoco/issues/1589) after such a call. Rust accepts `fail();` for `-> !`, where nothing can replace it | One check at an end or a `return` that is normally never reached | Claims nothing about the replaced function. The checker waits like this for an import that it doesn't know yet, too | One rule for the end of a body, for narrowing and for `await` | **Chosen** |
| It only holds back the error about the missing `return` | `g` loads, and `h` is still refused | As above | The same | Sound | - | Rejected |
| Nothing | The same line is refused in a Script and accepted in a module | None found | Nothing extra | Refuses a program without proof that it is wrong | - | Rejected |
| It ends the path, and the call throws if it returns | Works everywhere, except for a mock | Kotlin | One instruction after each such call | Sound, but a program that replaces `fail` runs today and would throw | - | Rejected, as runner-up |
| It ends the path, without a check | The same, and a wrong value passes on silently | TypeScript trusts a declared function here | Nothing extra | A replaced `fail` would run code that the checker called dead | - | Rejected |
| It always holds, because a typed global function can't be replaced | The simplest to explain | TypeScript refuses `fail = 5` (2630) | Global functions become constants, which engines like | Changes what a Script's functions are | Breaks the common way to patch a global | Rejected |
