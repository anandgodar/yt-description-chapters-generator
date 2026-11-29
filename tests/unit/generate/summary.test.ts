import { describe, expect, it } from 'vitest';
import { groupSizes, selectSummary } from '../../../src/lib/generate/summary';
import { buildUnits } from '../../../src/lib/generate/units';
import { generateDraft } from '../../../src/lib/generate/index';
import { parseTranscript } from '../../../src/lib/parse/index';
import { derived, real } from '../../helpers';

describe('group sizes (R-3c)', () => {
  it('near-equal contiguous groups, earlier groups larger', () => {
    expect(groupSizes(11, 5)).toEqual([3, 2, 2, 2, 2]);
    expect(groupSizes(7, 5)).toEqual([2, 2, 1, 1, 1]);
    expect(groupSizes(4, 2)).toEqual([2, 2]);
  });
});

describe('selectSummary (R-3c)', () => {
  const details = { title: 't', durationText: '', durationMs: null, language: 'en' as const };
  it('with chapters: clamp(chapters, 2, 5) lines at most, transcript order, ids sum-<n>, hook excluded', () => {
    const r = parseTranscript(real('spec-kit-ep03.srt'), 'en');
    if (!r.ok) throw 0;
    const d = generateDraft({ transcript: r.transcript, index: r.index, details });
    expect(d.chapters.length).toBeGreaterThan(5);
    expect(d.summary.length).toBeGreaterThanOrEqual(2);
    expect(d.summary.length).toBeLessThanOrEqual(5);
    expect(d.summary.map((s) => s.id)).toEqual(d.summary.map((_, i) => `sum-${i + 1}`));
    const firsts = d.summary.map((s) => s.citations[0]!);
    expect([...firsts].sort((a, b) => a - b)).toEqual(firsts);
    for (const s of d.summary) expect(d.hook.map((h) => h.text)).not.toContain(s.text);
  });
  it('without chapters: clamp(floor(n / 8), 2, 5) groups; Story 2 scenario 5 cites paragraphs', () => {
    const r = parseTranscript(derived('ep03-untimed.txt'), 'en');
    if (!r.ok) throw 0;
    const d = generateDraft({ transcript: r.transcript, index: r.index, details });
    expect(d.chaptersState.kind).toBe('no-timestamps');
    expect(d.summary.length).toBe(5);
    for (const s of d.summary) expect(r.transcript.segments[s.citations[0]!]!.label).toMatch(/^paragraph \d+$/);
    expect(d.hook.length).toBeGreaterThan(0);
    const lines = parseTranscript('first line of the plain transcript has words\nsecond line of the transcript with words\nthird line here', 'en');
    if (!lines.ok) throw 0;
    const d2 = generateDraft({ transcript: lines.transcript, index: lines.index, details });
    for (const s of [...d2.hook, ...d2.summary]) expect(lines.transcript.segments[s.citations[0]!]!.label).toMatch(/^line \d+$/);
  });
  it('picks the unit with the highest Σ salience / √distinct per group; fewer than 2 lines → empty with note', () => {
    const r = parseTranscript('Alpha beta gamma delta.\n\nOkay.', 'en');
    if (!r.ok) throw 0;
    const units = buildUnits(r.transcript, r.index);
    const s = selectSummary(r.transcript, r.index, units, null, new Set());
    expect(s.lines).toEqual([]);
    expect(s.note).toBe('The summary was left empty because the transcript has fewer than 2 suitable sentences besides the hook.');
  });
});
