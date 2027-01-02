# Temporal

Temporal's objects are immutable and its arithmetic is explicit, which makes it a natural fit for typing. Most of the work is signatures, but two parts are interesting enough to justify a document. Units become an enumeration instead of a vocabulary of strings, so a misspelling is a compile-time error rather than a RangeError. And a duration is a physical quantity, so it participates in the ```Dimensions``` meta type from [primitive metadata](primitivemetadata.md): dividing a distance by a duration produces a velocity, checked by the compiler and carrying its unit scale.

Temporal objects are reference types. They are frozen, so a typed field holding one needs no defensive copy, and ```Reflect.typeOf``` reports the exact class.

## Units

Every Temporal API that takes a unit takes a string today. As an enumeration the same call sites keep their spelling and gain checking:

<!-- run: setup units -->
```js
enum Unit: string { // Exposed as Temporal.Unit
	Nanosecond = 'nanosecond',
	Microsecond = 'microsecond',
	Millisecond = 'millisecond',
	Second = 'second',
	Minute = 'minute',
	Hour = 'hour',
	Day = 'day',
	Week = 'week',
	Month = 'month',
	Year = 'year'
};
```

```js
duration.total(Temporal.Unit.Second);
// duration.total('secnod'); // TypeError: not a Temporal.Unit
```

The time units, ```Nanosecond``` through ```Hour```, denote fixed spans. The calendar units, ```Day``` through ```Year```, do not: their length depends on the reference point, which is why Temporal requires ```relativeTo``` for them. That distinction is what makes the dimensioned overloads below sound.

## Signatures

```js
class Temporal.Instant {
	#epochNanoseconds: int128; // Storage: the whole instant, exactly; the public accessor returns bigint
	static from(value: string | Temporal.Instant): Temporal.Instant { /* … */ return undefined; }
	static fromEpochNanoseconds(value: bigint): Temporal.Instant { /* … */ return undefined; }
	static compare(a: Temporal.Instant, b: Temporal.Instant): int32 { /* … */ return 0; }

	get epochNanoseconds(): bigint { /* … */ return 0; }
	get epochMilliseconds(): int64 { /* … */ return 0; }

	add(duration: Temporal.Duration): Temporal.Instant { /* … */ return undefined; }
	subtract(duration: Temporal.Duration): Temporal.Instant { /* … */ return undefined; }
	since(other: Temporal.Instant): Temporal.Duration { /* … */ return undefined; }
	until(other: Temporal.Instant): Temporal.Duration { /* … */ return undefined; }
	equals(other: Temporal.Instant): boolean { /* … */ return false; }
	toZonedDateTimeISO(timeZone: string): Temporal.ZonedDateTime { /* … */ return undefined; }
	toJSON(): string { /* … */ return ""; }
}

class Temporal.Duration {
	years: int64;
	months: int64;
	weeks: int64;
	days: int64;
	hours: int64;
	minutes: int64;
	seconds: int64;
	milliseconds: int64;
	microseconds: int64;
	nanoseconds: int64;

	get sign(): int32 { /* … */ return 0; }
	get blank(): boolean { /* … */ return false; }

	add(other: Temporal.Duration): Temporal.Duration { /* … */ return undefined; }
	subtract(other: Temporal.Duration): Temporal.Duration { /* … */ return undefined; }
	negated(): Temporal.Duration { /* … */ return undefined; }
	abs(): Temporal.Duration { /* … */ return undefined; }
}

class Temporal.Now {
	static instant(): Temporal.Instant { /* … */ return undefined; }
	static zonedDateTimeISO(timeZone?: string): Temporal.ZonedDateTime { /* … */ return undefined; }
	static plainDateISO(timeZone?: string): Temporal.PlainDate { /* … */ return undefined; }
}
```

```Temporal.PlainDate```, ```Temporal.PlainTime```, ```Temporal.PlainDateTime```, ```Temporal.ZonedDateTime```, ```Temporal.PlainYearMonth```, and ```Temporal.PlainMonthDay``` follow the same shape: typed integer fields, ```compare``` returning ```int32```, ```since```/```until``` returning ```Temporal.Duration```, and ```equals``` returning ```boolean```.

## Durations as Dimensioned Quantities

A fixed duration has time exponent `s: 1`. Use the same [metadata builder](primitivemetadata.md#compound-prefixed-derived-units) for a named unit and the corresponding return type of `total`. A partial record such as `{ s: 1, ratio: 0.001 }` can describe the same millisecond after defaulting, but type identity also depends on which keys were supplied.

This runnable example exposes the unit enumeration locally and uses the seven SI exponents from [primitive metadata](primitivemetadata.md). Each ratio is an exact fraction. An integer pair in the builder avoids passing a rounded binary Number.

<!-- run: with units -->
```js
const Temporal = { Unit };
type Dimensions = {
	m: int32, kg: int32, s: int32, A: int32, K: int32, mol: int32, cd: int32, ratio: rational64
};
meta Dimensions {
	default = { m: 0, kg: 0, s: 0, A: 0, K: 0, mol: 0, cd: 0, ratio: 1 };
	subtype(a, b) {
		return a.m === b.m && a.kg === b.kg && a.s === b.s && a.A === b.A
			&& a.K === b.K && a.mol === b.mol && a.cd === b.cd;
	}
	conversionFactor(a, b) { return a.ratio / b.ratio; }
}

function unitRatio(unit: Temporal.Unit): rational64 {
	switch (unit) {
		case Temporal.Unit.Nanosecond: return rational64(1, 1000000000);
		case Temporal.Unit.Microsecond: return rational64(1, 1000000);
		case Temporal.Unit.Millisecond: return rational64(1, 1000);
		case Temporal.Unit.Second: return 1;
		case Temporal.Unit.Minute: return 60;
		case Temporal.Unit.Hour: return 3600;
		default: throw new RangeError();
	}
}

function timeDimensions(unit: Temporal.Unit): Dimensions {
	return { m: 0, kg: 0, s: 1, A: 0, K: 0, mol: 0, cd: 0, ratio: unitRatio(unit) };
}

type Second = float64.<timeDimensions(Temporal.Unit.Second)>;
type Millisecond = float64.<timeDimensions(Temporal.Unit.Millisecond)>;
type Nanosecond = float64.<timeDimensions(Temporal.Unit.Nanosecond)>;
type Hour = float64.<timeDimensions(Temporal.Unit.Hour)>;

type Written = float64.<{ m: 0, kg: 0, s: 1, A: 0, K: 0, mol: 0, cd: 0, ratio: 0.000000001 }>;
if (Nanosecond !== Written) throw new Error();
```

The library signature below uses this builder for fixed units. Calendar units require a reference point.

```js
partial class Temporal.Duration {
	// Fixed time units carry a dimension.
	total<U: Temporal.Unit>(unit: U): float64.<timeDimensions(U)>
		where U <= Temporal.Unit.Hour { /* … */ return 0; }

	// Calendar units need a reference point and produce a plain count.
	total(options: { unit: Temporal.Unit, relativeTo: Temporal.ZonedDateTime | Temporal.PlainDate }): float64 { /* … */ return 0; }
}
```

```js
const elapsed = end.since(start);
const s = elapsed.total(Temporal.Unit.Second); // Second
const ms = elapsed.total(Temporal.Unit.Millisecond); // Millisecond
```

With a cast operator, a duration converts to its seconds quantity implicitly wherever one is expected:

```js
partial class Temporal.Duration {
	operator Second() {
		return this.total(Temporal.Unit.Second);
	}
}
```

Then the arithmetic the unit system exists for typechecks end to end:

```js
type Meter = float64.<{ m: 1 }>;
type Velocity = float64.<{ m: 1, s: -1 }>;

const distance: Meter = 400;
const elapsed = end.since(start);

const speed: Velocity = distance / Second(elapsed); // m/s
// const wrong: Velocity = distance * Second(elapsed); // TypeError: { m: 1, s: 1 } is not { m: 1, s: -1 }
```

Because the ratio rides along, mixing scales stays correct without the programmer normalizing anything. Dividing a distance by a duration totalled in milliseconds yields ```float64.<{ m: 1, s: -1, ratio: 1000 }>```, which converts to ```Velocity``` at the assignment boundary by the conversion rules in the primitive metadata document.

## Precision

```epochNanoseconds``` is a ```bigint``` because Temporal's range spans roughly ±273,972 years, about 8.64e21 nanoseconds, which needs 74 bits. That exceeds ```int64```, but not ```int128```, so an ```Instant``` whose storage is a single ```int128``` field is a value type class: an array of instants is contiguous memory with no boxing, and comparing two instants is a 128-bit integer comparison.

```bigint``` remains the type of the public accessor, for compatibility with Temporal as specified, while the ```int128``` field in the signatures listing above is the storage that makes ```Instant``` a value type.

```Temporal.Duration```, by contrast, has only fixed-width integer fields, so it is declared a value class with a layout, per the main proposal: an array of durations is contiguous memory with no boxing, which is what a scheduler or an animation timeline wants.

```total``` in seconds returns a ```float64```, whose 53-bit mantissa represents nanosecond totals exactly for durations up to about 104 days. Beyond that, or when exactness is required regardless, use ```decimal128``` or work in ```epochNanoseconds```:

```js
partial class Temporal.Duration {
	total<U: Temporal.Unit>(unit: U): decimal128.<timeDimensions(U)>
		where U <= Temporal.Unit.Hour { /* … */ return 0; }
}
const exact: decimal128.<timeDimensions(Temporal.Unit.Second)> = elapsed.total(Temporal.Unit.Second);
```

Overloading on return type selects between these, as described in the main proposal.

## Ordering and Ranges

```compare``` returns ```int32```, and with operator overloading the comparisons read the way the arithmetic already does. Defining them on the classes is optional sugar over ```compare``` and ```since```:

```js
partial class Temporal.Instant {
	operator<(other: Temporal.Instant): boolean {
		return Temporal.Instant.compare(this, other) < 0;
	}
	operator-(other: Temporal.Instant): Temporal.Duration {
		return other.until(this);
	}
	operator+(other: Temporal.Duration): Temporal.Instant {
		return this.add(other);
	}
}

if (start < end) {}
const elapsed = end - start; // Temporal.Duration
```

Note that ```===``` is never overloadable, so identity comparison of two Temporal objects remains reference identity; ```equals``` is the value comparison, as it is today.

A range whose validity depends on both endpoints is a dependent record type, checked at boundaries by the rules in [dependent record types](dependentrecordtypes.md):

```js
type Interval = {
	start: Temporal.Instant,
	end: Temporal.Instant
} where this.start < this.end;

function schedule(interval: Interval) {}
// schedule({ start: b, end: a }); // TypeError: the where clause failed
```

A range over ```Temporal.Instant```, ```start..<end```, covers the same two endpoints and is what the [ranges](ranges.md) extension uses for iteration and containment; this record adds the ```where this.start < this.end``` constraint a bare range does not, since an empty range is a legal value rather than an error.

## Serialization

Every Temporal type has an ISO 8601 string form and a ```toJSON```. A cast operator from ```string``` is what lets a typed parse construct one directly, so a Temporal-typed field validates during the parse described in [Serialization](serialization.md) rather than in a post-processing pass:

```js
partial class Temporal.Instant {
	operator Temporal.Instant(value: string) {
		return Temporal.Instant.from(value); // RangeError on a malformed string
	}
}

type Event = {
	name: string,
	at: Temporal.Instant,
	duration: Temporal.Duration
};

const event = JSON.parse.<Event>('{ "name": "a", "at": "2026-07-09T12:00:00Z", "duration": "PT1H30M" }');
event.at; // Temporal.Instant
JSON.stringify(event); // toJSON is respected, round-tripping the ISO strings
```

The reflection examples in [decorators](decorators.md) already type fields as ```Temporal.Instant``` and ```Temporal.ZonedDateTime```; those work unchanged once these signatures exist.

## Open Questions

- ```unitRatio``` is total only over the time units. The ```where U <= Temporal.Unit.Hour``` constraint relies on enum ordering: the enum section orders a ```string```-underlying enum by declaration order, so ```Unit``` compares shortest-to-longest in the sequence it's written, and the constraint admits exactly the fixed time units through ```Hour```.
- Calendar arithmetic is not dimensioned and cannot be: a month has no fixed length. Durations mixing calendar and time components have no ```{ s: 1 }``` reading, and their ```total``` overload correctly requires ```relativeTo```.
