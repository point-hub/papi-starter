import { describe, expect, test } from 'bun:test';

import { mask, redact } from './redact.utils';

class Id {
  constructor(public value: string) { }
}

const makeUser = () => ({
  name: 'John',
  password: 'secret',
  auth: { code: '123', verified: true },
  profile: { national_id: 'X1', address: { city: 'Surabaya' } },
  tags: ['a', 'b'],
  items: [{ code: 'i1' }],
});

describe('redact', () => {
  test('removes a top-level key', () => {
    const result = redact(makeUser(), ['password']);
    expect(result).not.toHaveProperty('password');
    expect(result.name).toBe('John');
  });

  test('removes a nested key', () => {
    const result = redact(makeUser(), ['auth.code']);
    expect(result.auth).toEqual({ verified: true });
  });

  test('removes a deeply nested key', () => {
    const result = redact(makeUser(), ['profile.address.city']);
    expect(result.profile.address).toEqual({});
  });

  test('removes multiple paths', () => {
    const result = redact(makeUser(), ['password', 'auth.code', 'profile.national_id']);
    expect(result).not.toHaveProperty('password');
    expect(result.auth).toEqual({ verified: true });
    expect(result.profile).toEqual({ address: { city: 'Surabaya' } });
  });

  test('does not mutate the input', () => {
    const user = makeUser();
    redact(user, ['password', 'auth.code']);
    expect(user).toEqual(makeUser());
  });

  test('shares untouched branches with the input', () => {
    const user = makeUser();
    const result = redact(user, ['auth.code']);
    expect(result.profile).toBe(user.profile);
    expect(result.tags).toBe(user.tags);
    expect(result.auth).not.toBe(user.auth);
  });

  test('ignores missing paths and returns the same reference', () => {
    const user = makeUser();
    expect(redact(user, ['nope'])).toBe(user);
    expect(redact(user, ['auth.nope'])).toBe(user);
    expect(redact(user, ['nope.deeper.still'])).toBe(user);
  });

  test('returns the same reference for empty paths', () => {
    const user = makeUser();
    expect(redact(user, [])).toBe(user);
  });

  test('does not traverse arrays', () => {
    const user = makeUser();
    const result = redact(user, ['items.code']);
    expect(result).toBe(user);
    expect(result.items[0]).toEqual({ code: 'i1' });
  });

  test('can remove an array property itself', () => {
    const result = redact(makeUser(), ['items']);
    expect(result).not.toHaveProperty('items');
  });

  test('preserves non-plain objects by reference', () => {
    const date = new Date();
    const id = new Id('abc');
    const data = { createdAt: date, id, password: 'x' };
    const result = redact(data, ['password']);
    expect(result.createdAt).toBe(date);
    expect(result.id).toBe(id);
  });

  test('does not traverse into non-plain objects', () => {
    const data = { id: new Id('abc'), when: new Date() };
    expect(redact(data, ['id.value'] as const)).toBe(data);
    expect(redact(data, ['when.getTime'] as const)).toBe(data);
  });

  test('type-level: removed paths disappear from the return type', () => {
    const result = redact({ a: 1, b: { c: 2, d: 3 } }, ['b.c'] as const);
    expect(result.b.d).toBe(3);
  });
});

describe('mask', () => {
  test('replaces a top-level value', () => {
    const result = mask(makeUser(), ['password']);
    expect(result.password).toBe('[REDACTED]');
    expect(result.name).toBe('John');
  });

  test('replaces a nested value and keeps siblings', () => {
    const result = mask(makeUser(), ['auth.code']);
    expect(result.auth).toEqual({ code: '[REDACTED]', verified: true });
  });

  test('replaces a whole nested object when the path points at it', () => {
    const result = mask(makeUser(), ['profile']);
    expect(result.profile).toBe('[REDACTED]' as never);
  });

  test('masks multiple paths', () => {
    const result = mask(makeUser(), ['password', 'auth.code', 'profile.address.city']);
    expect(result.password).toBe('[REDACTED]');
    expect(result.auth.code).toBe('[REDACTED]');
    expect(result.profile.address.city).toBe('[REDACTED]');
  });

  test('supports a custom placeholder', () => {
    const result = mask(makeUser(), ['password'], '***');
    expect(result.password).toBe('***');
  });

  test('does not mutate the input', () => {
    const user = makeUser();
    mask(user, ['password', 'auth.code']);
    expect(user).toEqual(makeUser());
  });

  test('shares untouched branches with the input', () => {
    const user = makeUser();
    const result = mask(user, ['auth.code']);
    expect(result.profile).toBe(user.profile);
    expect(result.auth).not.toBe(user.auth);
  });

  test('ignores missing paths and does not add the placeholder', () => {
    const user = makeUser();
    const result = mask(user, ['nope', 'auth.nope']);
    expect(result).toBe(user);
    expect(result).not.toHaveProperty('nope');
    expect(result.auth).not.toHaveProperty('nope');
  });

  test('masks keys whose value is null or undefined', () => {
    const result = mask({ token: null, other: undefined }, ['token', 'other']);
    expect(result.token).toBe('[REDACTED]' as never);
    expect(result.other).toBe('[REDACTED]' as never);
  });

  test('returns empty paths input unchanged', () => {
    const user = makeUser();
    expect(mask(user, [])).toBe(user);
  });

  test('does not traverse arrays', () => {
    const user = makeUser();
    expect(mask(user, ['items.code'])).toBe(user);
  });

  test('returns non-object data as-is', () => {
    const arr = [{ password: 'x' }];
    const date = new Date();
    expect(mask('text', ['a'])).toBe('text');
    expect(mask(42, ['a'])).toBe(42);
    expect(mask(null, ['a'])).toBeNull();
    expect(mask(undefined, ['a'])).toBeUndefined();
    expect(mask(arr, ['password'])).toBe(arr);
    expect(mask(date, ['a'])).toBe(date);
  });

  test('preserves non-plain objects by reference', () => {
    const date = new Date();
    const id = new Id('abc');
    const result = mask({ createdAt: date, id, password: 'x' }, ['password']);
    expect(result.createdAt).toBe(date);
    expect(result.id).toBe(id);
  });
});