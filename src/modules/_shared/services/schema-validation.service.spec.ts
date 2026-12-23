import { describe, expect, test } from 'bun:test';

// Adjust this path to where your service file lives
import {
  flattenObject,
  registerUsernameFormatRules,
  SchemaValidationService,
  validate,
} from './schema-validation.service';

describe('flattenObject', () => {
  test('returns an empty object for an empty object', () => {
    expect(flattenObject({})).toEqual({});
  });

  test('keeps flat properties as they are', () => {
    expect(flattenObject({ name: 'Ann', age: 30, active: true })).toEqual({
      name: 'Ann',
      age: 30,
      active: true,
    });
  });

  test('flattens nested objects into dot-notation keys', () => {
    const result = flattenObject({
      profile: { status: 'active', address: { city: 'Jakarta' } },
    });

    expect(result).toEqual({
      'profile.status': 'active',
      'profile.address.city': 'Jakarta',
    });
  });

  test('flattens mixed top-level and nested properties', () => {
    expect(flattenObject({ name: 'Ann', profile: { age: 30 } })).toEqual({
      name: 'Ann',
      'profile.age': 30,
    });
  });

  test('preserves arrays as values instead of flattening them', () => {
    const tags = ['a', 'b'];
    const result = flattenObject({ meta: { tags } });

    expect(result).toEqual({ 'meta.tags': ['a', 'b'] });
    expect(result['meta.tags']).toBe(tags);
  });

  test('skips undefined properties', () => {
    const result = flattenObject({ a: 1, b: undefined, c: { d: undefined } });

    expect(result).toEqual({ a: 1 });
    expect('b' in result).toBe(false);
  });

  test('keeps null values', () => {
    expect(flattenObject({ a: null, b: { c: null } })).toEqual({ a: null, 'b.c': null });
  });

  test('keeps falsy values (0, false, empty string)', () => {
    expect(flattenObject({ a: 0, b: false, c: '' })).toEqual({ a: 0, b: false, c: '' });
  });

  test('omits nested empty objects', () => {
    expect(flattenObject({ a: {}, b: 1 })).toEqual({ b: 1 });
  });

  test('skips circular references instead of recursing forever', () => {
    const obj: Record<string, unknown> = { name: 'loop' };
    obj['self'] = obj;

    expect(() => flattenObject(obj)).not.toThrow();
    expect(flattenObject(obj)).toEqual({ name: 'loop' });
  });

  test('skips deeper circular references', () => {
    const parent: Record<string, unknown> = { name: 'parent' };
    const child: Record<string, unknown> = { name: 'child', parent };
    parent['child'] = child;

    expect(flattenObject(parent)).toEqual({
      name: 'parent',
      'child.name': 'child',
    });
  });

  test('does not mutate the input object', () => {
    const input = { a: { b: 1 }, c: [1, 2] };
    const copy = structuredClone(input);

    flattenObject(input);

    expect(input).toEqual(copy);
  });

  test('uses the given parentKey as a prefix', () => {
    expect(flattenObject({ b: 1 }, 'a')).toEqual({ 'a.b': 1 });
  });

  test('writes into the provided response accumulator', () => {
    const response: Record<string, unknown> = { existing: true };

    const result = flattenObject({ a: 1 }, '', response);

    expect(result).toBe(response);
    expect(response).toEqual({ existing: true, a: 1 });
  });

  test('handles a non-object input', () => {
    expect(flattenObject(null as unknown as object)).toEqual({});
    expect(flattenObject('text' as unknown as object, 'key')).toEqual({ key: 'text' });
  });
});

describe('validate', () => {
  test('returns null when the document is valid', () => {
    const result = validate({ name: 'Ann' }, { name: 'required|string' });

    expect(result).toBeNull();
  });

  test('returns errors when a required field is missing', () => {
    const result = validate({}, { name: 'required' });

    expect(result).not.toBeNull();
    expect(result?.['name']).toEqual(['The name field is required.']);
  });

  test('returns errors for every failing field', () => {
    const result = validate({ age: 'abc' }, { name: 'required', age: 'integer' });

    expect(Object.keys(result ?? {}).sort()).toEqual(['age', 'name']);
  });

  test('returns multiple messages for one field', () => {
    const result = validate({ code: 'x' }, { code: 'min:3|email' });

    expect(result?.['code']?.length).toBe(2);
  });

  test('validates nested fields using dot-notation rules', () => {
    const schema = { 'profile.status': 'required' };

    expect(validate({ profile: { status: 'active' } }, schema)).toBeNull();

    const result = validate({ profile: {} }, schema);
    expect(result?.['profile.status']).toBeDefined();
  });

  test('validates deeply nested fields', () => {
    const schema = { 'a.b.c': 'required|integer' };

    expect(validate({ a: { b: { c: 5 } } }, schema)).toBeNull();
    expect(validate({ a: { b: { c: 'x' } } }, schema)?.['a.b.c']).toBeDefined();
  });

  test('validates array values', () => {
    const schema = { tags: 'required|array' };

    expect(validate({ tags: ['a', 'b'] }, schema)).toBeNull();
    expect(validate({ tags: 'a' }, schema)?.['tags']).toBeDefined();
  });

  test('formats attribute names with underscores instead of spaces', () => {
    const result = validate({}, { first_name: 'required' });

    const message = result?.['first_name']?.[0] ?? '';
    expect(message).toContain('first_name');
    expect(message).not.toContain('first name');
  });

  test('does not mutate the input document', () => {
    const document = { profile: { status: 'active' } };
    const copy = structuredClone(document);

    validate(document, { 'profile.status': 'required' });

    expect(document).toEqual(copy);
  });

  test('can be called repeatedly with the same result', () => {
    const schema = { name: 'required' };

    expect(validate({}, schema)).toEqual(validate({}, schema));
    expect(validate({ name: 'Ann' }, schema)).toBeNull();
  });
});

describe('username_format rule', () => {
  const schema = { username: 'required|username_format' };

  test.each(['john', 'john.doe', 'John.Doe99', '12345', 'a.b.c'])(
    'accepts %p',
    (username) => {
      expect(validate({ username }, schema)).toBeNull();
    },
  );

  test.each([
    ['contains a space', 'john doe'],
    ['contains an @ symbol', 'john@doe'],
    ['contains an underscore', 'john_doe'],
    ['contains a dash', 'john-doe'],
    ['contains unicode letters', 'jöhn'],
  ])('rejects a username that %s', (_label, username) => {
    const result = validate({ username }, schema);

    expect(result?.['username']).toEqual([
      'The username field must only contain letters, numbers, and the dot symbol (.).',
    ]);
  });

  test('rejects a non-string value', () => {
    expect(validate({ username: 12345 }, schema)?.['username']).toBeDefined();
  });

  test('works with a nested field', () => {
    const nestedSchema = { 'user.username': 'username_format' };

    expect(validate({ user: { username: 'john.doe' } }, nestedSchema)).toBeNull();
    expect(validate({ user: { username: 'john doe' } }, nestedSchema)?.['user.username']).toBeDefined();
  });
});

describe('registerUsernameFormatRules', () => {
  test('can be called multiple times without throwing', () => {
    expect(() => {
      registerUsernameFormatRules();
      registerUsernameFormatRules();
    }).not.toThrow();
  });

  test('keeps the rule working after being registered again', () => {
    registerUsernameFormatRules();

    expect(validate({ username: 'john.doe' }, { username: 'username_format' })).toBeNull();
    expect(validate({ username: 'john doe' }, { username: 'username_format' })).not.toBeNull();
  });
});

describe('SchemaValidationService', () => {
  test('exposes validate', () => {
    expect(SchemaValidationService.validate).toBe(validate);
  });

  test('validate behaves the same through the service object', () => {
    expect(SchemaValidationService.validate({ name: 'Ann' }, { name: 'required' })).toBeNull();
    expect(SchemaValidationService.validate({}, { name: 'required' })?.['name']).toBeDefined();
  });
});