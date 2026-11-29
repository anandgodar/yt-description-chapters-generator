import { describe, expect, it } from 'vitest';
import { formatTimestamp, parseDuration, parseTimestamp } from '../../../src/lib/parse/timestamp';

describe('parseTimestamp', () => {
  it.each([
    ['00:01:02,500', 62_500],
    ['00:01:02.500', 62_500],
    ['1:02:03,5', 3_723_500],
    ['01:02.500', 62_500],
    ['00:00:00.000', 0],
    ['4:15', 255_000],
    ['04:15', 255_000],
    ['00:00', 0],
    ['1:02:03', 3_723_000],
    ['01:02:03', 3_723_000],
    ['[12:30]', 750_000],
  ])('%s → %d ms', (text, ms) => expect(parseTimestamp(text)).toBe(ms));

  it.each(['00:61:00,000', '00:00:60,000', '4:60', '60:00', '1:5', 'abc', '', '12:30 text', '-1:00'])(
    'rejects %s', (text) => expect(parseTimestamp(text)).toBeNull());
});

describe('formatTimestamp', () => {
  it.each([
    [0, '0:00'],
    [999, '0:00'],
    [9_999, '0:09'],
    [255_000, '4:15'],
    [3_599_999, '59:59'],
    [3_600_000, '1:00:00'],
    [3_723_900, '1:02:03'],
  ])('%d ms → %s', (ms, text) => expect(formatTimestamp(ms)).toBe(text));
});

describe('parseDuration', () => {
  it('returns null for empty text', () => {
    expect(parseDuration('')).toBeNull();
    expect(parseDuration('   ')).toBeNull();
  });
  it('parses plain-text forms', () => {
    expect(parseDuration('12:30')).toEqual({ ms: 750_000 });
    expect(parseDuration(' 1:02:03 ')).toEqual({ ms: 3_723_000 });
  });
  it('returns the duration.invalid message for bad text', () => {
    expect(parseDuration('twelve')).toEqual({ error: 'Enter the duration like 12:30 or 1:02:03.' });
    expect(parseDuration('12:75')).toEqual({ error: 'Enter the duration like 12:30 or 1:02:03.' });
  });
});
