import { describe, expect, it } from 'vitest';
import { buildUnits } from '../../../src/lib/generate/units';
import { parseTranscript } from '../../../src/lib/parse/index';
import { edge, real } from '../../helpers';

function units(text: string, lang: 'en' | 'other' = 'en') {
  const r = parseTranscript(text, lang);
  if (!r.ok) throw new Error(r.error.message);
  return { u: buildUnits(r.transcript, r.index), t: r.transcript };
}

describe('punctuated units (sentences, R-2)', () => {
  it('does not split on a decimal or after an abbreviation', () => {
    const { u } = units(edge('abbrev-decimal.txt'));
    expect(u.map((x) => x.text)).toEqual(['Dr. Smith paid 3.5 dollars.', 'Then he left.']);
  });
  it('does not end after a single letter; ends after terminators plus closing quotes', () => {
    const { u } = units('He said "Stop!" and J. Doe left. Then (it ended.) Next one? Yes… "Done."');
    expect(u.map((x) => x.text)).toEqual(['He said "Stop!"', 'and J. Doe left.', 'Then (it ended.)', 'Next one?', 'Yes…', '"Done."']);
  });
  it('joins segments with single spaces and cites every overlapped segment', () => {
    const { u } = units(real('spec-kit-ep03.srt'));
    expect(u[0]!.text).toBe('I asked Spec Kit to spec the same YouTube description tool twice with the exact same feature request.');
    expect(u[0]!.citations).toEqual([0, 1]);
    expect(u[0]!.startMs).toBe(0);
    expect(u[1]!.text).toBe('Same words, same tool, same AI.');
    expect(u[1]!.citations).toEqual([2]);
    // a sentence beginning mid-cue takes the start time of the cue holding its first word
    const r = parseTranscript(real('spec-kit-ep03.srt'), 'en');
    if (!r.ok) throw new Error('parse');
    const all = buildUnits(r.transcript, r.index);
    const mid = all.filter((x) => !r.transcript.segments[x.firstSegment]!.text.startsWith(x.text.slice(0, 15)));
    expect(mid.length).toBeGreaterThan(0);
    for (const x of mid) {
      expect(r.transcript.segments[x.firstSegment]!.text).toContain(x.text.split(' ')[0]!);
      expect(x.startMs).toBe(r.transcript.segments[x.firstSegment]!.startMs);
    }
    // "Option A." does not end after the single letter A
    expect(all.some((x) => x.text.startsWith('Option A. Cut where the words change most.'))).toBe(true);
  });
  it('never contains newlines or runs of spaces', () => {
    for (const x of units(real('spec-kit-ep03.srt')).u) expect(x.text).not.toMatch(/\s{2,}|\n/);
  });
});

describe('unpunctuated units (caption phrases, R-2)', () => {
  const { u, t } = units(real('spec-kit-ep01.srt'));
  it('ep01 is unpunctuated', () => expect(t.punctuated).toBe(false));
  it('first phrase ends "…you get 20 title ideas" (short-cue attachment before the cap)', () => {
    expect(u[0]!.text).toBe('this is a tool i built for youtube creators you type a topic and you get 20 title ideas');
    expect(u[0]!.citations).toEqual([0, 1]);
  });
  it('"…195 passing tests" stays together', () => {
    const x = u.find((v) => v.text.includes('195 passing'))!;
    expect(x.text.endsWith('195 passing tests')).toBe(true);
  });
  it('a phrase never splits a cue', () => {
    const seen = u.flatMap((x) => x.citations);
    expect(seen).toEqual(t.segments.map((s) => s.index));
  });
  it('caps at 15 words, at most one attached short cue', () => {
    for (const x of u) {
      const firstCues = x.citations.slice(0, -1);
      const wordsBeforeLast = firstCues.reduce((n, c) => n + t.segments[c]!.text.split(' ').length, 0);
      expect(wordsBeforeLast).toBeLessThan(15 + 15);
    }
  });
  it('a 700 ms pause ends a phrase', () => {
    const srt = '1\n00:00:00,000 --> 00:00:01,000\none two\n\n2\n00:00:01,700 --> 00:00:02,000\nthree four\n\n3\n00:00:02,000 --> 00:00:03,000\nfive six';
    expect(units(srt).u.map((x) => x.text)).toEqual(['one two', 'three four five six']);
    const srt2 = srt.replace('00:00:01,700', '00:00:01,699');
    expect(units(srt2).u.map((x) => x.text)).toEqual(['one two three four five six']);
  });
  it('15-word cap without a short cue', () => {
    const w = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => `w${a + i}`).join(' ');
    const srt = `1\n00:00:00,000 --> 00:00:05,000\n${w(0, 15)}\n\n2\n00:00:05,000 --> 00:00:06,000\n${w(15, 18)}\n\n3\n00:00:06,000 --> 00:00:07,000\n${w(18, 20)}`;
    expect(units(srt).u.map((x) => x.citations)).toEqual([[0], [1, 2]]);
  });
  it('short cue with a positive gap is not attached', () => {
    const w = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => `w${a + i}`).join(' ');
    const srt = `1\n00:00:00,000 --> 00:00:05,000\n${w(0, 16)}\n\n2\n00:00:05,100 --> 00:00:06,000\nlast\n`;
    expect(units(srt).u.map((x) => x.citations)).toEqual([[0], [1]]);
  });
});

describe('untimed unpunctuated', () => {
  it('one unit per input line', () => {
    const { u } = units('first line has words\nsecond line has words\nthird line');
    expect(u.map((x) => [x.text, x.citations, x.startMs])).toEqual([
      ['first line has words', [0], null], ['second line has words', [1], null], ['third line', [2], null],
    ]);
  });
});
