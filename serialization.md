# Serialization

This extension specifies how typed values cross I/O boundaries: JSON parsing and stringification, structured clone, and binary layout. It exists because every network response, config file, and stored record is a place where untyped data enters a typed program, and today that boundary costs twice - once to build an intermediate untyped object graph and once to walk it validating and converting. With runtime types the parser can validate while it parses and write directly into the final typed representation, so the boundary check that makes the program safe is also what makes it fast.

The pieces this builds on: [primitive metadata](primitivemetadata.md) supplies per-field constraints and their `validate`/`describe` hooks, [dependent record types](dependentrecordtypes.md) supply cross-field `where` clauses checked at boundaries, [decorators](decorators.md) supply reflection over fields, and the member memory layout section of the main proposal supplies the physical layout that parsing targets.

## Typed JSON Parsing

The generic overload of `JSON.parse` takes a document and returns a value of the requested type.

```js
JSON.parse.<T>(text: string): T
```

```js
type ServerConfig = {
	host: string.<{ pattern: /^[a-z0-9.-]+$/ }>,
	port: uint16,
	timeout?: float32.<{ bounds: 0<.. }>,
	tls: boolean,
	certificate?: string
} where !this.tls || this.certificate != undefined;

const config = JSON.parse.<ServerConfig>(text);
config.port; // uint16, already range-checked by the type itself
```

After converting the input to text, the parser checks the complete document's syntax before running any schema conversion, initializer or validation hook. Each field then crosses its declared type boundary. Metadata constraints apply to the converted field, and the completed object is checked against its `where` clause. The integer type itself constrains `port`, so supplying `65536` for this `uint16` field is a TypeError.

When the schema builds a fresh ordinary structural object, retain the declared storage type for each supplied or defaulted data property. Retain [index signatures](index-domains.md) even on an empty result. A later insertion through an alias must satisfy them. Publish the retained types after construction succeeds without rereading the result or repeating validation. Ordinary untyped parsing keeps its usual behavior.

An object intersection that canonicalizes to a single shape uses the ordinary object conversion. An [intersection that must retain separate arms](index-domains.md#when-can-object-intersections-merge) still has no typed JSON conversion. For example, a named exception in one arm cannot cancel a conflicting requirement in another arm when JSON supplies an enumerable own field. The parser rejects a remaining intersection target even if the document omits that field.

### Value mapping

JSON has six value forms and each maps onto the type system directly. An object maps to an interface, type literal, or class; an array maps to `[].<T>`, to `[N].<T>` (the length must equal `N` or it's a TypeError), or to a tuple type, whose positions type the elements one by one and one of whose admitted lengths the array's length must be; a string maps to `string` and runs any `StringBounds` metadata; `true`/`false` map to `boolean`; `null` maps to a nullable union member; and an absent property maps to an optional `?` member. Anything else is a TypeError.

The tuple target is what types a heterogeneous row - `[uint32, string, float32]` for a record, `[float64, float64]` for a coordinate pair - which an array type cannot, since its one element type would have to be the union of the positions and would lose the order.

An absent optional member takes its declared default where it has one and otherwise stays absent, since a default is written where a value is built, which a parse is, and a member with no default has nothing to write. A short array against a tuple type takes the trailing positions' declared defaults by the same rule, and a position with no default that the array doesn't supply is a TypeError. A class target is the one place where a field the document omits and the declaration doesn't default still gets a value: the layout has a slot for every field and absence isn't representable in it, so the field's type default fills it, which is what the class section below assumes.

### Sized integers use the digits in the document

A `uint64` identifier can use all 64 bits. For every `int.<N>` and `uint.<N>`, including the named widths, the parser reads the signed decimal value of the number token exactly. The result has the requested type. A nonzero fractional remainder or a value outside the target range throws a TypeError at that position. No intermediate rounding, truncation or wrapping is allowed.

```js
type AccountId = { id: uint64 };
const a = JSON.parse.<AccountId>('{ "id": 18446744073709551615 }');
String(a.id);                               // "18446744073709551615"
JSON.parse.<uint8>('1.20e1');               // 12
JSON.parse.<uint8>('255.00000000000001');   // TypeError
JSON.parse.<uint8>('1e-9999');              // TypeError
JSON.parse.<int64>('-0.0e1000');            // 0
```

The decimal point and exponent determine the mathematical value. Both signs of zero give the target integer zero. A parser can locate the first and last nonzero digits and bound the exponent by the token length and the target width before accumulating an integer. Even `1e999999999` needs no enormous power of ten.

The token belongs to the **supplied position**. Array indices, tuple positions and decoded object keys select the corresponding entry of the [JSON Parse Record](https://tc39.es/ecma262/#sec-json-parse-record). For duplicate names the last definition supplies both the value and the digits. Paths in diagnostics are only for display. A key named `"a.b"` and a member `b` nested in `a` cannot share a token.

```js
const pair = JSON.parse.<[uint64, uint64]>('[9007199254740992, 9007199254740993]');
pair[0] === pair[1]; // false

const last = JSON.parse.<AccountId>('{"id": 1.5, "\\u0069d": 9007199254740993}');
String(last.id); // "9007199254740993"
```

A missing member with a [declared integer default](declared-integer-defaults.md) already has a value formed at its declared type. For `type Row = { id?: uint64 = 9007199254740993 }`, both `JSON.parse.<Row>("{}").id` and `Composite.<Row>({}).id` give the exact integer 9007199254740993. A supplied `id` uses its own input.

A default, an inherited value or a later replacement has no digits from the document. A write ends the original association even if the replacement Number compares equal after rounding. Deletion and conversion to an accessor also end it. An attribute-only change preserves it. A previously read field keeps the source captured with its value. Reference and shared targets apply the same integer rule at the target, without granting a reference, extending a borrow or bypassing a liveness check.

Ordinary `JSON.parse`, its reviver, `any` and `number` keep their Number semantics. A floating-point target uses its existing rounding rule. The extension separately calls for exact `decimal128` and `bigint` input. Those conversions remain outside the current sized-integer specification.

### Array storage and tuple positions

An engine can write a `[].<T>` field over a typed class or value type directly into contiguous storage. It can also retain a private table of token ranges while building ordinary values. Either strategy must preserve syntax error precedence, the winning keys and the order of observable effects. Tuple rest elements use the receiving position's type. A missing trailing position takes its converted declared default.

```js
value class Vertex {
	x: float32;
	y: float32;
	z: float32;
}
interface Mesh {
	name: string;
	vertices: [].<Vertex>;
}
const mesh = JSON.parse.<Mesh>(text);
```

### Classes as targets

`JSON.parse.<T>` builds a class by the rule an object literal converted to it follows, so the two ways to make an instance from named fields agree. A class with no constructor in its chain, and a value class, is filled from the parsed object: each key names a field and its value converts at the field's type, a field the text omits takes its initializer or its type's default, as a literal's does, and a key no field has is a TypeError. Nested classes, arrays of them and the one class of a union with `null` fill the same way, and the instance is sealed as a constructed one is. Class `where` clauses run once the instance is filled, as the construction boundary.

```js
class Vertex { x: float32 = 0; y: float32 = 0; z: float32 = 0; }
const v = JSON.parse.<Vertex>('{ "x": 1, "y": 2 }'); // z is 0
JSON.parse.<Vertex>('{ "x": 1, "w": 2 }'); // TypeError: unknown key "w"
```

A class held by reference that declares a constructor says how it is made, and text from outside the program does not go around it: it is built only by a conversion it declares from the parsed object, and is otherwise refused, before running where the type argument names it. This is Java's deserialization hazard avoided as Kotlin's serialization avoids it, by running code the class wrote; Rust's serde likewise builds only a type that opts in.

```js
class Account {
	readonly id: uint64;
	balance: decimal64;
	constructor(id: uint64, balance: decimal64) { /* validates */ this.id = id; this.balance = balance; }
	operator Account(o: { id: uint64, balance: decimal64 }) { return new Account(o.id, o.balance); }
}
const a = JSON.parse.<Account>('{ "id": 1, "balance": 2.5 }'); // through the declared conversion, so the constructor runs
```

Ordinary conversion selection chooses the constructor or operator. Only that conversion runs. When it binds a supplied member to a sized integer, that member uses the document's digits. In the example, the parameter's `id: uint64` can receive the maximum `uint64`. A parameter declaring `id: number` sees a Number, and an `any` parameter receives ordinary data. Extra keys follow ordinary parameter binding. User code cannot recover the digits by passing a saved object to a later conversion.

### Enums

An enum target compares the input with the enumerators in the underlying type and returns the matching enumerator. For a sized integer underlying type both admission and comparison are exact. Adjacent `uint64` members remain distinct. A value matching no member is a TypeError.

```js
enum Role: string { Admin = 'admin', User = 'user' };
type Session = { user: string, role: Role };
JSON.parse.<Session>('{ "user": "a", "role": "admin" }'); // role: Role.Admin
```

### Unions

For a JSON number, an explicit `number` or `any` member already admits the ordinary value. Otherwise the narrowest directly declared sized integer that holds the exact token wins, with unsigned first at equal width. This is the integer preference used at ordinary union boundaries. It makes `uint64 | float64` and `float64 | uint64` both read `9007199254740993` as the same `uint64`. A schema that includes `number` instead explicitly allows Number rounding.

If no such integer fits, the remaining alternatives are tried in canonical member order. The first successful conversion supplies the result. Token kind and object structure often distinguish the alternatives. A value like `1.00000000000000001` fails both `uint8` and `uint64` but can still be accepted by a floating-point alternative. If an earlier attempt changed a property, the next attempt reads its current value.

```js
type Id = uint32 | string; // token type discriminates
type Shape = { radius: float32 } | { w: float32, h: float32 }; // structure discriminates
```

### Unknown keys

Typed objects are sealed, and parsing honors that: a JSON key with no corresponding field is a TypeError. A type opts into open data explicitly with an index signature, which is also how fully dynamic JSON is written:

```js
// JSON.parse.<ServerConfig>('{ "host": "a", "port": 1, "tls": false, "extra": 1 }');
// TypeError: unknown key "extra" for type ServerConfig

type LooseConfig = { host: string, [key: string]: any };
const anything = JSON.parse.<{ [key: string]: any }>(text);
```

### Errors

Malformed JSON throws a SyntaxError as it does today. Well-formed JSON that fails the type is a TypeError whose message names the JSON path, the expected type, and the failed constraint, using each meta type's `describe` hook. The typed catch clauses from the main proposal separate the two:

```js
try {
	return JSON.parse.<ServerConfig>(text);
} catch (e: SyntaxError) {
	// not JSON at all
} catch (e: TypeError) {
	// JSON, but not a ServerConfig; e.message like:
	// "at .timeout: expected float32 in 0<.., got -1"
}
```

The typed overload takes no reviver. The ordinary two-argument overload continues to expose ordinary values and reviver context. The typed overload keeps its source associations private.

## Typed JSON Modules

A JSON module import can annotate its binding, validating the module once at evaluation with the same machinery, using the typed-import form specified in the main proposal's import types section. A failure is a load-time TypeError identifying the file and path:

```js
import config: ServerConfig from './config.json' with { type: 'json' };
```

## JSON.stringify

`JSON.stringify` learns the new types on the output side. The numeric value types emit plain number tokens, with `int64`, `uint64`, `decimal128`, and `bigint` emitting their full digits - valid JSON, though a note of caution: consumers parsing with an untyped double-based parser will round them, so string-encoding via a decorator remains the interop-safe choice for foreign endpoints. `bigint` serializing to digits is a behavior change from today's TypeError, in the same spirit as the `BigInt` change in the type propagation section. Enum values stringify as their underlying value. Typed class instances stringify their fields in declaration order, which is well-defined because the layout is; `toJSON` is respected as always, and that remains the hook for custom formats.

```js
const id: uint64 = 18446744073709551615;
JSON.stringify({ (id: uint64): id }); // '{"id":18446744073709551615}'
JSON.stringify(10n); // '10', previously a TypeError
```

Types with no natural JSON form, like `rational`, `complex`, and the SIMD types, are a TypeError to stringify without a `toJSON`, rather than silently choosing an encoding.

## Composites

A [composite](composites.md) is data on the wire and interning is not: it is an identity within one heap, not a serialization format. A record composite stringifies as a JSON object and a tuple composite as a JSON array, which needs no rule, since one is an object of own enumerable properties and the other is an array.

A typed parse of `Composite.<T>` validates the document against `T` before interning. The key includes each stored type and its full payload. For a `uint64` member, `9007199254740993` and `90071992547409930e-1` denote the same integer and intern together. The adjacent integer `9007199254740992` stays distinct. Equal documents can therefore be compared with `===`.

```js
interface ServerConfig { port: uint16; host: string; }

const a = JSON.parse.<Composite.<ServerConfig>>(text);
const b = JSON.parse.<Composite.<ServerConfig>>(text);
a === b; // true, one interned object
```

`Composite` unparameterized is a TypeError as a parse target: it states no shape to validate against. Absent optional members and short tuples follow the default rule above, so a parsed composite interns with the typed creation of the same data.

## structuredClone and Typed Values

Within an agent cluster, `structuredClone` preserves types: a typed class instance clones to an instance of the same class with the same layout, which for classes containing only value types is a memory copy with no per-field work. Its fields are cloned, its private fields copied, and no constructor runs. A typed class over a built-in clones the built-in's part as HTML clones it, and fails where HTML does. A class that is not typed has no layout to keep, so its instance comes back as HTML says, a plain object, and the call is typed `any` for it. `[N].<T>` arrays clone, and transfer, like the TypedArrays they interoperate with. A `shared` array is already shared and is passed by reference rather than cloned. A composite clones as its kind and contents and is re-interned on arrival, so equality is preserved within each heap - two messages carrying equal composites arrive `===` - and never across heaps, whose registries are disjoint. Between threads none of this is usually needed - the [threading](threading.md) extension's shared heap means a thread shares an object by referencing it - but `structuredClone` remains available for deliberate snapshots.

Outside the agent cluster, in persistence like IndexedDB or messages to another process, type identity can't be assumed on the other side, so values are stored structurally as untyped data. Reading typed data back is then an ordinary boundary: the host API or the program casts with a target type, and the same validation that backs `JSON.parse.<T>` runs. Hosts are encouraged to expose that directly, e.g. a typed read like `store.get.<Player>(key)`.

## Binary Layout

The main proposal already contains the primitives for binary serialization: a typed class has a defined layout from its declaration order and the member memory alignment and offset rules, `T.byteLength` and a field's reflected `offset` expose that layout as compile-time constants, `@packed` removes the natural alignment padding so members land at the byte offsets a format specifies, placement `new` constructs instances inside an existing buffer, array views alias a class's memory as `[].<uint8>`, and the `@endian` decorator fixes byte order for wire formats. Writing a typed value to a socket is therefore a view and a copy, and reading one is a placement `new` over the received buffer followed by the type's boundary validation - the where clauses and metadata checks are what make a raw byte reinterpretation safe to hand to the rest of the program. Schema evolution across versions is deliberately left to userland, where decorators and reflection can record versions and migrations; the language's guarantee is only that a given class declaration has one layout.

## Strings at a Binary Boundary

A ```string``` has no layout — its size is a property of the value, not of the type ([memory layout](memorylayout.md)) — so a string held in a fixed-width record or written to a wire format is held as bytes. Three operations convert between the two:

```js
String.fromUtf8(bytes: Span.<uint8>): string   // decode every byte given
value.toUtf8(into: Span.<uint8>): uint64       // encode, return bytes written
value.utf8Length: uint64                       // bytes the encoding would take
```

The write side is a method on the *string* and takes its target as a parameter, which is forced rather than stylistic: a ```[N].<uint8>``` coerces to a ```Span.<uint8>``` at a boundary, and a parameter is a boundary where a method's receiver is not. It also makes the pair read as the inverses they are.

```js
const slot: [16].<uint8>;
'hello'.utf8Length;        // 5
'hello'.toUtf8(slot);      // 5
String.fromUtf8(slot);     // 'hello\0\0\0…' — every byte, including the padding
```

**Bytes, not code units.** A layout needs a byte count, and UTF-8 is the encoding whose byte count survives a boundary. ```length``` still counts UTF-16 code units, and the two differ wherever the text leaves ASCII: one astral code point is two code units and four bytes.

**Nothing truncates.** A value whose encoding does not fit is a TypeError, and nothing is written — a partial write would leave a record holding the front of one value and the back of another. This is the same refusal a numeric literal gets from a type that cannot represent it, and it is what keeps a fixed-width string away from ```strncpy``` and ```CHAR(n)```.

**Well-formed only.** A JavaScript string may hold an unpaired surrogate, which has no UTF-8 encoding at all. Both ```toUtf8``` and ```utf8Length``` refuse one rather than emitting WTF-8 or a replacement character; ```isWellFormed()``` asks and ```toWellFormed()``` is the explicit escape.

**Decoding is strict**, and refuses the four laxnesses a decoder is usually guilty of: a truncated sequence, an overlong encoding (```C0 80``` for U+0000 is the classic, and lets one code point have several spellings), a surrogate encoded as three bytes (CESU-8), and a value above U+10FFFF.

A record with a fixed-width name field is the case this most often serves, and [fixed-length strings](examples/fixedstring.md) works it through.

**The codec does not trim.** A zero byte decodes to U+0000 like any other. Padding is a property of a *format*, so it belongs to whatever overlays the bytes — which is what lets one codec serve a zero-padded record, a length-prefixed wire format, and a tag with no padding convention at all. The [binary packet](examples/binarypacket.md) writer and the [serializer](examples/serializer.md) both length-prefix and both predate this; either could use ```toUtf8``` where the bytes must be UTF-8 rather than code units.

## Interaction with Decorators and Reflection

Wire-name mapping, field omission, and versioning stay in userland. The [dependent record types](dependentrecordtypes.md) document shows the pattern: an `@field('wireName')` decorator records mappings into class metadata and a reflective `serialize`/`deserialize` walks them. `JSON.parse.<T>` itself maps JSON keys to same-named fields only. An open direction is a standard decorator vocabulary the native parser understands, so renamed fields keep the fused fast path instead of falling back to reflective code.

## Streaming

A large JSON array shouldn't have to be resident in memory as text and again as values. `JSON.parseStream` takes a stream of chunks and, for a top-level array type, yields each element as it completes, validated:

```js
JSON.parseStream.<T>(stream: AsyncIterable.<string | [].<uint8>>): AsyncIterator.<elementType(T)>
```

```js
type Reading = { sensor: string, value: float32, at: Temporal.Instant };

for await (const reading: Reading of JSON.parseStream.<[].<Reading>>(response.body)) {
	// Each element is validated as it completes; the array is never materialized
	record(reading);
}
```

```elementType(T)``` is the array type's element, so `parseStream.<[].<Reading>>` yields `Reading`; for a non-array `T` it is `T` itself. A malformed chunk throws a SyntaxError from the iterator, and an element that fails its type throws a TypeError naming the index and path, both surfacing at the `for await` that pulled them. Streaming a non-array top-level type yields exactly one value when the stream ends, which is the degenerate case rather than an error.

## Host APIs

Host APIs that produce values from bytes should adopt the same overload shape rather than each inventing one. The pattern is a generic parameter naming the expected type and a rejection type that includes the parse and validation failures:

```js
class Response {
	json<T: type = any>(): Promise.<T, SyntaxError | TypeError> { /* … */ return undefined; }
	text(): Promise.<string, any> { /* … */ return undefined; }
}

const config = await (await fetch('/config.json')).json.<ServerConfig>();
```

The same shape applies to `structuredClone.<T>(value)`, to storage reads such as an IndexedDB `get.<Player>(key)`, and to `WebSocket` message events over binary or text frames. These are specified by their host, not here; what this document fixes is the shape they should copy, so that a validated read looks the same wherever the bytes came from.
