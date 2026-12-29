// Descriptive library signatures for the read-only surface.
// N is number for ordinary input and uint64 for typed input.
export interface LiveView<T: type, N: type> {
  readonly length: N;
  operator[](index: number | uint64): T;
  at(index: number | uint64): T | undefined;
  snapshot(): [].<T>;
  window(start: number | uint64 | (() => number | uint64), width: number | uint64): LiveView.<T, N>;
  take(width: number | uint64): LiveView.<T, N>;
  map<U: type>(project: (row: T) => U): LiveView.<U, N>;
  filter(keep: (row: T) => boolean): LiveView.<T, N>;
  distinctBy<K: type>(key: (row: T) => K): LiveView.<T, N>;
  sortBy<K: type>(key: (row: T) => K, order?: null | (() => ((a: K, b: K) => number) | null)): LiveView.<T, N>;
  indexBy<K: type>(key: (row: T) => K): LiveIndex.<T, N, K>;
  lookupBy<U: type, K: type>(right: LiveIndex.<U, N, K> | LiveView.<U, N> | [].<U>, leftKey: (row: T) => K, rightKey?: (row: U) => K): LiveView.<U, N>;
  prepend<U: type>(part: LiveView.<U, N> | [].<U>): LiveView.<T | U, N>;
  concat<U: type>(...parts: [].<LiveView.<U, N> | [].<U>>): LiveView.<T | U, N>;
}
export interface LiveIndex<T: type, N: type, K: type> extends LiveView.<T, N> {
  has(key: K): boolean;
}
