import { isPlainObject } from './data-normalization.utils';

/** Type-level removal of a single dotted path. */
type RedactPath<T, P extends string> =
  T extends readonly unknown[]
  ? T // arrays are not traversed at runtime, so the type stays unchanged
  : T extends object
  ? P extends `${infer Head}.${infer Tail}`
  ? Head extends keyof T
  ? { [K in keyof T]: K extends Head ? RedactPath<T[K], Tail> : T[K] }
  : T
  : Omit<T, P>
  : T; // null, undefined, primitives

/** Type-level removal of every path in a tuple. */
export type Redacted<T, Paths extends readonly string[]> =
  Paths extends readonly [infer First extends string, ...infer Rest extends readonly string[]]
  ? Redacted<RedactPath<T, First>, Rest>
  : T;

type Change = (obj: Record<string, unknown>, key: string) => Record<string, unknown>;

/**
 * Follows `keys` through plain objects and applies `change` to the last one.
 * Only plain objects on the path are copied. Everything else (arrays, Date,
 * ObjectId, untouched branches, missing paths) is returned by reference.
 */
const update = (value: unknown, keys: readonly string[], change: Change): unknown => {
  const [head, ...rest] = keys;
  if (head === undefined || !isPlainObject(value) || !Object.hasOwn(value, head)) return value;

  if (rest.length === 0) return change(value, head);

  const child = update(value[head], rest, change);
  return child === value[head] ? value : { ...value, [head]: child };
};

const applyPaths = (data: unknown, paths: readonly string[], change: Change): unknown =>
  paths.reduce((acc, path) => update(acc, path.split('.'), change), data);

/**
 * Returns a copy of `data` with the given dotted paths removed.
 * Never mutates the input. Missing paths are ignored. Arrays are not traversed.
 *
 * @example
 * redact({ name: 'John', auth: { code: '123', verified: true } }, ['auth.code'])
 * // { name: 'John', auth: { verified: true } }
 */
export const redact = <T extends object, const P extends readonly string[]>(
  data: T,
  paths: P,
): Redacted<T, P> =>
  applyPaths(data, paths, (obj, key) =>
    Object.fromEntries(
      Object.entries(obj).filter(([property]) => property !== key),
    ),
  ) as Redacted<T, P>;

/**
 * Returns a copy of `data` with the value at each dotted path replaced by `placeholder`.
 * Never mutates the input. Missing paths are ignored (no placeholder is added).
 * Arrays are not traversed. Non-object `data` is returned as-is.
 *
 * @example
 * mask({ name: 'John', auth: { code: '123', verified: true } }, ['auth.code'])
 * // { name: 'John', auth: { code: '[REDACTED]', verified: true } }
 */
export const mask = <T>(data: T, paths: readonly string[], placeholder = '[REDACTED]'): T =>
  applyPaths(data, paths, (obj, key) => ({ ...obj, [key]: placeholder })) as T;