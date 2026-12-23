
import { describe, expect, it } from 'bun:test';

import { TestUtils } from './utils';

describe('TestUtils', () => {
  describe('getSchema', () => {
    it('loads collection schemas from modules', async () => {
      const schemas = await TestUtils.getSchema();

      expect(Array.isArray(schemas)).toBe(true);
      expect(schemas.length).toBeGreaterThan(0);

      for (const schema of schemas) {
        expect(schema).toBeDefined();
        expect(typeof schema).toBe('object');
        expect(schema).not.toBeNull();
      }
    });
  });
});
