import { describe, expect, it } from 'vitest';
import { detectFormat } from '../../../src/lib/parse/detect';
import { normalizeInput } from '../../../src/lib/text/normalize';
import { derived, edge, real } from '../../helpers';

const d = (t: string) => detectFormat(normalizeInput(t));

describe('format detection order (R-7)', () => {
  it('WEBVTT header first', () => {
    expect(d('WEBVTT\n\n00:01.000 --> 00:02.000\nhi')).toBe('vtt');
    expect(d('WEBVTT\n\n00:00:01,000 --> 00:00:02,000\nhi')).toBe('vtt');
    expect(d(derived('ep01-hourless.vtt'))).toBe('vtt');
  });
  it('SRT when an arrow line exists', () => {
    expect(d(real('spec-kit-ep01.srt'))).toBe('srt');
    expect(d(derived('ep03-bom-crlf.srt'))).toBe('srt');
    expect(d(derived('ep01-no-numbers.srt'))).toBe('srt');
    expect(d('0:00 Intro\n00:00:01,000 --> 00:00:02,000\nhi')).toBe('srt');
  });
  it('chapter lists regardless of rule failures (FR-006c)', () => {
    expect(d(edge('chapter-list-story1-s3.txt'))).toBe('chapter-list');
    expect(d(edge('chapter-list-story1-s6.txt'))).toBe('chapter-list');
    expect(d('5:00 Late start\n1:00 Out of order\n')).toBe('chapter-list');
  });
  it('an 11-word line breaks the chapter-list shape', () => {
    expect(d('0:00 Intro\n1:00 one two three four five six seven eight nine ten\n')).toBe('chapter-list');
    expect(d('0:00 Intro\n1:00 one two three four five six seven eight nine ten eleven\n')).toBe('plain-timed');
  });
  it('a Japanese chapter list counts Intl.Segmenter word tokens', () => {
    expect(d('0:00 はじめに\n1:00 設定の方法\n2:00 まとめ\n')).toBe('chapter-list');
  });
  it('plain timed and untimed', () => {
    expect(d(derived('ep01-youtube-copy.txt'))).toBe('plain-timed');
    expect(d(derived('ep03-inline.txt'))).toBe('plain-timed');
    expect(d(edge('duplicate-ts.txt'))).toBe('plain-timed');
    expect(d('Intro words here\n0:00\nhello there')).toBe('plain-timed');
    expect(d(derived('ep03-untimed.txt'))).toBe('plain-untimed');
    expect(d('just some text\nwith no times')).toBe('plain-untimed');
  });
});
