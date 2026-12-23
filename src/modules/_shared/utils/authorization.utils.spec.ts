import { describe, expect, it } from 'bun:test';

import {
  hasAccess,
  hasAllAccess,
  hasAnyAccess,
} from './authorization.utils';

describe('AuthorizationUtils', () => {
  describe('hasAccess', () => {
    it('returns true when the user has the required grant', () => {
      expect(hasAccess(['user.read', 'user.create'], 'user.read')).toBe(true);
    });

    it('returns false when the user does not have the required grant', () => {
      expect(hasAccess(['user.read'], 'user.delete')).toBe(false);
    });

    it('returns false when the user has no grants', () => {
      expect(hasAccess([], 'user.read')).toBe(false);
    });

    it('returns false when user grants are undefined', () => {
      expect(hasAccess(undefined, 'user.read')).toBe(false);
    });

    it('requires an exact grant match', () => {
      expect(hasAccess(['user.read.all'], 'user.read')).toBe(false);
      expect(hasAccess(['User.read'], 'user.read')).toBe(false);
    });
  });

  describe('hasAnyAccess', () => {
    it('returns true when the user has at least one required grant', () => {
      expect(
        hasAnyAccess(
          ['user.read', 'user.create'],
          ['user.read', 'user.delete'],
        ),
      ).toBe(true);
    });

    it('returns false when the user has none of the required grants', () => {
      expect(
        hasAnyAccess(
          ['user.read'],
          ['user.update', 'user.delete'],
        ),
      ).toBe(false);
    });

    it('returns false when user grants are empty', () => {
      expect(hasAnyAccess([], ['user.read'])).toBe(false);
    });

    it('returns false when user grants are undefined', () => {
      expect(hasAnyAccess(undefined, ['user.read'])).toBe(false);
    });

    it('returns false when required grants are empty', () => {
      expect(hasAnyAccess(['user.read'], [])).toBe(false);
    });

    it('returns false when both grant arrays are empty', () => {
      expect(hasAnyAccess([], [])).toBe(false);
    });

    it('returns true when multiple required grants contain a matching grant', () => {
      expect(
        hasAnyAccess(
          ['user.create', 'user.update'],
          ['user.read', 'user.create', 'user.delete'],
        ),
      ).toBe(true);
    });
  });

  describe('hasAllAccess', () => {
    it('returns true when the user has all required grants', () => {
      expect(
        hasAllAccess(
          ['user.read', 'user.create', 'user.update'],
          ['user.read', 'user.create'],
        ),
      ).toBe(true);
    });

    it('returns false when the user is missing a required grant', () => {
      expect(
        hasAllAccess(
          ['user.read', 'user.create'],
          ['user.read', 'user.create', 'user.delete'],
        ),
      ).toBe(false);
    });

    it('returns false when user grants are empty', () => {
      expect(hasAllAccess([], ['user.read'])).toBe(false);
    });

    it('returns false when user grants are undefined', () => {
      expect(hasAllAccess(undefined, ['user.read'])).toBe(false);
    });

    it('returns true when required grants are empty', () => {
      expect(hasAllAccess(['user.read'], [])).toBe(true);
    });

    it('returns true when both grant arrays are empty', () => {
      expect(hasAllAccess([], [])).toBe(true);
    });

    it('returns true when the user has more grants than required', () => {
      expect(
        hasAllAccess(
          ['user.read', 'user.create', 'user.update', 'user.delete'],
          ['user.read', 'user.create'],
        ),
      ).toBe(true);
    });
  });
});