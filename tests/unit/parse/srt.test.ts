import { describe, expect, it } from 'vitest';
import { parseTranscript } from '../../../src/lib/parse/index';
import { derived, edge, real } from '../../helpers';

function ok(text: string) {
  const r = parseTranscript(text, 'en');
  if (!r.ok) throw new Error(r.error.message);
  return r;
}

describe('SRT parsing', () => {
  it('reads the real ep01 and ep03 files', () => {
    const a = ok(real('spec-kit-ep01.srt'));
    expect(a.transcript.format).toBe('srt');
    expect(a.transcript.segments).toHaveLength(330);
    expect(a.transcript.segments[0]).toEqual({
      index: 0, inputLine: 1, startMs: 0, endMs: 6066,
      text: 'this is a tool i built for youtube creators you type a topic and you get 20 title', label: '0:00–0:06',
    });
    expect(a.transcript.endMs).toBe(1_270_520);
    expect(a.transcript.punctuated).toBe(false);
    expect(a.summary.message).toBe('Read as SRT: 330 cues, 21:10 long. Transcript language: English.');
    const b = ok(real('spec-kit-ep03.srt'));
    expect(b.transcript.segments).toHaveLength(388);
    expect(b.transcript.punctuated).toBe(true);
    expect(b.summary.message).toBe('Read as SRT: 388 cues, 22:02 long. Transcript language: English.');
  });

  it('BOM + CRLF gives the same segments as the original', () => {
    const a = ok(real('spec-kit-ep03.srt')).transcript.segments;
    const b = ok(derived('ep03-bom-crlf.srt')).transcript.segments;
    expect(b.map((s) => [s.startMs, s.endMs, s.text])).toEqual(a.map((s) => [s.startMs, s.endMs, s.text]));
  });

  it('missing cue numbers', () => {
    const a = ok(real('spec-kit-ep01.srt')).transcript.segments;
    const b = ok(derived('ep01-no-numbers.srt')).transcript.segments;
    expect(b.map((s) => [s.startMs, s.endMs, s.text])).toEqual(a.map((s) => [s.startMs, s.endMs, s.text]));
  });

  it('sorts stably by start and keeps overlaps', () => {
    const r = ok(derived('ep03-overlap.srt'));
    const segs = r.transcript.segments;
    expect(segs).toHaveLength(388);
    for (let i = 1; i < segs.length; i++) expect(segs[i]!.startMs!).toBeGreaterThanOrEqual(segs[i - 1]!.startMs!);
    expect(segs[4]!.endMs!).toBeGreaterThan(segs[5]!.startMs!); // overlap kept
    expect(segs.map((s) => s.index)).toEqual(segs.map((_, i) => i));
    expect(r.transcript.notes.some((n) => n.includes('out of time order'))).toBe(true);
    const stable = ok('1\n00:00:05,000 --> 00:00:06,000\nB first\n\n2\n00:00:05,000 --> 00:00:07,000\nB second\n\n3\n00:00:01,000 --> 00:00:02,000\nA');
    expect(stable.transcript.segments.map((s) => s.text)).toEqual(['A', 'B first', 'B second']);
  });

  it('strips <i> <b> <u> <font> and {\\anN}, ignores settings, accepts dot separators', () => {
    const r = ok('1\n00:00:01.500 --> 00:00:03,000 X1:10 X2:20\n{\\an8}<i>Hello</i> <b>bold</b>\n<u>under</u> <font color="#fff">font</font>');
    expect(r.transcript.segments[0]).toMatchObject({ startMs: 1500, endMs: 3000, text: 'Hello bold under font' });
  });

  it('bad-timing error with line number (edge/bad-timing.srt)', () => {
    const r = parseTranscript(edge('bad-timing.srt'), 'en');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('bad-timing');
      expect(r.error.line).toBe(57);
      expect(r.error.message).toBe('Could not read the transcript: line 57 has the time "00:01:6,000", which is not a valid SRT time (expected HH:MM:SS,mmm).');
    }
  });

  it('rejects minutes or seconds over 59', () => {
    const r = parseTranscript('1\n00:61:00,000 --> 00:62:00,000\nx', 'en');
    expect(r.ok ? null : r.error.code).toBe('bad-timing');
  });

  it('no-cues error when no cue has text', () => {
    const r = parseTranscript('1\n00:00:01,000 --> 00:00:02,000\n\n2\n00:00:02,000 --> 00:00:03,000\n<i></i>\n', 'en');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('no-cues');
      expect(r.error.message).toBe('Could not read the transcript: the SRT file has no cues.');
    }
  });
});
