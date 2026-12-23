
/**
 * Checks whether a value is a plain object.
 *
 * Plain objects have Object.prototype or null as their prototype.
 * Arrays, Date, ObjectId, Map, and Set are not considered plain objects.
 *
 * @example
 * isPlainObject({ name: 'John' }) // true
 * isPlainObject(Object.create(null)) // true
 * isPlainObject([]) // false
 * isPlainObject(new Date()) // false
 *
 * @param value - The value to check.
 * @returns Whether the value is a plain object.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

/**
 * Recursively trims all string values in arrays and plain objects.
 *
 * - Trims leading and trailing whitespace from string values.
 * - Recursively processes nested objects and arrays.
 * - Preserves object keys.
 * - Non-plain objects, such as Date, ObjectId, Map, and Set, are preserved.
 *
 * @example
 * trimStrings({
 *   name: ' John ',
 *   profile: {
 *     email: ' john@example.com '
 *   },
 *   tags: [' admin ', ' user ']
 * })
 *
 * // {
 * //   name: 'John',
 * //   profile: {
 * //     email: 'john@example.com'
 * //   },
 * //   tags: ['admin', 'user']
 * // }
 *
 * @param input - The value to trim.
 * @returns A new value with all string values trimmed.
 */
export function trimStrings<T>(input: T): T {
  if (typeof input === 'string') {
    return input.trim() as T;
  }

  if (Array.isArray(input)) {
    return input.map(item => trimStrings(item)) as T;
  }

  if (isPlainObject(input)) {
    const response: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(input)) {
      response[key] = trimStrings(value);
    }

    return response as T;
  }

  return input;
}

/**
 * Recursively removes null and undefined values from arrays and plain objects.
 *
 * - Removes object properties with null or undefined values.
 * - Removes null and undefined elements from arrays.
 * - Recursively processes nested objects and arrays.
 * - Preserves false, 0, and empty strings.
 * - Non-plain objects, such as Date, ObjectId, Map, and Set, are preserved.
 *
 * @example
 * removeNull({
 *   name: 'John',
 *   email: null,
 *   age: 0,
 *   is_active: false,
 *   profile: {
 *     address: null,
 *     city: 'Surabaya'
 *   },
 *   tags: ['admin', null, 'user'],
 *   contacts: [
 *     null,
 *     {
 *       type: 'email',
 *       value: null
 *     }
 *   ]
 * })
 *
 * // {
 * //   name: 'John',
 * //   age: 0,
 * //   is_active: false,
 * //   profile: {
 * //     city: 'Surabaya'
 * //   },
 * //   tags: ['admin', 'user'],
 * //   contacts: [
 * //     {
 * //       type: 'email'
 * //     }
 * //   ]
 * // }
 *
 * @param value - The value to clean.
 * @returns A new value with null and undefined values removed.
 */
export function removeNull<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== null && item !== undefined)
      .map((item) => removeNull(item)) as T;
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== null && item !== undefined)
        .map(([key, item]) => [key, removeNull(item)]),
    ) as T;
  }

  return value;
}

export default {
  isPlainObject,
  trimStrings,
  removeNull,
};
