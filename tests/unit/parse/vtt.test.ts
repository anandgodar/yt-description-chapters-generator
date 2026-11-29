import { describe, expect, it } from 'vitest';
import { parseTranscript } from '../../../src/lib/parse/index';
import { derived, real } from '../../helpers';

function ok(text: string) {
  const r = parseTranscript(text, 'en');
  if (!r.ok) throw new Error(r.error.message);
  return r;
}
const srtSegs = (name: string) => ok(real(name)).transcript.segments;

describe('WebVTT parsing', () => {
  it('hourless MM:SS.mmm times match the SRT source', () => {
    const r = ok(derived('ep01-hourless.vtt'));
    expect(r.transcript.format).toBe('vtt');
    const a = srtSegs('spec-kit-ep01.srt');
    expect(r.transcript.segments.map((s) => [s.startMs, s.endMs, s.text])).toEqual(a.map((s) => [s.startMs, s.endMs, s.text]));
    expect(r.summary.message).toBe('Read as WebVTT: 330 cues, 21:10 long. Transcript language: English.');
  });

  it('styled: blocks skipped, tags stripped, entities decoded, settings ignored', () => {
    const r = ok(derived('ep03-styled.vtt'));
    const segs = r.transcript.segments;
    const src = srtSegs('spec-kit-ep03.srt');
    expect(segs).toHaveLength(388);
    expect(segs.map((s) => [s.startMs, s.endMs])).toEqual(src.map((s) => [s.startMs, s.endMs]));
    // cue 1: &nbsp; decoded (then joined as whitespace); settings ignored
    expect(segs[0]!.text).toBe(src[0]!.text);
    // cue 2: <v Anand> stripped; cue 3: <c.yellow> stripped and &amp; decoded
    expect(segs[1]!.text).toBe(src[1]!.text);
    expect(segs[2]!.text).toBe(src[2]!.text.replace(/\band\b/, '&'));
    // cue 5: &lrm; / &rlm; decoded to U+200E / U+200F, timestamp tag stripped
    expect(segs[4]!.text.startsWith('‎')).toBe(true);
    expect(segs[4]!.text.replace(/[‎‏]/g, '')).toBe(src[4]!.text);
    // cue 9: &lt; &gt; decoded to literal characters, never treated as tags
    expect(segs[8]!.text).toBe(`${src[8]!.text} <3 >`);
    // no tag or NOTE/STYLE/REGION text leaks into any cue
    for (const s of segs) {
      expect(s.text).not.toMatch(/<\/?[a-z]|<\d\d:|&[a-z]+;|NOTE|::cue|width:40%/);
    }
  });

  it('rolling captions: repeated first line dropped, times unchanged, note added', () => {
    const r = ok(derived('rolling-ep01.vtt'));
    const src = srtSegs('spec-kit-ep01.srt');
    expect(r.transcript.segments.map((s) => [s.startMs, s.endMs, s.text])).toEqual(src.map((s) => [s.startMs, s.endMs, s.text]));
    expect(r.transcript.notes).toContain('Rolling captions: 329 repeated lines were removed.');
  });

  it('bad-timing with line number', () => {
    const r = parseTranscript('WEBVTT\n\n00:01.000 --> 00:02.000\nok\n\n00:61.000 --> 01:02.000\nbad', 'en');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('bad-timing');
      expect(r.error.line).toBe(6);
    }
  });
});
