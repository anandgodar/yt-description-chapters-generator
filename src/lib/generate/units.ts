// R-2 units: sentences (punctuated), caption phrases (unpunctuated), lines (untimed unpunctuated).
import type { Transcript, TranscriptIndex, Unit } from '../types';
import { PARAMS } from './params';
import { ABBREVIATION_SET } from '../text/lang/en';
import { comparisonKey, collapseWhitespace } from '../text/normalize';

const TERMINATOR = /[.!?…。！？؟।۔]/;
const CLOSERS = /["'”’)\]}»」』）]/;
const LETTER = /^\p{L}$/u;

/** Stream of segment texts joined by single spaces, with segment start offsets. */
export function buildStream(transcript: Transcript): { text: string; starts: number[] } {
  const starts: number[] = [];
  let text = '';
  transcript.segments.forEach((s, i) => {
    if (i > 0) text += ' ';
    starts.push(text.length);
    text += s.text;
  });
  return { text, starts };
}

/** Segment index holding stream offset `o`. */
function segmentAt(starts: readonly number[], o: number): number {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= o) lo = mid; else hi = mid - 1;
  }
  return lo;
}

function wordBefore(text: string, dot: number): string {
  let i = dot;
  while (i > 0 && !/\s/.test(text[i - 1]!)) i--;
  return text.slice(i, dot).replace(/^["'“‘(\[{«]+/, '');
}

function sentenceSpans(text: string, language: Transcript['language']): [number, number][] {
  const spans: [number, number][] = [];
  let start = 0;
  const skipSpace = (i: number) => { while (i < text.length && /\s/.test(text[i]!)) i++; return i; };
  start = skipSpace(0);
  let i = start;
  while (i < text.length) {
    if (!TERMINATOR.test(text[i]!)) { i++; continue; }
    const first = i;
    let j = i;
    while (j < text.length && TERMINATOR.test(text[j]!)) j++;
    while (j < text.length && CLOSERS.test(text[j]!)) j++;
    const atBoundary = j >= text.length || /\s/.test(text[j]!);
    let ends = atBoundary;
    if (ends && j - first >= 1 && text[first] === '.' && !TERMINATOR.test(text[first + 1] ?? '')) {
      const w = wordBefore(text, first);
      if (LETTER.test(w)) ends = false;
      else if (language === 'en' && ABBREVIATION_SET.has(comparisonKey(w))) ends = false;
    }
    if (ends) {
      spans.push([start, j]);
      start = skipSpace(j);
      i = start;
    } else i = j;
  }
  if (start < text.length) spans.push([start, text.length]);
  return spans;
}

export function buildUnits(transcript: Transcript, index: TranscriptIndex): Unit[] {
  const segs = transcript.segments;
  if (segs.length === 0) return [];
  const units: Unit[] = [];
  const push = (text: string, citations: number[], span?: [number, number]) => {
    const first = citations[0]!;
    units.push({ index: units.length, text: collapseWhitespace(text), citations, startMs: segs[first]!.startMs, firstSegment: first,
      ...(span ? { streamStart: span[0], streamEnd: span[1] } : {}) });
  };

  if (transcript.punctuated) {
    const { text, starts } = buildStream(transcript);
    for (const [a, b] of sentenceSpans(text, transcript.language)) {
      const s0 = segmentAt(starts, a);
      const s1 = segmentAt(starts, b - 1);
      push(text.slice(a, b), Array.from({ length: s1 - s0 + 1 }, (_, k) => s0 + k), [a, b]);
    }
    return units.filter((u) => u.text !== '').map((u, i) => ({ ...u, index: i }));
  }

  const untimed = segs.every((s) => s.startMs === null);
  if (untimed) {
    segs.forEach((s) => push(s.text, [s.index]));
    return units;
  }

  const words = (i: number) => index.tokens[i]!.length;
  let cur: number[] = [];
  let count = 0;
  for (let i = 0; i < segs.length; i++) {
    cur.push(i);
    count += words(i);
    const next = segs[i + 1];
    if (!next) break;
    const here = segs[i]!;
    let end = false;
    if (here.startMs === null || next.startMs === null || here.endMs === null) end = true;
    else {
      const gap = next.startMs - here.endMs;
      if (gap >= PARAMS.pauseMs) end = true;
      else if (count >= PARAMS.phraseWordCap && words(i + 1) <= PARAMS.shortCueMaxWords && gap <= PARAMS.shortCueMaxGapMs) {
        cur.push(i + 1);
        i++;
        end = true;
      } else if (count >= PARAMS.phraseWordCap) end = true;
    }
    if (end) {
      push(cur.map((c) => segs[c]!.text).join(' '), cur);
      cur = [];
      count = 0;
    }
  }
  if (cur.length) push(cur.map((c) => segs[c]!.text).join(' '), cur);
  return units;
}
