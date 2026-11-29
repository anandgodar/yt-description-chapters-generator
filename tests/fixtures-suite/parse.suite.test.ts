// SC-005 + FX-1 item 3: every fixture is read with cue times matching the source exactly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTranscript, utf8ByteLength, validateTitle, graphemePosition } from '../../src/lib/index';
import { wordTokens } from '../../src/lib/text/tokenize';
import { D, T, fixture } from '../helpers';

const manifest = JSON.parse(readFileSync(join(D, 'manifest.json'), 'utf8')) as Record<string, {
  cues: number; first: { startMs: number | null; endMs: number | null }; last: { startMs: number | null; endMs: number | null };
}>;

/** Independent timing extraction: every `-->` line, by regex, stable-sorted by start. */
function arrowTimes(text: string): [number, number][] {
  const re = /^\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})/gm;
  const out: [number, number][] = [];
  for (const m of text.replace(/\r/g, '').matchAll(re)) {
    const t = (h: string | undefined, mi: string, s: string, ms: string) => ((Number(h ?? 0) * 60 + +mi) * 60 + +s) * 1000 + +ms;
    out.push([t(m[1], m[2]!, m[3]!, m[4]!), t(m[5], m[6]!, m[7]!, m[8]!)]);
  }
  return out.map((x, i) => ({ x, i })).sort((a, b) => a.x[0] - b.x[0] || a.i - b.i).map((v) => v.x);
}
/** Independent plain-text extraction: leading timestamps of lines. */
function plainStarts(text: string): number[] {
  const re = /^\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]?(?:\s|$)/gm;
  return [...text.matchAll(re)].map((m) => ((Number(m[1] ?? 0) * 60 + +m[2]!) * 60 + +m[3]!) * 1000).sort((a, b) => a - b);
}

const english = [
  join(T, 'spec-kit-ep01.srt'), join(T, 'spec-kit-ep03.srt'),
  ...Object.keys(manifest).map((f) => join(D, f)),
];
const fx1 = [join(T, 'synthetic-ja-01.srt'), join(T, 'synthetic-ar-01.srt'), join(T, 'synthetic-ar-01-untimed.txt')];

describe('fixture set size (SC-002a)', () => {
  it('has 2 real + 10 derived + 3 FX-1 fixtures', () => {
    expect(Object.keys(manifest)).toHaveLength(10);
    expect(english).toHaveLength(12);
  });
});

for (const file of [...english, ...fx1]) {
  const name = file.split('/').pop()!;
  const lang = fx1.includes(file) ? 'other' : 'en';
  describe(`parse ${name}`, () => {
    const text = fixture(file);
    const r = parseTranscript(text, lang);
    it('parses', () => expect(r.ok, r.ok ? '' : r.error.message).toBe(true));
    if (!r.ok) return;
    const segs = r.transcript.segments;

    it('utf8ByteLength equals TextEncoder', () => {
      expect(utf8ByteLength(text)).toBe(new TextEncoder().encode(text).length);
      expect(r.transcript.byteSize).toBe(new TextEncoder().encode(text).length);
    });

    if (manifest[name]) {
      it('cue count and first/last times match the manifest', () => {
        const m = manifest[name]!;
        expect(segs).toHaveLength(m.cues);
        expect({ startMs: segs[0]!.startMs, endMs: segs[0]!.endMs }).toEqual(m.first);
        const l = segs[segs.length - 1]!;
        expect({ startMs: l.startMs, endMs: l.endMs }).toEqual(m.last);
      });
    }

    if (r.transcript.format === 'srt' || r.transcript.format === 'vtt') {
      it('every cue start/end equals an independent regex extraction', () => {
        expect(segs.map((s) => [s.startMs, s.endMs])).toEqual(arrowTimes(text));
      });
    } else if (r.transcript.format === 'plain-timed') {
      it('every segment start equals an independent regex extraction', () => {
        expect(segs.map((s) => s.startMs)).toEqual(plainStarts(text));
      });
    }
  });
}

describe('FX-1 checks', () => {
  it('synthetic-ja-01.srt tokens match synthetic-ja-01.tokens.json', () => {
    const exp = JSON.parse(readFileSync(join(T, 'synthetic-ja-01.tokens.json'), 'utf8')) as { cues: { cue: number; tokens: string[] }[] };
    const r = parseTranscript(fixture(join(T, 'synthetic-ja-01.srt')), 'other');
    if (!r.ok) throw new Error('parse');
    for (const c of exp.cues) {
      expect(wordTokens(r.transcript.segments[c.cue - 1]!.text).map((t) => t.text)).toEqual(c.tokens);
      expect(r.index.tokens[c.cue - 1]!.map((t) => t.text)).toEqual(c.tokens);
    }
  });
  it('synthetic-ar-01* report direction rtl', () => {
    for (const f of ['synthetic-ar-01.srt', 'synthetic-ar-01-untimed.txt']) {
      const r = parseTranscript(fixture(join(T, f)), 'other');
      expect(r.ok && r.transcript.direction).toBe('rtl');
    }
    const ja = parseTranscript(fixture(join(T, 'synthetic-ja-01.srt')), 'other');
    expect(ja.ok && ja.transcript.direction).toBe('ltr');
  });
  it('a < inserted into an Arabic line is reported at the hand-computed grapheme position', () => {
    // "مرحبا" is 5 letters, then a space (6), so "<" is grapheme 7 (counted by hand).
    const line = 'مرحبا <بكم في هذه الحلقة الجديدة.';
    expect(graphemePosition(line, line.indexOf('<'))).toEqual({ line: 1, char: 7 });
    const res = validateTitle(line).find((x) => x.ruleId === 'title.banned-chars')!;
    expect(res.location.char).toBe(7);
    expect(res.message).toBe('The title has "<" at character 7. YouTube does not allow < or > in titles. Remove it.');
  });
});
