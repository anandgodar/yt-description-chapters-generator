import { describe, expect, it } from 'vitest';
import { parseTranscript } from '../../../src/lib/parse/index';
import { derived, edge, real } from '../../helpers';

function ok(text: string) {
  const r = parseTranscript(text, 'en');
  if (!r.ok) throw new Error(r.error.message);
  return r;
}
const floorS = (ms: number | null) => (ms === null ? null : Math.floor(ms / 1000) * 1000);

describe('plain text with timestamps', () => {
  it('timestamp on its own line (YouTube copy form)', () => {
    const r = ok(derived('ep01-youtube-copy.txt'));
    const src = ok(real('spec-kit-ep01.srt')).transcript.segments;
    const segs = r.transcript.segments;
    expect(r.transcript.format).toBe('plain-timed');
    expect(segs).toHaveLength(330);
    expect(segs.map((s) => s.text)).toEqual(src.map((s) => s.text));
    expect(segs.map((s) => s.startMs)).toEqual(src.map((s) => floorS(s.startMs)));
    expect(segs[0]!.endMs).toBe(segs[1]!.startMs);
    expect(segs[segs.length - 1]!.endMs).toBeNull();
    expect(r.transcript.endMs).toBeNull();
    expect(r.transcript.lastStartMs).toBe(1_265_000);
    expect(r.summary.message).toBe('Read as plain text with timestamps: 330 lines, at least 21:05 long (enter the duration for the exact length). Transcript language: English.');
  });

  it('MM:SS text inline', () => {
    const r = ok(derived('ep03-inline.txt'));
    const src = ok(real('spec-kit-ep03.srt')).transcript.segments;
    expect(r.transcript.segments.map((s) => s.text)).toEqual(src.map((s) => s.text));
    expect(r.transcript.segments.map((s) => s.startMs)).toEqual(src.map((s) => floorS(s.startMs)));
    expect(r.transcript.segments[0]!.label).toBe('0:00–0:06');
  });

  it('untimed preamble before the first timestamp', () => {
    const r = ok('Welcome everyone to this long video about many things\n0:05 First real line of the transcript here with words\n0:20 Second line of the transcript and some more words');
    const segs = r.transcript.segments;
    expect(segs[0]).toMatchObject({ startMs: null, endMs: null, text: 'Welcome everyone to this long video about many things', label: 'line 1', inputLine: 1 });
    expect(segs[1]).toMatchObject({ startMs: 5000, endMs: 20_000, inputLine: 2 });
    expect(segs[2]).toMatchObject({ startMs: 20_000, endMs: null });
  });

  it('duplicate timestamps keep both segments', () => {
    const r = ok(edge('duplicate-ts.txt'));
    const segs = r.transcript.segments;
    expect(segs).toHaveLength(6);
    expect(segs[1]!.startMs).toBe(15_000);
    expect(segs[2]!.startMs).toBe(15_000);
    expect(segs[1]!.text.startsWith('First')).toBe(true);
    expect(segs[2]!.text.startsWith('Then')).toBe(true);
  });
});

describe('plain text without timestamps', () => {
  it('paragraph segments labelled paragraph N', () => {
    const r = ok(derived('ep03-untimed.txt'));
    const segs = r.transcript.segments;
    expect(r.transcript.format).toBe('plain-untimed');
    expect(segs).toHaveLength(33);
    expect(segs[0]!.label).toBe('paragraph 1');
    expect(segs[32]!.label).toBe('paragraph 33');
    expect(segs.every((s) => s.startMs === null && s.endMs === null)).toBe(true);
    expect(r.summary.message).toBe('Read as plain text without timestamps: 33 paragraphs. Chapters need timestamps, so none were made. Transcript language: English.');
  });
  it('single paragraph → line segments labelled line N', () => {
    const r = ok('first line here\nsecond line here\n\n');
    expect(r.transcript.segments.map((s) => [s.label, s.text])).toEqual([['line 1', 'first line here'], ['line 2', 'second line here']]);
    expect(r.summary.message).toBe('Read as plain text without timestamps: 2 lines. Chapters need timestamps, so none were made. Transcript language: English.');
  });
});
