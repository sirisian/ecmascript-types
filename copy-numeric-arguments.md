# Numeric arguments to array copies

An array can preserve an integer that a Number cannot distinguish from its neighbor. Switching from an indexed assignment to a copying method should preserve the same integer when both take the value at the same type.

```js
const id = 9007199254740993;
const ids: [1].<uint64> = [1];
const replaced = ids.with(-1, id);
const inserted = ids.toSpliced(0, 1, id);

String(replaced[0]); // "9007199254740993"
String(inserted[0]); // "9007199254740993"
String(ids[0]);      // "1"
inserted.push(id);   // OK, the copy can grow
```

The [rules for numeric arguments to mutations](array-numeric-arguments.md) also govern how a copying call gets its inputs. Use the function selected by ordinary lookup and the argument that actually reached a receiving position. This includes a computed key, an optional call that runs, and an original method installed under another name. Look up the method once. Retain eligible sources across argument evaluation, including eligible fresh spread elements at the indices actually read. Never repeat a getter, an import read, a condition or an iterator step.

An ordinary replacement gets its ordinary arguments. A declared replacement uses its own signature. A value forwarded through `call` or `bind` has already passed through another call. An input held in `any` or `number` has already become a value too. In each case `uint64(id)` explicitly supplies the exact value where needed. Erasing the receiver alone leaves its actual storage in place.

## What a completion can promise

| Receiver | `with(index, value)` | `toSpliced(start, skipCount, ...items)` |
| --- | --- | --- |
| `[].<T>` | Replace at `T`. Return `[].<T>`. | Insert at `T`. Return `[].<T>`. |
| `[N].<T>`, including a placed array | Replace at `T`. Return `[N].<T>`. | Insert at `T`. Return `[].<T>`, even for equal counts. |
| `Span.<T>` or `ReadonlySpan.<T>`, including a stated length | Replace at the exposed `T`. Return `[].<T>`. | Insert at the exposed `T`. Return `[].<T>`. |
| Tuple with only positional storage | Replace at the occupied position's type. Preserve a guaranteed finite shape. An unbounded rest gives the result no shape. | Accept ordinary arguments. Return an ordinary array. |
| Ordinary array or array-like | Ordinary arguments and array result. | Ordinary arguments and array result. |

Suggest the slot or element at a value position. Keep index and count suggestions independent. A static error requires proof of the selected function and its contract. A runtime check still applies when an editor cannot prove the callee. If the receiver has a separate homogeneous contract, use that contract where applicable. A tuple's search union alone proves no such contract.

```js
const id = 9007199254740993;
const pair: [number, uint64] = [1, 2];
String(pair.with(0, id)[0]);          // "9007199254740992"
String(pair.with(-1, id)[1]);         // "9007199254740993"
String(pair.toSpliced(1, 1, id)[1]);  // "9007199254740992"
```

For `with`, consider each position the normalized index can actually reach. A repeated finite run contributes its count of positions. A negative index counts back from the occupied end, including any anchored suffix. In `[uint64, uint8 = 1]`, `-1` can select either numeric type. The source `5` fits both, while `300` fails the second. Check the source separately in each context. A proved out-of-range index leaves the runtime range error intact. Choosing the replacement type and retaining the result's shape are separate decisions.

## Where effects occur

1. Evaluate the receiver, method and arguments as usual. Keep the chosen function across reentry. Capture the length and perform the method's ordinary index and count coercions. A coercion can establish a storage contract.
2. Determine the copy's contract once, after those coercions and any species construction, before reading source elements or converting a supplied element. A getter can replace itself with a valid typed data property, give its array a type and still return a string. Attaching the new type to the earlier copy would misdescribe that string.
3. For `with`, reject an invalid index before converting the replacement. Take the replacement before the first source read. Copy the remaining positions in order. Never read the old occupant.
4. For `toSpliced`, preserve the difference between no arguments, a start only and an explicit `undefined` count. After checking and allocating the result length, copy the prefix, take each inserted item in order, then copy the suffix. A throwing prefix getter precedes an invalid insertion. An invalid insertion prevents a suffix getter from running. Never read the removed positions.

## Window copies and liveness

```js
const a: [].<uint64> = [1];
const view: ReadonlySpan.<uint64 | string> = a;
const b = view.with(0, "label");
b.push(uint64(2));
String(a[0]); // "1"
```

The owned result carries the exposed element type even after passing through `any`. This also holds for `slice`, `filter`, `toSorted` and `toReversed`, including empty copies. A window's `concat` already takes contributions at its exposed type. Mapping and flattening have their own result rules. Inline values are copied. Ordinary references still refer to their objects.

A window index is present by its bounds. Asking whether it is present need not fetch it. A contributing read checks the source's current validity and reads once. If an untyped alias can change an element, require the retained value to belong to the exposed type. A string returned for a `uint64` slot fails even if a new value could be explicitly constructed from it. A disappearing index during `filter` still gets its presence test. A `slice` of a selected window range must read each position or fail, since a missing element cannot silently become a hole in typed storage.

The result owns its storage. Replacing or removing every element can finish without a read, even after relocation, provided length and index processing succeed. A subsequent read through a stale window still fails. A new derived view would require validation even for an empty range because it would convey access to the original allocation. A retained inline element still needs its enclosing checks when copied. Regrowth can restore byte coverage. It cannot restore an old allocation generation.

## Decisions

[Rust integer literals](https://doc.rust-lang.org/reference/expressions/literal-expr.html#integer-literal-expressions) illustrate contextual numeric types. [Rust slice copying](https://doc.rust-lang.org/std/primitive.slice.html#method.to_vec) gives owned storage of the element type, with Rust's cloning semantics. [Rust vector splicing](https://doc.rust-lang.org/std/vec/struct.Vec.html#method.splice) takes replacements of the vector element type and mutates the vector. [ECMAScript `with`](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.with) and [`toSpliced`](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.tospliced) supply observable JavaScript sequencing. The proposed conversion steps are specific to runtime types.

### Which type governs a copy?

| Direction | Completion and wrong guesses | Prior art and limits | Production cost | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Leave inputs as ordinary Numbers or require explicit conversion | A suggested `uint64` can lose a digit unless the user repeats the type. | JS copies values. Rust infers eligible literals. | No additional call guard. | Preserves reads but loses an eligible source. | Reject as the default. Explicit conversion remains useful across forwarding. |
| Use the receiver's full shape or a union of all its slots | Suggests fixed lengths that can change or types a slot cannot hold. | Rust arrays have a fixed length. Its homogeneous vectors lack positional tuples. | Reuses a shape at the cost of invalid storage assumptions. | Can misstate the target slot and transfer a view's restrictions. | Reject. Neither a read union nor an extent proves the output shape. |
| Convert only the inserted arguments | The first read works. The next write can silently violate the suggested type. | Rust vectors retain the element type. | Cheap insertion but inconsistent store caches. | Leaves the new allocation unprotected. | Reject. Empty copies would still lose their type. |
| Infer from the first item, eventual binding or final source type | Completion depends on data, later uses or a getter. | Rust uses type constraints before execution. | Scans or late shape changes inhibit specialization. | Empty and heterogeneous results and reentrant changes defeat the inference. | Reject. A late type can describe different values. |
| **Use the established destination and preserve only the resulting guarantees** | Suggest the selected slot or homogeneous item. Users can depend on later writes. | Rust supplies contextual types and owned copies. JS supplies dynamic lookup. | Guard intrinsic identity and storage once. Specialize the result layout without new input object fields. | Preserves the exposed type, ownership and independent liveness. | **Recommend.** This handles erased receivers and empty results uniformly. |

### When should a supplied value be converted?

| Direction | Completion and wrong guesses | Prior art and limits | Production cost | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| At lookup or argument evaluation | An error can precede a later argument or an invalid index. | Rust has no JS-style index coercion. | Simple if the destination is fixed. | Misses types established during coercion and can run ahead of reference checks. | Reject. Changes effects. |
| At the output index in both copy loops | Seems uniform, but a leading getter can mask a bad `with` replacement. | JS specifies reads. Rust has no comparable dynamic replacement check. | One loop per method. | Moves the existing `with` check across source accesses. | Reject. Changes established failure order. |
| Convert all insertions before reading, or repair the finished copy | Misorders a prefix or suffix failure. | Rust splice consumes a typed iterator. JS interleaves contributions. | Eager temporaries or a second pass. | Can skip a required read or read after a conversion failure. | Reject both placements. |
| **Fix the contract before source reads and convert at each method's receiving step** | A wrong index, prefix failure and bad input have predictable priority. | Rust supplies the typed input analogy only. JS fixes the read order. | Retain call-local operand metadata and a stable result layout. | No replay, retroactive typing or early borrowing. | **Recommend.** Separate contract selection from value conversion. |

### How should an uncertain tuple position be checked?

| Direction | Completion and wrong guesses | Prior art and limits | Production cost | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Index declaration entries or accept any member of their union | Suggests a neighboring type inside a run. | Rust tuples have fixed, explicit positions. | Cheap lookup. | Misses shifted suffixes and accepts an invalid replacement. | Reject. Entries need not be positions. |
| Intersect all types before checking a literal | Can reject `5` for two valid numeric targets. | Rust literals acquire a type from each context. | Cheap once canonicalized. | An empty value-type intersection loses contextual conversions. | Reject as a literal rule. |
| Expand all lengths and occupied slots | Precise only when expansion terminates. | Rust's fixed arrays admit a single length. | Work grows with declared counts. Unbounded rests do not terminate. | Can exhaust resources before any access. | Reject. Checking should depend on the declaration size. |
| Defer every ambiguous position | Loses useful errors for a known invalid choice. | Rust generally resolves tuple positions statically. | Moves all checks to the execution path. | Safe with runtime guards, but weakens proved calls. | Reject as a blanket policy. |
| **Compute reachable runs and check each receiving type** | Suggest the common choices. Flag a value that cannot work at every possible slot. | Rust contextual inference helps with numeric fits. JS indices can remain dynamic. | Intersect index ranges with compact runs. Resolve the actual slot once. | Honors omitted positions and retains runtime checks without inspecting storage. | **Recommend.** Defer when the method or destination proof is unavailable. |

### Which source checks survive?

| Direction | Completion and wrong guesses | Prior art and limits | Production cost | Types and liveness | Other consequences and decision |
| --- | --- | --- | --- | --- | --- |
| Validate or scan every source before copying | A removed getter or stale unused slot unexpectedly blocks a copy. | Rust safe borrows preclude many stale sources. JS copying can skip positions. | Potential extra scan. Reentry still needs later guards. | Can read skipped storage or change the first failure. | Reject. A view derivation has a stronger obligation. |
| Trust the captured length and type throughout | A seemingly typed result can contain a string or a hole. | Rust safe slices exclude arbitrary untyped writes. | Fast path with insufficient guards. | Misses relocation, shrinkage and alias replacement. | Reject. Initial admission cannot prove future reads. |
| Reconvert every retained item | A getter returning the wrong type can appear valid. | Rust cloning is distinct from coercing to a different type. | Redundant work and possible user conversions. | Can manufacture a value the source never held. | Reject. Only new supplied arguments receive conversion. |
| **Check actual accesses and retained values, then transfer no view authority** | A skipped slot stays unobserved. Later stores obey the promised element type. | Rust's owned copy is the useful analogy. JS callbacks can invalidate storage. | Hoist proven type checks. Guard generations and bounds across effects. | Preserves alias checks, independent ownership and the liveness of retained references. | **Recommend.** Check membership where the backing cannot guarantee it. |
