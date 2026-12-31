// Descriptive library signatures for the read-only surface.
// A count is a Number. A position can be any exact integer.
export interface LiveView<T: type> {
  readonly length: number;
  operator[](index: number | uint64): T;
  at(index: number | uint64): T | undefined;
  snapshot(): [].<T>;
  window(start: number | uint64 | (() => number | uint64), width: number | uint64): LiveView.<T>;
  take(width: number | uint64): LiveView.<T>;
  map<U: type>(project: (row: T) => U): LiveView.<U>;
  filter(keep: (row: T) => boolean): LiveView.<T>;
  distinctBy<K: type>(key: (row: T) => K): LiveView.<T>;
  sortBy<K: type>(key: (row: T) => K, order?: null | (() => ((a: K, b: K) => number) | null)): LiveView.<T>;
  indexBy<K: type>(key: (row: T) => K): LiveIndex.<T, K>;
  lookupBy<U: type, K: type>(right: LiveIndex.<U, K> | LiveView.<U> | [].<U>, leftKey: (row: T) => K, rightKey?: (row: U) => K): LiveView.<U>;
  prepend<U: type>(part: LiveView.<U> | [].<U>): LiveView.<T | U>;
  concat<U: type>(...parts: [].<LiveView.<U> | [].<U>>): LiveView.<T | U>;
}
export interface LiveIndex<T: type, K: type> extends LiveView.<T> {
  has(key: K): boolean;
}
