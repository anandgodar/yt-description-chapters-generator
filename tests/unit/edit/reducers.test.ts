import { describe, expect, it } from 'vitest';
import { addItem, applyFix, approveItem, editItem, removeItem, setHashtagCap } from '../../../src/lib/edit/reducers';
import { evaluateCopyTargets } from '../../../src/lib/copy/evaluate';
import type { CheckContext, Draft } from '../../../src/lib/types';
import { base } from '../copy/scenario';
import { edge } from '../../helpers';

const b = base();
const deepFreeze = <T,>(o: T): T => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const frozen = deepFreeze(structuredClone(b.draft)) as Draft;
const ctx: CheckContext = b.ctx;
const statusOf = (d: Draft, id: string) => [...d.chapters, ...d.hook, ...d.summary, ...d.hashtags].find((x) => x.id === id)!.status;
const withStatus = (d: Draft, id: string, status: Draft['hook'][number]['status']): Draft => ({
  ...d,
  hook: d.hook.map((x) => (x.id === id ? { ...x, status } : x)),
  summary: d.summary.map((x) => (x.id === id ? { ...x, status } : x)),
});

describe('ItemStatus state machine', () => {
  it('generated → edited, generated → approved', () => {
    expect(statusOf(editItem(frozen, 'hook-1', { text: 'Changed hook.' }, ctx), 'hook-1')).toBe('edited');
    expect(statusOf(approveItem(frozen, 'hook-1'), 'hook-1')).toBe('approved');
  });
  it('flagged → approved, flagged → edited', () => {
    const f = withStatus(frozen, 'sum-1', 'flagged');
    expect(statusOf(approveItem(f, 'sum-1'), 'sum-1')).toBe('approved');
    expect(statusOf(editItem(f, 'sum-1', { text: 'New text.' }, ctx), 'sum-1')).toBe('edited');
  });
  it('approved → edited, edited → edited, user → user', () => {
    const a = approveItem(frozen, 'sum-1');
    const e = editItem(a, 'sum-1', { text: 'x y z' }, ctx);
    expect(statusOf(e, 'sum-1')).toBe('edited');
    expect(statusOf(editItem(e, 'sum-1', { text: 'x y z w' }, ctx), 'sum-1')).toBe('edited');
    const u = addItem(frozen, 'summary', null);
    const id = u.summary[u.summary.length - 1]!.id;
    expect(statusOf(editItem(u, id, { text: 'typed' }, ctx), id)).toBe('user');
  });
  it('approving an edited or user item changes nothing but dirty', () => {
    const e = editItem(frozen, 'sum-1', { text: 'x' }, ctx);
    expect(statusOf(approveItem(e, 'sum-1'), 'sum-1')).toBe('edited');
  });
});

describe('editItem', () => {
  it('sets dirty and applies the patch', () => {
    expect(frozen.dirty).toBe(false);
    const d = editItem(frozen, 'ch-2', { timeText: '9:99', title: 'New' }, ctx);
    expect(d.dirty).toBe(true);
    expect(d.chapters[1]).toMatchObject({ timeText: '9:99', title: 'New', status: 'edited' });
    const h = editItem(frozen, 'tag-1', { text: '#Other' }, ctx);
    expect(h.hashtags[0]!.text).toBe('#Other');
  });
  it('editing an existing-list chapter switches its copy line from raw to timeText + " " + title', () => {
    const s = base({}, edge('chapter-list-story1-s3.txt'));
    expect(evaluateCopyTargets(s.draft, s.ctx).chapters.text).toBe('00:00 Intro\n04:15 Setup\n1:02:03 Wrap up');
    const d = editItem(s.draft, 'ch-2', { title: 'Install' }, s.ctx);
    expect(d.chapters[1]).toMatchObject({ raw: null, status: 'user', timeText: '04:15', title: 'Install' });
    expect(evaluateCopyTargets(d, s.ctx).chapters.text).toBe('00:00 Intro\n04:15 Install\n1:02:03 Wrap up');
  });
  it('unknown id leaves the draft unchanged', () => expect(editItem(frozen, 'nope', { text: 'x' }, ctx)).toBe(frozen));
});

describe('addItem / removeItem', () => {
  it('ids ch-u<n>, sum-u<n>, tag-u<n> with status user, never reused after removal', () => {
    let d = addItem(frozen, 'chapter', 'ch-1');
    expect(d.chapters[1]).toMatchObject({ id: 'ch-u1', status: 'user', raw: null, citations: [] });
    d = addItem(d, 'summary', null);
    expect(d.summary[d.summary.length - 1]).toMatchObject({ id: 'sum-u2', status: 'user', text: '' });
    d = removeItem(d, 'sum-u2');
    d = addItem(d, 'hashtag', 'tag-1');
    expect(d.hashtags[1]).toMatchObject({ id: 'tag-u3', status: 'user' });
    expect(d.dirty).toBe(true);
  });
  it('there is no hook add, and removing a hook id leaves the draft unchanged (FR-020)', () => {
    // @ts-expect-error — 'hook' is not an allowed kind
    expect(() => addItem(frozen, 'hook', null)).toThrow();
    expect(removeItem(frozen, 'hook-1')).toBe(frozen);
  });
  it('removeItem removes chapters, summary lines and hashtags', () => {
    const d = removeItem(removeItem(removeItem(frozen, 'ch-2'), 'sum-1'), 'tag-1');
    expect(d.chapters.map((c) => c.id)).not.toContain('ch-2');
    expect(d.summary.map((c) => c.id)).not.toContain('sum-1');
    expect(d.hashtags.map((c) => c.id)).not.toContain('tag-1');
  });
});

describe('setHashtagCap', () => {
  it('clamps to 60 − (title hashtags + hashtags in hook and summary text)', () => {
    expect(setHashtagCap(frozen, 30, ctx).hashtagCap).toBe(30);
    expect(setHashtagCap(frozen, 99, ctx).hashtagCap).toBe(60);
    const c2: CheckContext = { ...ctx, details: { ...ctx.details, title: 'T #a #b #c' } };
    const d = editItem(frozen, 'sum-1', { text: 'Line #x #y' }, ctx);
    expect(setHashtagCap(d, 99, c2).hashtagCap).toBe(55);
    expect(setHashtagCap(frozen, -4, ctx).hashtagCap).toBe(0);
  });
});

describe('applyFix', () => {
  it('changes only the given offsets', () => {
    const d = editItem(frozen, 'hook-1', { text: 'a<b>c' }, ctx);
    const r = applyFix(d, { label: 'x', itemId: 'hook-1', edits: [{ offset: 1, length: 1, insert: '‹' }] });
    expect(r.hook[0]!.text).toBe('a‹b>c');
    expect(r.dirty).toBe(true);
  });
  it('applies to a chapter title and an existing-list raw line', () => {
    const s = base({}, '0:00 Intro <here>\n1:00 Next\n2:00 End');
    const r = applyFix(s.draft, { label: 'x', itemId: 'ch-1', edits: [{ offset: 6, length: 1, insert: '‹' }, { offset: 11, length: 1, insert: '›' }] });
    expect(r.chapters[0]).toMatchObject({ title: 'Intro ‹here›', raw: '0:00 Intro ‹here›' });
  });
});

describe('purity', () => {
  it('reducers never mutate their input', () => {
    const before = JSON.stringify(frozen);
    editItem(frozen, 'ch-1', { title: 'x' }, ctx); approveItem(frozen, 'sum-1'); addItem(frozen, 'chapter', null);
    removeItem(frozen, 'ch-1'); setHashtagCap(frozen, 20, ctx); applyFix(frozen, { label: '', itemId: 'sum-1', edits: [{ offset: 0, length: 1, insert: 'Z' }] });
    expect(JSON.stringify(frozen)).toBe(before);
  });
});
