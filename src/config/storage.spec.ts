
import { describe, expect, it } from 'bun:test';

import storageConfig from './storage';

describe('storage config', () => {
  it('endpoint should be typeof string', () => {
    expect(typeof storageConfig.endpoint).toBe('string');
  });
});
