# Typed Regular Expressions

A regular expression literal supplies capture counts, names and participation information during parsing. A [pattern](patternmatching.md#regular-expression-patterns) can check group names and type the captured values without executing the matcher at check time.

## Pattern Types

The literal type is `RegExp.<Captures, Groups>`. `Captures` lists the numbered captures in source order and `Groups` describes the named ones. An attached object pattern uses the literal flags directly. The library sketches below also use a `Flags` parameter for calls through variables.

```js
const date = /(\d{4})-(\d{2})-(\d{2})/;
// date: RegExp.<[string, string, string], {}>

const named = /(?<year>\d{4})-(?<month>\d{2})/;
// named: RegExp.<[string, string], { year: string, month: string }>
```

A named group also occupies a numbered position, so it appears in both ```Captures``` and ```Groups```. A pattern with no groups is ```RegExp.<[], {}>```, which is the type of ```RegExp``` used without type arguments.

### Capture Types

A capture that can fail to participate in a match is ```string | undefined```. That covers optional groups, groups behind a quantifier that may match zero times, and groups in an alternation branch that isn't taken:

```js
const a = /(\d+)(\.\d+)?/;
// a: RegExp.<[string, string | undefined], {}>

const b = /(?:(cat)|(dog))/;
// b: RegExp.<[string | undefined, string | undefined], {}>

const c = /(?<protocol>https?):\/\/(?<port>\d+)?/;
// c: RegExp.<[string, string | undefined], { protocol: string, port: string | undefined }>
```

The rule is syntactic and decidable from the pattern alone: a group is non-optional when every path through the pattern that produces a match enters it exactly once.

## Match Results

A result pattern can read `0` for the whole match, then `1` through the number of captures, `length`, `input`, `index` and `groups`. Without named captures the value of `groups` is `undefined`. An optional capture has a present field whose value may be `undefined`. The `d` flag adds `indices`, with the same numbering and group names. Its pairs are `[number, number]` offsets in UTF-16 code units, ending just past the capture.

<!-- run -->
```js
function width(text: string): number {
  return match (text) {
    when /(?<first>.)/du { indices: { groups: { first: [let start, let end] } } }:
      end - start;
    default: 0;
  };
}
if (width("😀") !== 2 || width("x") !== 1 || width("xy") !== 0) throw new Error();
```

A bare test needs no observable result array. For a literal with known keys an engine can specialize the capture reads. Computed keys, rest objects and escaping values must still see the ordinary result and preserve identity.

### Library design for `exec`

The following library signatures explore carrying flags through method calls. Their third type argument and narrower index types are separate from the two-argument literal inference and the result patterns above.

```js
type RegExpExecArray<Captures: type extends [].<any> = [], Groups: type = {}, Flags: string = ''> = [string, ...Captures] & {
	index: uint32,
	input: string,
	groups: Groups
} & (Flags.includes('d') ? { indices: RegExpIndices.<Captures, Groups> } : {});

class RegExp<Captures: type extends [].<any> = [], Groups: type = {}, Flags: string = ''> {
	exec(value: string): RegExpExecArray.<Captures, Groups, Flags> | null;
	test(value: string): boolean;
	get source(): string;
	get flags(): Flags;
	get lastIndex(): uint32;
	set lastIndex(value: uint32);
}
```

Element ```0``` is always the whole match, so the result tuple is the captures prefixed with a ```string```. Indexing past the end of the tuple is a compile-time TypeError, and ```groups``` is a fixed-shape object rather than a null-prototype dictionary:

```js
const match = /(?<year>\d{4})-(\d{2})/.exec(input);
if (match != null) {
	const whole: string = match[0];
	const year: string = match[1];
	const month: string = match[2];
	// match[3]; // TypeError: index 3 is out of range for [string, string, string]
	match.groups.year; // string
	// match.groups.day; // TypeError: no group named 'day'
}
```

```exec``` returns a nullable union, so the null check is not optional; reading a property off the result without narrowing it is a TypeError, and the short-circuiting operators work as they do anywhere else:

```js
const year = /(?<year>\d{4})/.exec(input)?.groups.year ?? '0000';
```

### String Methods

```js
class String {
	match<C: type extends [].<any>, G: type, F: string>(pattern: RegExp.<C, G, F>): F.includes('g') ? [].<string> | null : RegExpExecArray.<C, G, F> | null { /* … */ return undefined; }
	matchAll<C: type extends [].<any>, G: type, F: string>(pattern: RegExp.<C, G, F>): Iterator.<RegExpExecArray.<C, G, F>> { /* … */ return undefined; }
	search(pattern: RegExp): int32 { /* … */ return 0; }
	split<C: type extends [].<any>, G: type>(pattern: RegExp.<C, G>, limit?: uint32): [].<string> { /* … */ return []; }
}
```

The ```g```-flag case is the conditional in ```match```'s return: with ```g``` in ```Flags``` the result is ```[].<string> | null```, since the per-match capture information isn't retained, and otherwise it is the full exec array. That difference is visible in the type, which is a good reason to prefer ```matchAll```:

```js
const all = input.matchAll(/(?<key>\w+)=(?<value>\w+)/g);
for (const m of all) {
	m.groups.key; // string, inferred through the iterator
}
```

## Replacement

The callback form of ```replace``` currently receives the whole match, then one argument per capture group, then the offset, the input, and possibly a groups object - a positional signature that no type system built on annotations can express. Here the captures are a typed rest parameter drawn from the pattern:

```js
class String {
	replace<C: type extends [].<any>, G: type>(
		pattern: RegExp.<C, G>,
		replacement: string | ((match: string, ...captures: C, offset: uint32, input: string, groups: G) => string)
	): string { /* … */ return ""; }
	replaceAll<C: type extends [].<any>, G: type>(
		pattern: RegExp.<C, G>,
		replacement: string | ((match: string, ...captures: C, offset: uint32, input: string, groups: G) => string)
	): string { /* … */ return ""; }
}
```

```js
const swapped = '2026-07-09'.replace(
	/(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})/,
	(match, year, month, day, offset, input, groups) => `${day}/${month}/${year}`
	// year, month, day: string. offset: uint32. groups: { year: string, month: string, day: string }
);
```

Named references in a string replacement are checked against ```Groups``` as well, so a typo fails at compile time rather than inserting the literal text:

```js
'a'.replace(/(?<x>a)/, '$<x>'); // 'a'
// 'a'.replace(/(?<x>a)/, '$<y>'); // TypeError: no group named 'y' in the pattern
```

## Flags

Flags that change the shape of a result are reflected in the type. The ```d``` flag adds ```indices```, a tuple parallel to the match with an optional ```groups``` of its own. Each entry is the index pair for the corresponding capture, so the shape is the capture tuple with every string replaced by its ```[uint32, uint32]``` position - a compile-time transform over the type, the kind the [generics](generics.md) document's compile-time functions make expressible, here called ```indexPairs```:

```js
// indexPairs rebuilds a tuple or object, replacing each member's string type with
// its index pair [uint32, uint32] and preserving optionality, so a capture typed
// string | undefined yields [uint32, uint32] | undefined.
type RegExpIndices<Captures: type extends [].<any>, Groups: type> = [[uint32, uint32], ...indexPairs(Captures)] & {
	groups: indexPairs(Groups)
};
```

```js
const m = /(?<year>\d{4})/d.exec(input);
if (m != null) {
	const [start, end] = m.indices[1]; // [uint32, uint32]
	m.indices.groups.year; // [uint32, uint32] | undefined
}
```

Without ```d```, reading ```indices``` is a TypeError rather than ```undefined```: the member is present in the exec type only when ```Flags``` contains ```d```. A capture typed ```string | undefined``` has its index entry typed ```[uint32, uint32] | undefined``` to match, which is exactly what ```indexPairs``` preserves.

The remaining flags don't change result shapes, but ```g``` and ```y``` make ```lastIndex``` meaningful and select the ```match``` overload above, and ```u```/```v``` are checked when the pattern is parsed, so an invalid escape is a compile-time SyntaxError at the literal.

## Dynamic Patterns

A pattern assembled at runtime has no literal to parse, so it takes the untyped shape - captures of ```string | undefined``` and an index-signature groups object:

```js
const dynamic = new RegExp(userSupplied);
// dynamic: RegExp.<[].<string | undefined>, { [key: string]: string | undefined }>
const m = dynamic.exec(input);
m?.[1]; // string | undefined
m?.groups?.['year']; // string | undefined
```

A program that knows more than the compiler can say so, and the assertion is checked when the ```RegExp``` is constructed. If the compiled pattern's group count or names disagree with the type arguments the constructor throws a TypeError, which is the ordinary runtime-types tradeoff: the check happens once, at the boundary, instead of at every read:

```js
const parser = new RegExp.<[string, string], { year: string, month: string }>(patternText);
// TypeError at construction if patternText doesn't have exactly these two named groups
parser.exec(input)?.groups.year; // string | undefined, typed thereafter
```

## Composing Patterns

Between a literal, whose shape is fully known, and a string assembled at runtime, whose shape is unknown, sits the common case: a pattern built from parts that are themselves known. Concatenating ```source``` strings loses the typing and silently breaks both operator precedence and backreference numbering. ```RegExp.template``` is a tagged template that composes parts and derives the result's type by parsing the composed pattern:

```js
const year = /(?<year>\d{4})/; // RegExp.<[string], { year: string }>
const month = /(?<month>\d{2})/;
const day = /(?<day>\d{2})/;

const iso = RegExp.template`^${year}-${month}-${day}$`;
// RegExp.<[string, string, string], { year: string, month: string, day: string }>

iso.exec(input)?.groups.month; // string | undefined
```

Six rules define it:

- Interpolating a ```RegExp``` splices its source wrapped in ```(?:...)```, which preserves precedence, and contributes its ```Captures``` and ```Groups```.
- Interpolating a ```string``` escapes it as literal text and contributes nothing.
- Static parts of the template are pattern fragments, parsed normally, contributing any groups they declare.
- ```Captures``` is the concatenation of the parts' capture tuples in source order, and ```Groups``` is their merge. A group name appearing in two parts is a compile-time TypeError.
- Optionality follows from the composed pattern, so a hole in an optional or alternation position has its captures widened with ```undefined``` without the compiler looking inside the hole.
- Flags belong to the tag. A part's own flags are ignored, except that ```u``` and ```v``` must agree with the tag's, since they change what an escape means.

Escaping string interpolations is the rule that matters most. A pattern assembled around user input cannot be made to interpret that input as syntax:

```js
const needle = 'a.b*c'; // From user input
const p = RegExp.template`^${needle}$`; // Source: ^a\.b\*c$, type RegExp.<[], {}>
p.test('a.b*c'); // true
p.test('axbxxc'); // false, the metacharacters are literal
```

To splice a fragment as syntax rather than text, interpolate a ```RegExp```, which is exactly the distinction the two rules draw.

Context widens a hole's captures, and duplicate names are rejected:

```js
const optional = RegExp.template`(?:${year})?`;
// RegExp.<[string | undefined], { year: string | undefined }>

// RegExp.template`${year}-${year}`; // TypeError: duplicate group name 'year'
```

Because the capture tuples concatenate, a function can wrap an arbitrary pattern and pass its type through:

```js
function anchored<C: type extends [].<any>, G: type>(pattern: RegExp.<C, G>): RegExp.<C, G> {
	return RegExp.template`^${pattern}$`;
}
anchored(year).exec('2026')?.groups.year; // string | undefined
```

Flags use the string value generic parameters from the [generics](generics.md) document:

```js
const words = RegExp.template.<'gi'>`\b${term}\b`;
for (const match of input.matchAll(words)) {}
```

With the ```d``` flag, the ```indices``` tuple concatenates the same way ```Captures``` does.

Numeric backreferences inside an interpolated ```RegExp``` refer to positions that shift when the part is spliced. They are a TypeError in an interpolated part; named backreferences, which survive splicing unchanged, are the composable form. Interpolating a value whose type is the untyped dynamic shape produces a result of that shape, so composition and typing degrade together rather than failing.

## Narrowing Strings

A regular expression is also a constraint. The ```StringBounds``` meta type in [primitive metadata](primitivemetadata.md) carries a ```pattern``` field, and ```string.<{ pattern: /.../ }>``` is the type of strings known to match it. A successful ```test``` against a constant pattern narrows its argument to that type in the true branch, the same way ```instanceof``` narrows in the main proposal:

```js
const EmailPattern = /^[^@\s]+@[^@\s]+$/;
type Email = string.<{ pattern: EmailPattern }>;

function send(to: Email) {}

function f(input: string) {
	// send(input); // TypeError: string is not assignable to Email
	if (EmailPattern.test(input)) {
		send(input); // input: Email in this branch
	}
}
```

This is the nominal counterpart to the structural ```is``` operator, which tests the same constraint directly:

```js
if (input is Email) {
	send(input);
}
```

Because the constraint lives in the type, a cast validates and an interface field declares it once for every boundary that touches the value, including the parsers described in [Serialization](serialization.md):

```js
const address = Email(input); // TypeError if it doesn't match
type Signup = { email: Email, age: uint8 };
JSON.parse.<Signup>(body); // the pattern runs during the parse
```

## Custom Matchers

The well-known symbol methods let a class stand in for a pattern. Typing them is what makes a custom matcher's results as precise as a literal's:

```js
class Delimited {
	constructor(separator: string) {}

	[Symbol.split](value: string, limit?: uint32): [].<string> {}
	[Symbol.match](value: string): RegExpExecArray.<[], {}> | null {}
	[Symbol.search](value: string): int32 {}
	[Symbol.replace](value: string, replacement: string | ((match: string) => string)): string {}
}

'a:b:c'.split(new Delimited(':')); // [].<string>
```

## Notes

- The compiler parses regular expression literals to derive these types. Engines already do this work, so the cost is in the specification rather than at runtime, and it's the same analysis that reports an invalid pattern today.
- Backreferences and lookaround don't add captures and don't change the tuple. Inside an interpolated part of a composed pattern, numeric backreferences are a TypeError, as described above. Duplicate named groups in separate alternation branches, allowed by the ```v``` flag rules, contribute a single ```string | undefined``` entry to ```Groups```.
- Nothing here changes the matching semantics of a regular expression. Every rule above is about the *shape* of what a match produces, which is exactly the part that is currently untyped.
