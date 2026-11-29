import { describe, expect, it } from 'vitest';
import { checkGrounding, checkHashtagGrounding } from '../../../src/lib/ground/grounding';
import { parseTranscript } from '../../../src/lib/parse/index';
import { wordTokens } from '../../../src/lib/text/tokenize';
import { real } from '../../helpers';

const keys = (text: string) => new Set(wordTokens(text).map((t) => t.key));

describe('checkGrounding (R-11)', () => {
  const src = keys('we wrote 20 tests for the parser and twenty more for the validator');

  it('passes when every content token and number is in the source', () => {
    expect(checkGrounding('Parser tests: 20', src, 'en')).toEqual({ scope: 'cited', missing: [], ok: true });
  });
  it('returns missing content tokens and numbers as written, in order, de-duplicated', () => {
    const r = checkGrounding('Great Parser and GREAT 41 tests, great 41', src, 'en');
    expect(r.missing).toEqual(['Great', '41']);
    expect(r.ok).toBe(false);
  });
  it('checks number words as numbers', () => {
    expect(checkGrounding('twenty tests', src, 'en').missing).toEqual([]);
    expect(checkGrounding('thirty tests', src, 'en').missing).toEqual(['thirty']);
  });
  it('ignores stopwords', () => {
    expect(checkGrounding('we really think about the parser', src, 'en').missing).toEqual([]);
  });
  it('exempts timestamps', () => {
    expect(checkGrounding('4:15 parser 1:02:03 [12:30]', src, 'en').missing).toEqual([]);
  });
  it('casing is exempt', () => expect(checkGrounding('PARSER Validator', src, 'en').ok).toBe(true));
  it("'other': every word is checked, number words are plain words (FR-007b)", () => {
    expect(checkGrounding('parser in', src, 'other').missing).toEqual(['in']);
    expect(checkGrounding('parser twenty', keys('parser'), 'other').missing).toEqual(['twenty']);
    expect(checkGrounding('parser in', src, 'en').missing).toEqual([]);
    expect(checkGrounding('parser twenty', keys('parser twenty'), 'en').missing).toEqual([]);
  });
  it('scope can be set for edited lines', () => {
    expect(checkGrounding('parser', src, 'en', 'transcript+typed').scope).toBe('transcript+typed');
  });

  it('FX-1 Japanese and Arabic lines pass against their own segments with other', () => {
    for (const f of ['synthetic-ja-01.srt', 'synthetic-ar-01.srt']) {
      const r = parseTranscript(real(f), 'other');
      if (!r.ok) throw new Error(r.error.message);
      for (const seg of r.transcript.segments) {
        expect(checkGrounding(seg.text, r.index.segmentKeySets[seg.index]!, 'other').ok, seg.text).toBe(true);
      }
      expect(checkGrounding('完全に新しい言葉', r.index.segmentKeySets[1]!, 'other').ok).toBe(false);
    }
  });
});

describe('hashtag grounding (run concatenation)', () => {
  const tokens = [wordTokens('today we talk about video editing on a laptop')];
  it('#VideoEditing ← "video editing" passes, casing exempt', () => {
    expect(checkHashtagGrounding('#VideoEditing', tokens).ok).toBe(true);
    expect(checkHashtagGrounding('#videoediting', tokens).ok).toBe(true);
    expect(checkHashtagGrounding('#Laptop', tokens).ok).toBe(true);
  });
  it('#VideoEdits fails', () => {
    const r = checkHashtagGrounding('#VideoEdits', tokens);
    expect(r).toEqual({ scope: 'cited', missing: ['#VideoEdits'], ok: false });
  });
  it('runs may cross cited segments in order', () => {
    expect(checkHashtagGrounding('#LaptopNext', [wordTokens('on a laptop'), wordTokens('next time')]).ok).toBe(true);
  });
});
