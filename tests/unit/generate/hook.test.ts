import { describe, expect, it } from 'vitest';
import { selectHook, isEligible } from '../../../src/lib/generate/hook';
import { buildUnits } from '../../../src/lib/generate/units';
import { parseTranscript } from '../../../src/lib/parse/index';
import { removeFillers } from '../../../src/lib/generate/fillers';
import { real } from '../../helpers';

function setup(text: string) {
  const r = parseTranscript(text, 'en');
  if (!r.ok) throw new Error(r.error.message);
  return { t: r.transcript, i: r.index, u: buildUnits(r.transcript, r.index) };
}
function srt(lines: [number, string][]) {
  const ts = (s: number) => `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')},000`;
  return lines.map(([s, text], i) => `${i + 1}\n${ts(s)} --> ${ts(s + 4)}\n${text}`).join('\n\n');
}

describe('eligibility (R-3)', () => {
  it('≤ 200 chars after filler removal, ≥ 4 words, ≥ 3 content tokens, no < or >', () => {
    expect(isEligible('Spec Kit builds tested software.', 'en')).toBe(true);
    expect(isEligible('Spec Kit builds.', 'en')).toBe(false); // 3 words
    expect(isEligible('it is what it is', 'en')).toBe(false); // content tokens < 3
    expect(isEligible('Spec Kit builds <tested> software.', 'en')).toBe(false);
    expect(isEligible(`${'word '.repeat(40)}um um um`, 'en')).toBe(true); // 200 chars after removal
    expect(isEligible(`${'word '.repeat(41)}`, 'en')).toBe(false); // 205 chars
  });
});

describe('selectHook (R-3a)', () => {
  it('first eligible unit starting before 60 s; ids hook-<n>; text = removeFillers(unit)', () => {
    const { t, i, u } = setup(srt([[0, 'Um hi.'], [5, 'Um, we built a parser for captions today.'], [70, 'Late sentence about something else entirely.']]));
    const h = selectHook(t, i, u);
    expect(h.lines.map((l) => l.id)).toEqual(['hook-1', 'hook-2'].slice(0, h.lines.length));
    expect(h.lines[0]!.text).toBe('we built a parser for captions today.');
    expect(h.lines[0]!.sourceText).toBe('Um, we built a parser for captions today.');
    expect(h.lines[0]!.text).toBe(removeFillers(u[1]!.text, 'en'));
    expect(h.lines[0]!.citations).toEqual([1]);
    expect(h.lines[0]!.status).toBe('generated');
  });
  it('second line only if the first has < 15 words and the very next unit is eligible', () => {
    const a = setup(srt([[0, 'We built a parser for captions.'], [5, 'It reads every subtitle format quickly.'], [9, 'Third sentence about other stuff here.']]));
    expect(selectHook(a.t, a.i, a.u).lines.map((l) => l.text)).toEqual(['We built a parser for captions.', 'It reads every subtitle format quickly.']);
    const b = setup(srt([[0, 'We built a parser for captions.'], [5, 'Okay.'], [9, 'It reads every subtitle format quickly.']]));
    expect(selectHook(b.t, b.i, b.u).lines).toHaveLength(1);
    const long = 'We built a careful parser for captions and subtitles that reads every single format people use daily.';
    const c = setup(srt([[0, long], [9, 'It reads every subtitle format quickly.']]));
    expect(selectHook(c.t, c.i, c.u).lines).toHaveLength(1);
  });
  it('falls back to the first eligible unit anywhere; none → empty with a note', () => {
    const a = setup(srt([[0, 'Hi.'], [61, 'Now the real content of the talk begins.']]));
    expect(selectHook(a.t, a.i, a.u).lines[0]!.text).toBe('Now the real content of the talk begins.');
    const b = setup(srt([[0, 'Hi.'], [10, 'Okay.'], [20, 'Yes.']]));
    const h = selectHook(b.t, b.i, b.u);
    expect(h.lines).toEqual([]);
    expect(h.note).toBe('The hook was left empty because no sentence in the transcript is short enough (200 characters or fewer) and has at least 4 words.');
  });
  it('untimed opening region is max(3, ceil(10%)) units', () => {
    const paras = Array.from({ length: 40 }, (_, k) => (k === 5 ? 'This paragraph has plenty of real content words.' : 'Hi.')).join('\n\n');
    const { t, i, u } = setup(paras);
    // unit 5 lies outside the opening region (4 units) but is the first eligible anywhere
    expect(selectHook(t, i, u).lines[0]!.citations).toEqual([5]);
  });
  it('real ep03 hook is its opening sentence', () => {
    const { t, i, u } = setup(real('spec-kit-ep03.srt'));
    expect(selectHook(t, i, u).lines[0]!.text).toBe('I asked Spec Kit to spec the same YouTube description tool twice with the exact same feature request.');
  });
});
