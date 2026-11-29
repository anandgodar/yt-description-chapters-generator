import { describe, expect, it } from 'vitest';
import { addItem, applyFix, approveItem, editItem, setHashtagCap } from '../../../src/lib/edit/reducers';
import { evaluateCopyTargets, TARGETS } from '../../../src/lib/copy/evaluate';
import { copyConfirmation } from '../../../src/lib/validate/messages';
import type { CopyTarget, Draft } from '../../../src/lib/types';
import { base } from '../copy/scenario';

const b = base();
const blocked = (d: Draft) => {
  const e = evaluateCopyTargets(d, b.ctx);
  return TARGETS.filter((t) => e[t].state === 'blocked');
};

describe('Story 3 through the lib API', () => {
  it('scenario 1: chapter 4 earlier than chapter 3 → chapters.ascending, chapters + description blocked', () => {
    const c2 = b.draft.chapters[1]!;
    const c3 = b.draft.chapters[2]!;
    const d = editItem(b.draft, b.draft.chapters[3]!.id, { timeText: c2.timeText }, b.ctx);
    const e = evaluateCopyTargets(d, b.ctx);
    const r = e.chapters.blocking.find((x) => x.ruleId === 'chapters.ascending')!;
    expect(r.message).toBe(`Chapter 4 (${c2.timeText}) is not after chapter 3 (${c3.timeText}). Times must go up with no repeats. Change chapter 4's time or move it.`);
    expect(blocked(d)).toEqual<CopyTarget[]>(['chapters', 'description']);
  });
  it('scenario 2: < in the hook → position, text unchanged until applyFix', () => {
    const h = b.draft.hook[0]!;
    const d = editItem(b.draft, h.id, { text: `${h.text} <` }, b.ctx);
    const e = evaluateCopyTargets(d, b.ctx);
    const r = e.hook.blocking.find((x) => x.ruleId === 'text.banned-chars')!;
    expect(r.location.line).toBe(1);
    expect(r.location.char).toBe(h.text.length + 2);
    expect(d.hook[0]!.text.endsWith('<')).toBe(true);
    const fixed = applyFix(d, r.fix!);
    expect(fixed.hook[0]!.text).toBe(`${h.text} ‹`);
    expect(evaluateCopyTargets(fixed, b.ctx).hook.state).toBe('ready');
  });
  it('scenarios 3–4: a flagged line is left out (omittedFlagged = 1); approving or editing it includes it', () => {
    const f: Draft = { ...b.draft, summary: b.draft.summary.map((s, i) => (i === 0 ? { ...s, status: 'flagged' as const } : s)) };
    const e = evaluateCopyTargets(f, b.ctx).description;
    expect(e.omittedFlagged).toBe(1);
    expect(e.text).not.toContain(f.summary[0]!.text);
    expect(copyConfirmation(e)).toMatch(/1 flagged line was left out\.$/);
    for (const d of [approveItem(f, 'sum-1'), editItem(f, 'sum-1', { text: f.summary[0]!.text }, b.ctx)]) {
      const e2 = evaluateCopyTargets(d, b.ctx).description;
      expect(e2.text).toContain(f.summary[0]!.text);
      expect(e2.omittedFlagged).toBe(0);
    }
  });
  it('scenario 6: a hashtag with a space blocks hashtags and description', () => {
    const d = editItem(b.draft, 'tag-1', { text: '#video editing' }, b.ctx);
    expect(blocked(d)).toEqual<CopyTarget[]>(['hashtags', 'description']);
    expect(evaluateCopyTargets(d, b.ctx).hashtags.blocking[0]!.ruleId).toBe('hashtags.no-spaces');
  });
  it('hashtag cap can be raised only until title + output reaches 60', () => {
    let d = setHashtagCap(b.draft, 100, b.ctx);
    expect(d.hashtagCap).toBe(60);
    d = addItem(d, 'summary', null);
    d = editItem(d, d.summary[d.summary.length - 1]!.id, { text: '#one #two' }, b.ctx);
    expect(setHashtagCap(d, 100, b.ctx).hashtagCap).toBe(58);
  });
});
