import { describe, expect, it } from 'vitest';
import { evaluateCopyTargets } from '../../../src/lib/copy/evaluate';
import { copyConfirmation } from '../../../src/lib/validate/messages';
import { generateDraft } from '../../../src/lib/generate/index';
import { parseTranscript } from '../../../src/lib/parse/index';
import type { ChapterItem, CheckContext, CopyEvaluation, Draft, VideoDetails } from '../../../src/lib/types';
import { edge, real } from '../../helpers';

function setup(text: string, over: Partial<VideoDetails> = {}) {
  const details: VideoDetails = { title: 'My video', durationText: '', durationMs: null, language: 'en', ...over };
  const r = parseTranscript(text, details.language);
  if (!r.ok) throw new Error(r.error.message);
  const ctx: CheckContext = { transcript: r.transcript, index: r.index, details };
  return { ctx, draft: generateDraft(ctx) };
}
const ch = (n: number, time: string, title: string, status: ChapterItem['status'] = 'generated'): ChapterItem =>
  ({ id: `ch-${n}`, timeText: time, title, raw: null, citations: [0], status, grounding: null });
const withChapters = (d: Draft, chapters: ChapterItem[]): Draft => ({ ...d, chapters, chaptersState: { kind: 'ok' }, origin: 'generated' });

describe('chapters copy target', () => {
  const base = setup(real('spec-kit-ep03.srt'));

  it('generated → timeText + " " + title, one per line', () => {
    const e = evaluateCopyTargets(base.draft, base.ctx).chapters;
    expect(e.state).toBe('ready');
    expect(e.text).toBe(base.draft.chapters.map((c) => `${c.timeText} ${c.title}`).join('\n'));
    expect(e.text.startsWith('0:00 ')).toBe(true);
  });
  it('unedited existing list → raw', () => {
    const s = setup(edge('chapter-list-story1-s3.txt'), { durationText: '1:10:00', durationMs: 4_200_000 });
    const e = evaluateCopyTargets(s.draft, s.ctx).chapters;
    expect(e.text).toBe('00:00 Intro\n04:15 Setup\n1:02:03 Wrap up');
    expect(e.state).toBe('ready');
  });
  it('empty included title → timeText alone and blocked', () => {
    const d = withChapters(base.draft, [ch(1, '0:00', 'Intro'), ch(2, '1:00', '', 'approved'), ch(3, '3:00', 'End')]);
    const e = evaluateCopyTargets(d, base.ctx).chapters;
    expect(e.text).toBe('0:00 Intro\n1:00\n3:00 End');
    expect(e.state).toBe('blocked');
    expect(e.blocking.map((b) => b.ruleId)).toEqual(['chapters.empty-title']);
  });
  it('title failures block the chapters target', () => {
    const s = setup(real('spec-kit-ep03.srt'), { title: '' });
    const e = evaluateCopyTargets(s.draft, s.ctx).chapters;
    expect(e.state).toBe('blocked');
    expect(e.blocking.map((b) => b.ruleId)).toEqual(['title.required']);
  });
  it('Story 1 scenario 7: skipped last-chapter check is a note, and runs once a duration is given', () => {
    const s = setup(edge('chapter-list-story1-s3.txt'));
    const e = evaluateCopyTargets(s.draft, s.ctx).chapters;
    expect(e.state).toBe('ready');
    expect(e.notes.map((n) => [n.ruleId, n.status])).toEqual([['chapters.last-before-end', 'skipped']]);
    const withDur = setup(edge('chapter-list-story1-s3.txt'), { durationText: '1:02:05', durationMs: 3_725_000 });
    const e2 = evaluateCopyTargets(withDur.draft, withDur.ctx).chapters;
    expect(e2.notes).toEqual([]);
    expect(e2.blocking.map((b) => b.ruleId)).toEqual(['chapters.last-before-end']);
  });
  it('a flagged chapter is left out and counted', () => {
    const d = withChapters(base.draft, [ch(1, '0:00', 'Intro'), ch(2, '1:00', 'Middle'), ch(3, '2:00', 'Bad', 'flagged'), ch(4, '3:00', 'End')]);
    const e = evaluateCopyTargets(d, base.ctx).chapters;
    expect(e.text).toBe('0:00 Intro\n1:00 Middle\n3:00 End');
    expect(e.omittedFlagged).toBe(1);
    expect(e.state).toBe('ready');
    expect(copyConfirmation(e)).toBe('Copied 3 chapters. 1 flagged line was left out.');
  });
  it('FR-024a: 3 chapters with one flagged → blocked with attribution naming the chapter', () => {
    const d = withChapters(base.draft, [ch(1, '0:00', 'Intro'), ch(2, '1:00', 'Odd words', 'flagged'), ch(3, '3:00', 'End')]);
    const e = evaluateCopyTargets(d, base.ctx).chapters;
    expect(e.state).toBe('blocked');
    const b = e.blocking.find((x) => x.ruleId === 'chapters.min-count')!;
    expect(b.message).toBe('There are 2 chapters. YouTube needs at least 3. Add 1 more. This happens because chapter 2 ("Odd words") is flagged and left out. Edit or approve chapter 2 to include it.');
    expect(b.causedBy).toEqual(['ch-2']);
    expect(copyConfirmation(e)).toBe("Nothing was copied: the chapters can't be copied — see the messages above. This happens because chapter 2 (\"Odd words\") is flagged and left out. Edit or approve chapter 2 to include it.");
  });
  it('Story 1 scenario 6 blocks chapters', () => {
    const s = setup(edge('chapter-list-story1-s6.txt'));
    const e = evaluateCopyTargets(s.draft, s.ctx).chapters;
    expect(e.state).toBe('blocked');
    expect(e.blocking.map((b) => [b.ruleId, b.location.chapter])).toEqual([['chapters.min-length', 1]]);
    expect(copyConfirmation(e)).toBe("Nothing was copied: the chapters can't be copied — see the messages above.");
  });
  it('copyConfirmation for 0/1/2 omitted', () => {
    const e: CopyEvaluation = { target: 'chapters', text: 'x', state: 'ready', blocking: [], notes: [], omittedFlagged: 0, bytes: 1, chars: 1, items: 5 };
    expect(copyConfirmation(e)).toBe('Copied 5 chapters. No flagged lines were left out.');
    expect(copyConfirmation({ ...e, omittedFlagged: 1 })).toBe('Copied 5 chapters. 1 flagged line was left out.');
    expect(copyConfirmation({ ...e, omittedFlagged: 2 })).toBe('Copied 5 chapters. 2 flagged lines were left out.');
    expect(copyConfirmation({ ...e, items: 1 })).toBe('Copied 1 chapter. No flagged lines were left out.');
  });
  it('blocked chapter state → empty target', () => {
    const s = setup(edge('short-20s.srt'));
    expect(evaluateCopyTargets(s.draft, s.ctx).chapters.state).toBe('empty');
  });
});
