
import { describe, expect, it } from 'bun:test';
import { ObjectId } from 'mongodb';

import { isPlainObject, trimStrings } from './data-normalization.utils';

describe('isPlainObject', () => {
  it('returns true for plain objects', () => {
    expect(isPlainObject({ name: 'John' })).toBe(true);
  });

  it('returns true for empty objects', () => {
    expect(isPlainObject({})).toBe(true);
  });

  it('returns true for objects with null prototype', () => {
    expect(isPlainObject(Object.create(null))).toBe(true);
  });

  it('returns false for null', () => {
    expect(isPlainObject(null)).toBe(false);
  });

  it('returns false for arrays', () => {
    expect(isPlainObject([])).toBe(false);
  });

  it('returns false for Date instances', () => {
    expect(isPlainObject(new Date())).toBe(false);
  });

  it('returns false for Map instances', () => {
    expect(isPlainObject(new Map())).toBe(false);
  });

  it('returns false for Set instances', () => {
    expect(isPlainObject(new Set())).toBe(false);
  });

  it('returns false for class instances', () => {
    class User {
      name = 'John';
    }

    expect(isPlainObject(new User())).toBe(false);
  });
});

describe('trimStrings', () => {
  it('trims a string', () => {
    expect(trimStrings(' John ')).toBe('John');
  });

  it('preserves strings without surrounding whitespace', () => {
    expect(trimStrings('John')).toBe('John');
  });

  it('trims strings in plain objects', () => {
    expect(
      trimStrings({
        name: ' John ',
        email: ' john@example.com ',
      }),
    ).toEqual({
      name: 'John',
      email: 'john@example.com',
    });
  });

  it('trims strings in nested objects', () => {
    expect(
      trimStrings({
        user: {
          profile: {
            name: ' John ',
          },
        },
      }),
    ).toEqual({
      user: {
        profile: {
          name: 'John',
        },
      },
    });
  });

  it('trims strings in arrays', () => {
    expect(
      trimStrings([' admin ', ' user ']),
    ).toEqual(['admin', 'user']);
  });

  it('trims strings in nested arrays and objects', () => {
    expect(
      trimStrings({
        users: [
          { name: ' John ' },
          { name: ' Jane ' },
        ],
      }),
    ).toEqual({
      users: [
        { name: 'John' },
        { name: 'Jane' },
      ],
    });
  });

  it('preserves non-string primitive values', () => {
    const input = {
      age: 25,
      active: true,
      score: 0,
      empty: null,
      missing: undefined,
    };

    expect(trimStrings(input)).toEqual(input);
  });

  it('preserves Date instances', () => {
    const date = new Date();

    expect(trimStrings(date)).toBe(date);
  });

  it('preserves ObjectId instances', () => {
    const id = new ObjectId();

    expect(trimStrings(id)).toBe(id);
  });

  it('preserves Map instances', () => {
    const map = new Map([['name', ' John ']]);

    expect(trimStrings(map)).toBe(map);
  });

  it('preserves Set instances', () => {
    const set = new Set([' John ']);

    expect(trimStrings(set)).toBe(set);
  });

  it('preserves class instances', () => {
    class User {
      name = ' John ';
    }

    const user = new User();

    expect(trimStrings(user)).toBe(user);
  });

  it('preserves empty objects and arrays', () => {
    expect(trimStrings({})).toEqual({});
    expect(trimStrings([])).toEqual([]);
  });

  it('does not mutate the original object', () => {
    const input = {
      name: ' John ',
      profile: {
        email: ' john@example.com ',
      },
      tags: [' admin ', ' user '],
    };

    const response = trimStrings(input);

    expect(input.name).toBe(' John ');
    expect(input.profile.email).toBe(' john@example.com ');
    expect(input.tags).toEqual([' admin ', ' user ']);

    expect(response).toEqual({
      name: 'John',
      profile: {
        email: 'john@example.com',
      },
      tags: ['admin', 'user'],
    });

    expect(response).not.toBe(input);
    expect(response.profile).not.toBe(input.profile);
    expect(response.tags).not.toBe(input.tags);
  });
});
