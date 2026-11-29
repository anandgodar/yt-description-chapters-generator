// R-3b chapter titles: 2–8 (2–5 unpunctuated) consecutive words from a section's opening window.
import type { Transcript, TranscriptIndex, Unit } from '../types';
import { PARAMS } from './params';
import { buildStream, buildUnits } from './units';
import { round9 } from './salience';
import { collapseWhitespace } from '../text/normalize';
import { isContentToken, isStopword } from '../text/tokenize';

interface Tok { seg: number; key: string; unit: number; s: number; e: number }

export interface TitleContext {
  readonly transcript: Transcript;
  readonly index: TranscriptIndex;
  readonly units: readonly Unit[];
  readonly stream: string;
  /** Per segment: its tokens with unit id and stream offsets. */
  readonly toks: readonly (readonly Tok[])[];
}

export function buildTitleContext(transcript: Transcript, index: TranscriptIndex, units?: readonly Unit[]): TitleContext {
  const us = units ?? buildUnits(transcript, index);
  const { text, starts } = buildStream(transcript);
  const segUnit = new Map<number, number>();
  if (!transcript.punctuated) us.forEach((u) => u.citations.forEach((c) => segUnit.set(c, u.index)));
  const spans = us.filter((u) => u.streamStart !== undefined).map((u) => [u.streamStart!, u.streamEnd!, u.index] as const);
  let si = 0;
  const toks = transcript.segments.map((seg) => index.tokens[seg.index]!.map((t) => {
    const s = starts[seg.index]! + t.start;
    let unit = segUnit.get(seg.index) ?? -1;
    if (transcript.punctuated) {
      while (si < spans.length - 1 && spans[si]![1] <= s) si++;
      unit = spans[si] && spans[si]![0] <= s && s < spans[si]![1] ? spans[si]![2] : -1;
    }
    return { seg: seg.index, key: t.key, unit, s, e: starts[seg.index]! + t.end };
  }));
  return { transcript, index, units: us, stream: text, toks };
}

export interface TitleCandidate {
  readonly text: string;
  readonly keys: readonly string[];
  readonly contentKeys: readonly string[];
  readonly start: number;
  readonly length: number;
  readonly segment: number;
}

function windowSegments(ctx: TitleContext, from: number, to: number, whole: boolean): number[] {
  const out: number[] = [];
  let words = 0;
  for (let s = from; s <= to; s++) {
    out.push(s);
    words += ctx.toks[s]!.length;
    if (!whole && (words >= PARAMS.titleWindowWords || out.length >= PARAMS.titleWindowSegments)) break;
  }
  return out;
}

export function titleCandidates(ctx: TitleContext, from: number, to: number, whole: boolean): TitleCandidate[] {
  const lang = ctx.transcript.language;
  const punct = ctx.transcript.punctuated;
  const maxL = punct ? PARAMS.titleRunMaxPunctuated : PARAMS.titleRunMaxUnpunctuated;
  const segs = ctx.transcript.segments;
  const flat = windowSegments(ctx, from, to, whole).flatMap((s) => ctx.toks[s]!);
  const out: TitleCandidate[] = [];
  for (let i = 0; i < flat.length; i++) {
    if (isStopword(flat[i]!.key, lang)) continue;
    for (let L = 2; L <= maxL && i + L - 1 < flat.length; L++) {
      const j = i + L - 1;
      const a = flat[j - 1]!, b = flat[j]!;
      if (b.unit !== flat[i]!.unit || b.unit < 0) break;
      if (ctx.stream.slice(a.e, b.s).trim() !== '') break;
      if (!punct && a.seg !== b.seg) {
        const sa = segs[a.seg]!, sb = segs[b.seg]!;
        if (sa.endMs === null || sb.startMs === null || sb.startMs - sa.endMs > 0) break;
      }
      if (isStopword(b.key, lang)) continue;
      const run = flat.slice(i, j + 1);
      const contentKeys = run.map((t) => t.key).filter((k) => isContentToken(k, lang));
      if (new Set(contentKeys).size < PARAMS.titleMinDistinctContent) continue;
      out.push({ text: collapseWhitespace(ctx.stream.slice(flat[i]!.s, b.e)), keys: run.map((t) => t.key), contentKeys, start: i, length: L, segment: flat[i]!.seg });
    }
  }
  return out;
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function selectChapterTitle(
  ctx: TitleContext, from: number, to: number, salience: (key: string) => number, earlier: readonly (readonly string[])[],
): TitleCandidate | null {
  for (const whole of [false, true]) {
    const ranked = titleCandidates(ctx, from, to, whole)
      .map((c) => ({ c, score: round9(c.contentKeys.reduce((n, k) => n + salience(k), 0) / Math.sqrt(c.length)) }))
      .sort((x, y) => y.score - x.score || x.c.start - y.c.start || x.c.length - y.c.length);
    const pick = ranked.find((r) => !earlier.some((e) => same(e, r.c.keys)));
    if (pick) return pick.c;
  }
  return null;
}
