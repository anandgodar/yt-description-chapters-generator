import { describe, expect, it } from 'vitest';
import { BLOCKING_MATRIX } from '../../../src/lib/copy/blockingMatrix';
import { evaluateCopyTargets, TARGETS } from '../../../src/lib/copy/evaluate';
import type { CheckContext, CopyTarget, Draft } from '../../../src/lib/types';
import { base, userLine, userTag } from './scenario';
import { derived } from '../../helpers';

type Scenario = () => { ctx: CheckContext; draft: Draft; rule: string };

const b = base();
const withHook = (d: Draft, text: string): Draft => ({ ...d, hook: d.hook.map((h, i) => (i === 0 ? { ...h, text, status: 'edited' as const } : h)) });

/** One scenario per matrix row, each triggering only that check. */
const SCENARIOS: Record<string, Scenario> = {
  'title.*': () => ({ ...base({ title: '' }), rule: 'title.required' }),
  'chapters.*': () => ({ ctx: b.ctx, rule: 'chapters.min-length',
    draft: { ...b.draft, chapters: b.draft.chapters.map((c, i) => (i === 1 ? { ...c, timeText: '0:05', status: 'edited' as const } : c)) } }),
  'chapters.last-before-end (skipped)': () => ({ ...base({}, derived('ep03-inline.txt')), rule: 'chapters.last-before-end' }),
  'description.max-bytes': () => ({ ctx: b.ctx, rule: 'description.max-bytes',
    draft: { ...b.draft, summary: [...b.draft.summary, userLine('sum-u1', 'é'.repeat(2600))] } }),
  'text.banned-chars:hook': () => ({ ctx: b.ctx, rule: 'text.banned-chars', draft: withHook(b.draft, `${b.draft.hook[0]!.text} <`) }),
  'text.banned-chars:summary': () => ({ ctx: b.ctx, rule: 'text.banned-chars',
    draft: { ...b.draft, summary: b.draft.summary.map((s, i) => (i === 0 ? { ...s, text: `${s.text} >`, status: 'edited' as const } : s)) } }),
  'text.banned-chars:chapter title': () => ({ ctx: b.ctx, rule: 'text.banned-chars',
    draft: { ...b.draft, chapters: b.draft.chapters.map((c, i) => (i === 0 ? { ...c, title: `${c.title} <`, status: 'edited' as const } : c)) } }),
  'text.banned-chars:hashtag': () => ({ ctx: b.ctx, rule: 'text.banned-chars',
    draft: { ...b.draft, hashtags: [...b.draft.hashtags, userTag('tag-u1', '#ok<')] } }),
  'hashtags.max-total': () => ({ ctx: b.ctx, rule: 'hashtags.max-total',
    draft: { ...b.draft, hashtags: [...b.draft.hashtags, ...Array.from({ length: 58 }, (_, i) => userTag(`tag-u${i + 1}`, `#t${i}`))] } }),
  'hashtags.no-spaces': () => ({ ctx: b.ctx, rule: 'hashtags.no-spaces',
    draft: { ...b.draft, hashtags: [...b.draft.hashtags, userTag('tag-u1', '#video editing')] } }),
  'grounding.flagged': () => ({ ctx: b.ctx, rule: 'grounding.flagged',
    draft: { ...b.draft, summary: b.draft.summary.map((s, i) => (i === 0 ? { ...s, status: 'flagged' as const } : s)) } }),
  'notes': () => ({ ...base({ durationText: '20:00', durationMs: 1_200_000 }), rule: 'duration.short' }),
};

describe('baseline', () => {
  it('ep03 with a valid title is ready on all five targets', () => {
    const e = evaluateCopyTargets(b.draft, b.ctx);
    for (const t of TARGETS) expect(e[t].state, `${t}: ${e[t].blocking.map((x) => x.message).join(' | ')}`).toBe('ready');
  });
});

describe('FR-019a blocking matrix, row by row', () => {
  it('every matrix row has a scenario', () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual(BLOCKING_MATRIX.map((r) => r.key).sort());
  });
  for (const row of BLOCKING_MATRIX) {
    it(`${row.key} blocks exactly ${row.blocks.join(', ') || 'nothing'}`, () => {
      const s = SCENARIOS[row.key]!();
      const e = evaluateCopyTargets(s.draft, s.ctx);
      const blocked = TARGETS.filter((t) => e[t].state === 'blocked');
      expect(blocked).toEqual(TARGETS.filter((t) => row.blocks.includes(t)));
      for (const t of row.blocks) expect(e[t].blocking.some((x) => x.ruleId === s.rule), `${t} names ${s.rule}`).toBe(true);
      for (const t of row.notes as CopyTarget[]) expect(e[t].notes.some((x) => x.ruleId === s.rule), `${t} note ${s.rule}`).toBe(true);
    });
  }
  it('a flagged line is left out of the copy text, not blocking', () => {
    const s = SCENARIOS['grounding.flagged']!();
    const e = evaluateCopyTargets(s.draft, s.ctx);
    expect(e.description.text).not.toContain(s.draft.summary[0]!.text);
    expect(e.description.omittedFlagged).toBe(1);
  });
  it('hashtags.shape and grounding.edited-note are notes only', () => {
    const d: Draft = { ...b.draft, hashtags: [...b.draft.hashtags, userTag('tag-u1', 'spec')],
      summary: b.draft.summary.map((x, i) => (i === 0 ? { ...x, text: `${x.text} 40`, status: 'edited' as const } : x)) };
    const e = evaluateCopyTargets(d, b.ctx);
    for (const t of TARGETS) expect(e[t].state).toBe('ready');
    expect(e.description.notes.map((n) => n.ruleId)).toEqual(expect.arrayContaining(['hashtags.shape', 'grounding.edited-note']));
  });
});
