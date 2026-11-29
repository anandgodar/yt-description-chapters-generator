import { describe, expect, it } from 'vitest';
import { assembleAll } from '../../../src/lib/copy/assemble';
import type { Draft, LineItem, HashtagItem, ChapterItem } from '../../../src/lib/types';

const line = (id: string, text: string, status: LineItem['status'] = 'generated'): LineItem => ({ id, text, citations: [0], sourceText: text, status, grounding: null });
const tag = (id: string, text: string, status: HashtagItem['status'] = 'generated'): HashtagItem => ({ id, text, citations: [0], status, grounding: null });
const ch = (id: string, timeText: string, title: string): ChapterItem => ({ id, timeText, title, raw: null, citations: [0], status: 'generated', grounding: null });
const draft = (over: Partial<Draft>): Draft => ({
  origin: 'generated', chapters: [], chaptersState: { kind: 'ok' }, hook: [], summary: [], hashtags: [], hashtagCap: 15,
  sectionNotes: { hook: null, summary: null, chapters: null, hashtags: null }, dirty: false, userAdds: 0, ...over,
});

describe('assemble (output-format.md)', () => {
  const d = draft({
    hook: [line('hook-1', 'First hook.'), line('hook-2', 'Second hook.')],
    summary: [line('sum-1', 'Line one.'), line('sum-2', 'Bad line.', 'flagged'), line('sum-3', 'Line three.')],
    chapters: [ch('ch-1', '0:00', 'Intro'), ch('ch-2', '1:00', 'Middle'), ch('ch-3', '2:00', 'End')],
    hashtags: [tag('tag-1', '#SpecKit'), tag('tag-2', '#YouTube')],
  });
  const a = assembleAll(d);
  it('hook joined by one space', () => expect(a.hook.text).toBe('First hook. Second hook.'));
  it('summary one per line, flagged left out', () => {
    expect(a.summary.text).toBe('Line one.\nLine three.');
    expect(a.summary.omitted).toBe(1);
  });
  it('hashtags on one line', () => expect(a.hashtags.text).toBe('#SpecKit #YouTube'));
  it('description: blocks in order joined by a blank line, no trailing newline', () => {
    expect(a.description.text).toBe('First hook. Second hook.\n\nLine one.\nLine three.\n\n0:00 Intro\n1:00 Middle\n2:00 End\n\n#SpecKit #YouTube');
    expect(a.description.omitted).toBe(1);
  });
  it('empty blocks are skipped (never two blank lines)', () => {
    const b = assembleAll(draft({ hashtags: [tag('tag-1', '#A')], hook: [line('hook-1', 'Hi there.')] }));
    expect(b.description.text).toBe('Hi there.\n\n#A');
    expect(b.description.text).not.toMatch(/\n\n\n/);
    expect(assembleAll(draft({})).description.text).toBe('');
  });
  it('description spans map back to items', () => {
    const s = a.description.spans.find((x) => x.itemId === 'sum-3')!;
    expect(a.description.text.slice(s.start, s.end)).toBe('Line three.');
    const c = a.description.spans.find((x) => x.itemId === 'ch-2')!;
    expect(a.description.text.slice(c.textStart, c.end)).toBe('Middle');
    expect(s.block).toBe('summary');
  });
});
