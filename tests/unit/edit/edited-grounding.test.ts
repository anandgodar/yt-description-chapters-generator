import { describe, expect, it } from 'vitest';
import { approveItem, editItem } from '../../../src/lib/edit/reducers';
import { evaluateCopyTargets, TARGETS } from '../../../src/lib/copy/evaluate';
import { base } from '../copy/scenario';
import { edge } from '../../helpers';

const b = base();

describe('edited-line grounding (FR-018a, R-11)', () => {
  it('Story 3 scenario 7: adding 40 to a summary line gives a note naming 40, stays included, readiness unchanged', () => {
    const before = evaluateCopyTargets(b.draft, b.ctx);
    const line = b.draft.summary[0]!;
    const d = editItem(b.draft, line.id, { text: `${line.text} 40` }, b.ctx);
    expect(d.summary[0]!.grounding).toEqual({ scope: 'transcript+typed', missing: ['40'], ok: false });
    const after = evaluateCopyTargets(d, b.ctx);
    const note = after.description.notes.find((n) => n.ruleId === 'grounding.edited-note')!;
    expect(note.message).toBe('Not found in the transcript or your fields: 40.');
    expect(note.severity).toBe('note');
    expect(note.location.itemId).toBe(line.id);
    expect(after.summary.text).toContain(`${line.text} 40`);
    for (const t of TARGETS) expect(after[t].state).toBe(before[t].state);
  });
  it('source is transcript + title + duration only; one edited line cannot vouch for another', () => {
    const withTitle = base({ title: 'Zebra launch', durationText: '22:10', durationMs: 1_330_000 });
    const d1 = editItem(withTitle.draft, 'sum-1', { text: 'Zebra' }, withTitle.ctx);
    expect(d1.summary[0]!.grounding?.ok).toBe(true);
    const d2 = editItem(b.draft, 'sum-1', { text: 'Quokka' }, b.ctx);
    const d3 = editItem(d2, 'sum-2', { text: 'Quokka again' }, b.ctx);
    expect(d3.summary[1]!.grounding?.missing).toEqual(['Quokka']);
    expect(evaluateCopyTargets(d3, b.ctx).description.notes.filter((n) => n.ruleId === 'grounding.edited-note')).toHaveLength(2);
  });
  it('approved unedited lines are not re-checked', () => {
    const flagged = { ...b.draft, summary: b.draft.summary.map((s, i) => (i === 0 ? { ...s, text: 'Totally invented words', status: 'flagged' as const } : s)) };
    const d = approveItem(flagged, 'sum-1');
    expect(d.summary[0]!.status).toBe('approved');
    expect(evaluateCopyTargets(d, b.ctx).description.notes.filter((n) => n.ruleId === 'grounding.edited-note')).toEqual([]);
  });
  it('existing-list chapters get no note, even after an edit', () => {
    const s = base({}, edge('chapter-list-story1-s3.txt'));
    const d = editItem(s.draft, 'ch-1', { title: 'Brand new words' }, s.ctx);
    expect(evaluateCopyTargets(d, s.ctx).description.notes.filter((n) => n.ruleId === 'grounding.edited-note')).toEqual([]);
  });
});
