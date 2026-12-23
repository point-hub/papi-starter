import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test';

import { logger } from './logger.utils';

const originalEnv = { DEBUG: process.env['DEBUG'], NO_COLOR: process.env['NO_COLOR'] };

let debugSpy: Mock<typeof console.debug>;
let errorSpy: Mock<typeof console.error>;

const lineOf = (spy: Mock<typeof console.debug>) => String(spy.mock.calls[0]?.[0]);

beforeEach(() => {
  process.env['DEBUG'] = 'true';
  process.env['NO_COLOR'] = '1';
  debugSpy = spyOn(console, 'debug').mockImplementation(() => { });
  errorSpy = spyOn(console, 'error').mockImplementation(() => { });
});

afterEach(() => {
  debugSpy.mockRestore();
  errorSpy.mockRestore();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('DEBUG flag', () => {
  test.each([undefined, 'false', '1', 'TRUE'])('debug is silent when DEBUG=%p', (value) => {
    if (value === undefined) delete process.env['DEBUG'];
    else process.env['DEBUG'] = value;

    logger.debug('hidden');
    logger.withContext({ module: 'Users' }).debug('hidden');

    expect(debugSpy).not.toHaveBeenCalled();
  });

  test('error is logged even when DEBUG is off', () => {
    delete process.env['DEBUG'];
    logger.error('boom');
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});

describe('formatting', () => {
  test('full context', () => {
    logger
      .withContext({ module: 'Users', feature: 'Login', layer: 'Controller', request_id: 'req-1' })
      .debug('Request received');

    expect(lineOf(debugSpy)).toMatch(
      /^\d{2}:\d{2}:\d{2} \[RID: req-1\] USERS › Login › Controller : Request received$/,
    );
  });

  test('partial context has no dangling separators', () => {
    logger.debug('msg', { feature: 'Login' });
    expect(lineOf(debugSpy)).toEndWith('] Login : msg');
  });

  test('no context', () => {
    logger.debug('Server started');
    expect(lineOf(debugSpy)).toEndWith('[RID: ] Server started');
  });

  test('error has an [ERROR] tag and uses console.error only', () => {
    logger.error('Failed', { module: 'Users' });
    expect(lineOf(errorSpy)).toEndWith('USERS : [ERROR] Failed');
    expect(debugSpy).not.toHaveBeenCalled();
  });

  test('direct logger includes request_id', () => {
    logger.debug('msg', { request_id: 'req-2' });
    expect(lineOf(debugSpy)).toContain('[RID: req-2]');
  });
});

describe('colors', () => {
  test('adds ANSI codes unless NO_COLOR is set', () => {
    delete process.env['NO_COLOR'];
    logger.debug('msg', { module: 'Users' });
    expect(lineOf(debugSpy)).toContain('\x1b[36m');
  });

  test('omits ANSI codes when NO_COLOR is set', () => {
    logger.error('msg', { module: 'Users', data: { a: 1 } });
    expect(errorSpy.mock.calls[0]?.join(' ')).not.toContain('\x1b[');
  });
});

describe('data and redaction', () => {
  test('passes only the line when there is no data', () => {
    logger.debug('msg');
    expect(debugSpy.mock.calls[0]).toHaveLength(1);
  });

  test.each([null, 0, false, ''])('still prints falsy data %p', (data) => {
    logger.debug('msg', { data });
    expect(debugSpy.mock.calls[0]).toHaveLength(2);
  });

  test('redacts listed fields without mutating the input', () => {
    const data = { email: 'a@b.com', password: 's3cret', user: { token: 'abc123' } };

    logger.debug('msg', { data, redact_fields: ['password', 'user.token'] });
    const printed = String(debugSpy.mock.calls[0]?.[1]);

    expect(printed).toContain('a@b.com');
    expect(printed).toContain('[REDACTED]');
    expect(printed).not.toContain('s3cret');
    expect(printed).not.toContain('abc123');
    expect(data.password).toBe('s3cret');
    expect(data.user.token).toBe('abc123');
  });

  test('redacts through withContext on error', () => {
    logger.withContext({ module: 'Users' }).error('msg', {
      data: { password: 's3cret' },
      redact_fields: ['password'],
    });
    expect(String(errorSpy.mock.calls[0]?.[1])).not.toContain('s3cret');
  });
});