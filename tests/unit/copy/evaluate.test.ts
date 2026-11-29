import { describe, expect, it } from 'vitest';
import { evaluateCopyTargets, TARGETS } from '../../../src/lib/copy/evaluate';
import { copyConfirmation } from '../../../src/lib/validate/messages';
import { validateTitle } from '../../../src/lib/validate/title';
import { validateChapters } from '../../../src/lib/validate/chapters';
import { validateDescriptionBytes, validateBannedChars } from '../../../src/lib/validate/description';
import { validateHashtagItems, validateHashtagTotal } from '../../../src/lib/validate/hashtags';
import { assembleAll } from '../../../src/lib/copy/assemble';
import { chapterEnd } from '../../../src/lib/copy/evaluate';
import { utf8ByteLength } from '../../../src/lib/text/count';
import type { CheckContext, CopyEvaluation, Draft } from '../../../src/lib/types';
import { base, userLine, userTag } from './scenario';

const b = base();

/** Lib-api guarantee 3, checked independently of evaluateCopyTargets. */
function expectGuarantee3(draft: Draft, ctx: CheckContext) {
  const e = evaluateCopyTargets(draft, ctx);
  const a = assembleAll(draft);
  for (const t of TARGETS) {
    const blockingFails = [
      ...validateTitle(ctx.details.title),
      ...validateBannedChars(e[t].text, t, a[t].spans),
      ...(t === 'chapters' || t === 'description' ? validateChapters(a.chapters.text, chapterEnd(ctx)).filter((x) => x.status === 'fail') : []),
      ...(t === 'description' ? validateDescriptionBytes(e[t].text) : []),
      ...(t === 'hashtags' || t === 'description' ? validateHashtagTotal(ctx.details.title, e.description.text) : []),
      ...(t === 'hashtags' || t === 'description'
        ? validateHashtagItems(draft.hashtags.filter((h) => h.status !== 'flagged')).filter((x) => x.severity === 'blocking') : []),
    ].filter((x) => x.severity === 'blocking');
    if (e[t].state !== 'empty') expect(e[t].state === 'ready', t).toBe(blockingFails.length === 0);
  }
}

describe('evaluateCopyTargets', () => {
  it('guarantee 3 on the base and on mutated drafts', () => {
    expectGuarantee3(b.draft, b.ctx);
    expectGuarantee3({ ...b.draft, hashtags: [...b.draft.hashtags, userTag('tag-u1', '#a b')] }, b.ctx);
    expectGuarantee3({ ...b.draft, hook: b.draft.hook.map((h) => ({ ...h, text: `${h.text}<` })) }, b.ctx);
    expectGuarantee3(b.draft, { ...b.ctx, details: { ...b.ctx.details, title: 'x'.repeat(101) } });
  });
  it('hashtag total uses the description text for both hashtags and description', () => {
    const d: Draft = { ...b.draft, summary: [...b.draft.summary, userLine('sum-u1', Array.from({ length: 58 }, (_, i) => `#s${i}`).join(' '))] };
    const e = evaluateCopyTargets(d, b.ctx);
    expect(e.hashtags.state).toBe('blocked');
    expect(e.description.state).toBe('blocked');
    expect(e.hashtags.blocking.map((x) => x.ruleId)).toEqual(['hashtags.max-total']);
    expect(e.summary.state).toBe('ready');
  });
  it('bytes and chars of the description', () => {
    const e = evaluateCopyTargets(b.draft, b.ctx).description;
    expect(e.bytes).toBe(utf8ByteLength(e.text));
    expect(e.chars).toBe(e.text.length);
    expect(e.text.startsWith(b.draft.hook[0]!.text)).toBe(true);
  });
  it('empty state when a target has no content', () => {
    const e = evaluateCopyTargets({ ...b.draft, hook: [], hashtags: [] }, b.ctx);
    expect(e.hook.state).toBe('empty');
    expect(e.hashtags.state).toBe('empty');
    expect(e.description.state).toBe('ready');
  });
  it('duration.short note', () => {
    const s = base({ durationText: '20:00', durationMs: 1_200_000 });
    const n = evaluateCopyTargets(s.draft, s.ctx).description.notes.find((x) => x.ruleId === 'duration.short')!;
    expect(n.message).toBe("The duration (20:00) is shorter than the transcript's last cue (22:02). The duration you entered is used.");
    expect(n.severity).toBe('note');
  });
});

describe('copyConfirmation for every target (FR-024)', () => {
  const e = (target: CopyEvaluation['target'], items: number, omittedFlagged: number, bytes = 0): CopyEvaluation =>
    ({ target, text: 'x', state: 'ready', blocking: [], notes: [], omittedFlagged, bytes, chars: 1, items });
  it('hook', () => {
    expect(copyConfirmation(e('hook', 1, 0))).toBe('Copied the hook (1 sentence). No flagged lines were left out.');
    expect(copyConfirmation(e('hook', 2, 1))).toBe('Copied the hook (2 sentences). 1 flagged line was left out.');
  });
  it('summary', () => {
    expect(copyConfirmation(e('summary', 1, 2))).toBe('Copied the summary (1 line). 2 flagged lines were left out.');
    expect(copyConfirmation(e('summary', 4, 0))).toBe('Copied the summary (4 lines). No flagged lines were left out.');
  });
  it('hashtags', () => {
    expect(copyConfirmation(e('hashtags', 1, 1))).toBe('Copied 1 hashtag. 1 flagged line was left out.');
    expect(copyConfirmation(e('hashtags', 3, 2))).toBe('Copied 3 hashtags. 2 flagged lines were left out.');
  });
  it('description', () => {
    expect(copyConfirmation(e('description', 0, 0, 2431))).toBe('Copied the full description (2,431 bytes). No flagged lines were left out.');
    expect(copyConfirmation(e('description', 0, 1, 900))).toBe('Copied the full description (900 bytes). 1 flagged line was left out.');
    expect(copyConfirmation(e('description', 0, 2, 5000))).toBe('Copied the full description (5,000 bytes). 2 flagged lines were left out.');
  });
  it('blocked description message', () => {
    expect(copyConfirmation({ ...e('description', 0, 0), state: 'blocked' })).toBe("Nothing was copied: the full description can't be copied — see the messages above.");
  });
  it('omittedFlagged counts every kind of left-out item in the description', () => {
    const d: Draft = { ...b.draft,
      summary: b.draft.summary.map((x, i) => (i === 0 ? { ...x, status: 'flagged' as const } : x)),
      hashtags: b.draft.hashtags.map((x, i) => (i === 0 ? { ...x, status: 'flagged' as const } : x)) };
    expect(evaluateCopyTargets(d, b.ctx).description.omittedFlagged).toBe(2);
  });
});
