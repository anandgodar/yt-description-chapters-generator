import { describe, expect, it } from 'vitest';
import { charCount, graphemePosition, utf8ByteLength } from '../../../src/lib/text/count';

const enc = new TextEncoder();

describe('utf8ByteLength', () => {
  const samples: Record<string, string> = {
    ascii: 'Hello, world!',
    latin1: 'café naïve façade',
    cjk: '今日はスペックキット',
    arabic: 'مرحبا بكم في هذا الفيديو',
    emoji: '👍🏽 👨‍👩‍👧‍👦 🏳️‍🌈',
    loneHigh: 'a\uD800b',
    loneLow: 'a\uDC00b',
    empty: '',
  };
  for (const [name, s] of Object.entries(samples)) {
    it(`equals TextEncoder for ${name}`, () => expect(utf8ByteLength(s)).toBe(enc.encode(s).length));
  }
});

describe('charCount', () => {
  it('counts UTF-16 code units (R-4)', () => {
    expect(charCount('abc')).toBe(3);
    expect(charCount('👍')).toBe(2);
    expect(charCount('👨‍👩‍👧‍👦')).toBe('👨‍👩‍👧‍👦'.length);
  });
});

describe('graphemePosition', () => {
  it('converts a UTF-16 offset to 1-based line and grapheme character', () => {
    expect(graphemePosition('abc', 0)).toEqual({ line: 1, char: 1 });
    expect(graphemePosition('abc', 2)).toEqual({ line: 1, char: 3 });
    expect(graphemePosition('ab\ncd', 3)).toEqual({ line: 2, char: 1 });
    const s = '👨‍👩‍👧‍👦<';
    expect(graphemePosition(s, s.indexOf('<'))).toEqual({ line: 1, char: 2 });
    const t = 'éx\nyé<';
    expect(graphemePosition(t, t.indexOf('<'))).toEqual({ line: 2, char: 3 });
  });
});
