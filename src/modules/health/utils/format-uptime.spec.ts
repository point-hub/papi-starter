
import { describe, expect, it } from 'bun:test';

import { formatUptime } from './format-uptime';

describe('formatUptime', () => {
  it('formats zero seconds', () => {
    expect(formatUptime(0)).toBe('0s');
  });

  it('formats seconds only', () => {
    expect(formatUptime(45)).toBe('45s');
  });

  it('formats minutes and seconds', () => {
    expect(formatUptime(65)).toBe('1m 5s');
  });

  it('formats hours and seconds', () => {
    expect(formatUptime(3600)).toBe('1h 0s');
  });

  it('formats hours, minutes, and seconds', () => {
    expect(formatUptime(3665)).toBe('1h 1m 5s');
  });

  it('formats days and seconds', () => {
    expect(formatUptime(86400)).toBe('1d 0s');
  });

  it('formats days, hours, minutes, and seconds', () => {
    expect(formatUptime(93784)).toBe('1d 2h 3m 4s');
  });

  it('omits units with zero values', () => {
    expect(formatUptime(86460)).toBe('1d 1m 0s');
  });

  it('floors fractional seconds', () => {
    expect(formatUptime(65.9)).toBe('1m 5s');
  });

  it('formats multiple days', () => {
    expect(formatUptime(259200)).toBe('3d 0s');
  });
});
