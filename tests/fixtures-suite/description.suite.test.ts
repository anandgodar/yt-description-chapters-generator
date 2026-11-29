// SC-008, lib-api guarantee 2, constitution V: hook/summary/hashtags over every fixture.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { buildUnits, evaluateCopyTargets, generateDraft, parseTranscript, removeFillers, validateDescriptionBytes } from '../../src/lib/index';
import { checkGrounding, checkHashtagGrounding } from '../../src/lib/ground/grounding';
import { citedKeys } from '../../src/lib/generate/chapters';
import type { CheckContext, VideoDetails } from '../../src/lib/types';
import { D, T, fixture } from '../helpers';

const derivedAll = ['ep01-hourless.vtt', 'ep03-styled.vtt', 'ep03-bom-crlf.srt', 'ep01-no-numbers.srt', 'ep03-overlap.srt',
  'ep01-youtube-copy.txt', 'ep03-inline.txt', 'ep03-untimed.txt', 'long-64min.srt', 'rolling-ep01.vtt'];
const files: [string, 'en' | 'other'][] = [
  [join(T, 'spec-kit-ep01.srt'), 'en'], [join(T, 'spec-kit-ep03.srt'), 'en'],
  ...derivedAll.map((f): [string, 'en'] => [join(D, f), 'en']),
  [join(T, 'synthetic-ja-01.srt'), 'other'], [join(T, 'synthetic-ar-01.srt'), 'other'], [join(T, 'synthetic-ar-01-untimed.txt'), 'other'],
];

it('covers 15 fixtures', () => expect(files).toHaveLength(15));

for (const [file, lang] of files) {
  const name = file.split('/').pop()!;
  describe(`description: ${name}`, () => {
    const details: VideoDetails = { title: 'Fixture video', durationText: '', durationMs: null, language: lang };
    const r = parseTranscript(fixture(file), lang);
    if (!r.ok) throw new Error(r.error.message);
    const ctx: CheckContext = { transcript: r.transcript, index: r.index, details };
    const draft = generateDraft(ctx);
    const units = buildUnits(r.transcript, r.index);
    const ev = evaluateCopyTargets(draft, ctx);
    const lines = [...draft.hook, ...draft.summary];

    it('produces a hook and a summary', () => {
      expect(draft.hook.length).toBeGreaterThan(0);
      expect(draft.summary.length).toBeGreaterThanOrEqual(2);
      expect(draft.hashtags.length).toBeGreaterThan(0);
    });
    it('SC-008: every hook/summary line equals removeFillers of a unit built from its cited segments, ≤ 200 chars', () => {
      for (const l of lines) {
        const unit = units.find((u) => u.citations.join() === l.citations.join() && removeFillers(u.text, lang) === l.text);
        expect(unit, l.text).toBeDefined();
        expect(l.text.length).toBeLessThanOrEqual(200);
        expect(l.sourceText).toBe(unit!.text);
      }
    });
    it('every generated line and hashtag passes the grounding check on its citations', () => {
      for (const l of lines) expect(checkGrounding(l.text, citedKeys(r.index, l.citations), lang).ok).toBe(true);
      for (const h of draft.hashtags) expect(checkHashtagGrounding(h.text, h.citations.map((c) => r.index.tokens[c]!)).ok).toBe(true);
    });
    it('flagged items never appear in any copy text', () => {
      for (const item of [...lines, ...draft.hashtags].filter((x) => x.status === 'flagged')) {
        for (const t of Object.values(ev)) expect(t.text).not.toContain(item.text);
      }
    });
    it('is deterministic', () => expect(generateDraft(ctx)).toEqual(draft));
  });
}

describe('long-64min.srt full description (Story 2 independent test)', () => {
  const r = parseTranscript(fixture(join(D, 'long-64min.srt')), 'en');
  if (!r.ok) throw new Error('parse');
  const ctx: CheckContext = { transcript: r.transcript, index: r.index, details: { title: 'Long video', durationText: '', durationMs: null, language: 'en' } };
  const draft = generateDraft(ctx);
  const e = evaluateCopyTargets(draft, ctx).description;
  it('is ready, ≤ 5,000 bytes, no < or >, blocks in order hook, summary, chapters, hashtags', () => {
    expect(e.state).toBe('ready');
    expect(validateDescriptionBytes(e.text)).toEqual([]);
    expect(e.text).not.toMatch(/[<>]/);
    const blocks = e.text.split('\n\n');
    expect(blocks).toHaveLength(4);
    expect(blocks[0]).toBe(draft.hook.map((h) => h.text).join(' '));
    expect(blocks[1]).toBe(draft.summary.map((s) => s.text).join('\n'));
    expect(blocks[2]!.startsWith('0:00 ')).toBe(true);
    expect(blocks[3]).toBe(draft.hashtags.map((h) => h.text).join(' '));
  });
});
