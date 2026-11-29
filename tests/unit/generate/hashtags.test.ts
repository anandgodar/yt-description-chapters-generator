import { describe, expect, it } from 'vitest';
import { selectHashtags, isHashtagToken } from '../../../src/lib/generate/hashtags';
import { buildUnits } from '../../../src/lib/generate/units';
import { parseTranscript } from '../../../src/lib/parse/index';
import { real } from '../../helpers';

function run(text: string, opts: { title?: string; cap?: number; lang?: 'en' | 'other'; sections?: [number, number][] | null } = {}) {
  const r = parseTranscript(text, opts.lang ?? 'en');
  if (!r.ok) throw new Error(r.error.message);
  const units = buildUnits(r.transcript, r.index);
  return selectHashtags(r.transcript, r.index, units, opts.sections ?? null, opts.title ?? '', opts.cap ?? 15);
}

describe('hashtag candidate tokens (R-3d)', () => {
  it('letters/marks/numbers/underscore, not digits, not number words, ≥ 3 graphemes (≥ 2 for CJK/Hangul/Thai)', () => {
    expect(isHashtagToken('spec', 'en')).toBe(true);
    expect(isHashtagToken('re-check', 'en')).toBe(false);
    expect(isHashtagToken('2026', 'en')).toBe(false);
    expect(isHashtagToken('twenty', 'en')).toBe(false);
    expect(isHashtagToken('twenty', 'other')).toBe(true);
    expect(isHashtagToken('ai', 'en')).toBe(false);
    expect(isHashtagToken('動画', 'other')).toBe(true);
    expect(isHashtagToken('v2_x', 'en')).toBe(true);
  });
});

describe('selectHashtags (R-3d)', () => {
  it('requires ≥ 2 occurrences and excludes stopwords; surface form #Capitalised', () => {
    const h = run('Parsers parse captions.\n\nParsers check captions.\n\nYeah yeah like like.');
    expect(h.items.map((x) => x.text)).toEqual(['#Parsers', '#Captions']);
    expect(h.items.map((x) => x.id)).toEqual(['tag-1', 'tag-2']);
  });
  it('compound bigram replaces its unigram (spec kit outranks spec); key-sharing skipped', () => {
    const text = ['spec kit makes plans.', 'spec kit runs tasks.', 'spec kit checks rules.', 'the spec file.', 'spec spec spec.'].join('\n\n');
    const h = run(text);
    expect(h.items[0]!.text).toBe('#SpecKit');
    expect(h.items.map((x) => x.text)).not.toContain('#Spec');
    expect(h.items.map((x) => x.text)).not.toContain('#SpecFile');
  });
  it('skips a candidate equal to a hashtag in the title, and respects 60 − title hashtags', () => {
    const text = 'Parsers parse captions.\n\nParsers check captions.\n\nTests catch bugs.\n\nTests catch bugs.';
    expect(run(text, { title: 'My #Parsers video' }).items.map((x) => x.text)).not.toContain('#Parsers');
    expect(run(text, { cap: 1 }).items).toHaveLength(1);
    const many = `${Array.from({ length: 59 }, (_, i) => `#t${i}`).join(' ')}`;
    expect(run(text, { title: many }).items).toHaveLength(1);
  });
  it('cites the segment(s) of the first occurrence and passes run grounding', () => {
    const h = run('One two.\n\nCaptions matter.\n\nCaptions again.');
    expect(h.items[0]!.citations).toEqual([1]);
    expect(h.items[0]!.grounding?.ok).toBe(true);
  });
  it("with 'other' no stopword or number-word exclusion applies (FR-007b)", () => {
    const h = run('the the twenty.\n\nthe twenty.', { lang: 'other' });
    expect(h.items.map((x) => x.text)).toEqual(expect.arrayContaining(['#The', '#Twenty']));
  });
  it('is deterministic on spec-kit-ep03.srt and gives 3 hashtags by default', () => {
    const a = run(real('spec-kit-ep03.srt'));
    const b = run(real('spec-kit-ep03.srt'));
    expect(a).toEqual(b);
    expect(a.items).toHaveLength(3);
    for (const x of a.items) expect(x.text).toMatch(/^#[\p{L}\p{M}\p{N}_]+$/u);
  });
});
