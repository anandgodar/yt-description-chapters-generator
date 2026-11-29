import { describe, expect, it } from 'vitest';
import { parseTranscript } from '../../../src/lib/parse/index';
import { buildTitleContext, titleCandidates, selectChapterTitle } from '../../../src/lib/generate/titles';

function ctx(text: string, lang: 'en' | 'other' = 'en') {
  const r = parseTranscript(text, lang);
  if (!r.ok) throw new Error(r.error.message);
  return buildTitleContext(r.transcript, r.index);
}
function srt(cues: string[], gapMs = 0, cueMs = 3000) {
  let t = 0;
  const p = (n: number) => String(n).padStart(2, '0');
  const ts = (ms: number) => `00:${p(Math.floor(ms / 60000))}:${p(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
  return cues.map((c, i) => { const a = t; t += cueMs; const s = `${i + 1}\n${ts(a)} --> ${ts(t)}\n${c}`; t += gapMs; return s; }).join('\n\n');
}
const one = () => 1;
const texts = (c: ReturnType<typeof ctx>, a: number, b: number, whole = false) =>
  titleCandidates(c, a, b, whole).map((x) => x.text);

describe('chapter title runs (R-3b)', () => {
  it('opening window: 40 words or 5 segments, whichever first', () => {
    const tenWords = (k: number) => Array.from({ length: 10 }, (_, i) => `w${k}x${i}`).join(' ') + '.';
    const c = ctx(srt(Array.from({ length: 8 }, (_, k) => tenWords(k))));
    const cands = titleCandidates(c, 0, 7, false);
    expect(Math.max(...cands.map((x) => x.segment))).toBe(3); // 4 segments = 40 words
    const short = ctx(srt(Array.from({ length: 8 }, (_, k) => `alpha${k} beta${k}.`)));
    expect(Math.max(...titleCandidates(short, 0, 7, false).map((x) => x.segment))).toBe(4); // 5 segments
  });
  it('run length 2–8 punctuated, 2–5 unpunctuated', () => {
    const words = 'aa bb cc dd ee ff gg hh ii jj';
    const p = ctx(srt([words + '.']));
    expect(Math.max(...titleCandidates(p, 0, 0, false).map((x) => x.length))).toBe(8);
    expect(Math.min(...titleCandidates(p, 0, 0, false).map((x) => x.length))).toBe(2);
    const u = ctx(srt([words]));
    expect(Math.max(...titleCandidates(u, 0, 0, false).map((x) => x.length))).toBe(5);
  });
  it('never crosses punctuation or a unit boundary', () => {
    const c = ctx(srt(['Alpha beta, gamma delta. Epsilon zeta.']));
    expect(texts(c, 0, 0)).toEqual(['Alpha beta', 'gamma delta', 'Epsilon zeta']);
  });
  it('unpunctuated: never crosses a cue pause (gap > 0), may cross touching cues', () => {
    expect(texts(ctx(srt(['alpha beta', 'gamma delta'], 0)), 0, 1)).toContain('beta gamma');
    expect(texts(ctx(srt(['alpha beta', 'gamma delta'], 100)), 0, 1)).not.toContain('beta gamma');
  });
  it('no stopword at either edge; with other there are no stopwords', () => {
    const en = texts(ctx(srt(['the spec kit for the win'])), 0, 0);
    expect(en).toContain('spec kit');
    expect(en.some((t) => /^(the|for) |\b(the|for)$/.test(t))).toBe(false);
    const other = texts(ctx(srt(['the spec kit for the win']), 'other'), 0, 0);
    expect(other).toContain('the spec');
  });
  it('needs at least 2 distinct content keys', () => {
    expect(texts(ctx(srt(['code code'])), 0, 0)).toEqual([]);
    expect(texts(ctx(srt(['Spec the spec'])), 0, 0)).toEqual([]);
  });
  it('score Σ salience / √L; ties → earlier start, then shorter', () => {
    const c = ctx(srt(['alpha beta gamma delta']));
    const sal = (k: string) => (k === 'gamma' ? 10 : 1);
    // alpha beta gamma: 12/√3 = 6.93; beta gamma: 11/√2 = 7.78; gamma delta: 7.78 → earlier wins
    expect(selectChapterTitle(c, 0, 0, sal, [])!.text).toBe('beta gamma');
    expect(selectChapterTitle(c, 0, 0, one, [])!.text).toBe('alpha beta gamma delta');
  });
  it('skips the key sequence of an earlier title', () => {
    const c = ctx(srt(['alpha beta gamma delta']));
    expect(selectChapterTitle(c, 0, 0, one, [['alpha', 'beta', 'gamma', 'delta']])!.text).toBe('alpha beta gamma');
  });
  it('window grows to the whole section when the opening window has no candidate', () => {
    const c = ctx(srt(['the the.', 'and and.', 'of of.', 'to to.', 'in in.', 'real topic words.']));
    expect(selectChapterTitle(c, 0, 5, one, [])!.text).toBe('real topic words');
  });
  it('no candidate → null (chapter flagged "no title found")', () => {
    expect(selectChapterTitle(ctx(srt(['the the.', 'and so.'])), 0, 1, one, [])).toBeNull();
  });
  it('title text is the exact source substring with whitespace collapsed', () => {
    const c = ctx(srt(['Greetings   Spec\nKit World']));
    expect(selectChapterTitle(c, 0, 0, one, [])!.text).toBe('Greetings Spec Kit World');
  });
});
