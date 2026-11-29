import { describe, expect, it } from 'vitest';
import { comparisonKey, normalizeInput } from '../../../src/lib/text/normalize';
import { isContentToken, isNumber, isStopword, wordTokens } from '../../../src/lib/text/tokenize';

describe('normalizeInput', () => {
  it('strips one leading BOM', () => {
    expect(normalizeInput('﻿abc')).toBe('abc');
    expect(normalizeInput('﻿﻿abc')).toBe('﻿abc');
  });
  it('turns CRLF and CR into LF', () => expect(normalizeInput('a\r\nb\rc\n')).toBe('a\nb\nc\n'));
  it('applies NFC', () => expect(normalizeInput('é')).toBe('é'));
});

describe('comparisonKey', () => {
  it('maps typographic apostrophes to ASCII', () => {
    expect(comparisonKey('don’t')).toBe(comparisonKey("don't"));
    expect(comparisonKey('‘quoted')).toBe("'quoted");
  });
  it('lower-cases simply (pinned consequences)', () => {
    expect(comparisonKey('STRASSE')).toBe('strasse');
    expect(comparisonKey('STRASSE')).not.toBe(comparisonKey('straße'));
    expect(comparisonKey('İ')).toBe('i̇');
    expect(comparisonKey('İ')).not.toBe('i');
    expect(comparisonKey('ΟΔΟΣ')).toBe('οδος');
  });
});

describe('wordTokens', () => {
  it("keeps i'll and re-check as single tokens", () => {
    expect(wordTokens("i'll re-check it").map((t) => t.text)).toEqual(["i'll", 're-check', 'it']);
  });
  it('gives UTF-16 offsets', () => {
    const t = wordTokens('ab  cd');
    expect(t.map((x) => [x.start, x.end])).toEqual([[0, 2], [4, 6]]);
  });
  it('splits Japanese as Intl.Segmenter does (expectation recorded from Intl.Segmenter, not hand-checked)', () => {
    const text = '今日はスペックキットについて話します。';
    const expected = [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)]
      .filter((s) => s.isWordLike).map((s) => s.segment);
    expect(wordTokens(text).map((t) => t.text)).toEqual(expected);
    expect(expected.length).toBeGreaterThan(3);
  });
});

describe('isNumber', () => {
  it('detects digit numbers in both languages', () => {
    for (const lang of ['en', 'other'] as const) {
      expect(isNumber('3.5', lang)).toBe(true);
      expect(isNumber('1,000', lang)).toBe(true);
      expect(isNumber('20', lang)).toBe(true);
      expect(isNumber('v2', lang)).toBe(false);
    }
  });
  it("number words count only for 'en'", () => {
    expect(isNumber('twenty', 'en')).toBe(true);
    expect(isNumber('twenty', 'other')).toBe(false);
  });
});

describe('content tokens', () => {
  it("'en': stopword groups A/B/C excluded, digit numbers included", () => {
    expect(isStopword('in', 'en')).toBe(true);
    expect(isContentToken('in', 'en')).toBe(false); // A
    expect(isContentToken('yeah', 'en')).toBe(false); // B
    expect(isContentToken('twenty', 'en')).toBe(false); // C
    expect(isContentToken('41', 'en')).toBe(true);
    expect(isContentToken('constitution', 'en')).toBe(true);
  });
  it("'other': every word token is a content token (FR-007b)", () => {
    expect(isStopword('in', 'other')).toBe(false);
    expect(isContentToken('in', 'other')).toBe(true);
    expect(isContentToken('me', 'other')).toBe(true);
    expect(isContentToken('twenty', 'other')).toBe(true);
  });
});
