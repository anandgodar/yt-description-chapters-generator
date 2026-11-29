// SC-002a and lib-api guarantees 1–2 for chapters, over every timestamped fixture.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { evaluateCopyTargets, generateDraft, parseTranscript, validateChapters, validateTitle } from '../../src/lib/index';
import { checkGrounding } from '../../src/lib/ground/grounding';
import { citedKeys } from '../../src/lib/generate/chapters';
import { chapterEnd } from '../../src/lib/copy/evaluate';
import type { CheckContext, VideoDetails } from '../../src/lib/types';
import { D, T, fixture } from '../helpers';

const timedDerived = ['ep01-hourless.vtt', 'ep03-styled.vtt', 'ep03-bom-crlf.srt', 'ep01-no-numbers.srt', 'ep03-overlap.srt',
  'ep01-youtube-copy.txt', 'ep03-inline.txt', 'long-64min.srt', 'rolling-ep01.vtt'];
const files: [string, 'en' | 'other'][] = [
  [join(T, 'spec-kit-ep01.srt'), 'en'], [join(T, 'spec-kit-ep03.srt'), 'en'],
  ...timedDerived.map((f): [string, 'en'] => [join(D, f), 'en']),
  [join(T, 'synthetic-ja-01.srt'), 'other'], [join(T, 'synthetic-ar-01.srt'), 'other'],
];

it('covers 2 real + 9 timed derived + 2 FX-1 timed fixtures', () => expect(files).toHaveLength(13));

for (const [file, lang] of files) {
  const name = file.split('/').pop()!;
  describe(`chapters: ${name}`, () => {
    const details: VideoDetails = { title: 'Fixture video', durationText: '', durationMs: null, language: lang };
    const r = parseTranscript(fixture(file), lang);
    if (!r.ok) throw new Error(r.error.message);
    const ctx: CheckContext = { transcript: r.transcript, index: r.index, details };
    const draft = generateDraft(ctx);
    const ev = evaluateCopyTargets(draft, ctx).chapters;
    const knownMs = r.transcript.endMs ?? r.transcript.lastStartMs ?? 0;
    const real = !name.startsWith('synthetic');

    if (real && knownMs >= 180_000) {
      it('a real/derived fixture of ≥ 3 minutes produces ready chapters (non-vacuous)', () => {
        expect(validateTitle(details.title)).toEqual([]);
        expect(ev.state).toBe('ready');
      });
    }
    it('is deterministic', () => expect(generateDraft(ctx)).toEqual(draft));
    it('ready ⇒ every FR-013 validator passes on the exact copy text', () => {
      if (ev.state !== 'ready') return;
      const fails = validateChapters(ev.text, chapterEnd(ctx)).filter((x) => x.status === 'fail');
      expect(fails).toEqual([]);
    });
    it('first chapter is 0:00 and titles are grounded substrings of their sections', () => {
      if (draft.chapters.length === 0) return;
      expect(draft.chapters[0]!.timeText).toBe('0:00');
      for (const c of draft.chapters) {
        if (c.title === '') continue;
        const joined = c.citations.map((i) => r.transcript.segments[i]!.text).join(' ').replace(/\s+/g, ' ');
        expect(joined).toContain(c.title);
        expect(checkGrounding(c.title, citedKeys(r.index, c.citations), lang).ok).toBe(true);
      }
    });
    it('no flagged chapter appears in the copy text', () => {
      const lines = ev.text.split('\n');
      for (const c of draft.chapters.filter((x) => x.status === 'flagged')) {
        expect(lines).not.toContain(c.title ? `${c.timeText} ${c.title}` : c.timeText);
      }
    });
  });
}
