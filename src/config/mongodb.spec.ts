import { describe, expect, it } from 'bun:test';

import mongoConfig from './mongodb';

describe('mongodb config', () => {
  it('host should be typeof string', () => {
    expect(typeof mongoConfig.uri).toBe('string');
  });

  it('port should be typeof number', () => {
    expect(typeof mongoConfig.name).toBe('string');
  });
});
