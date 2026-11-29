// parseTranscript: detection, dispatch, sorting, transcript fields, index and parse summary.
import type { Language, ParseResult, ParseSummary, Segment, Transcript, TranscriptFormat, TranscriptIndex } from '../types';
import { normalizeInput } from '../text/normalize';
import { utf8ByteLength } from '../text/count';
import { isContentToken, wordTokens } from '../text/tokenize';
import { checkInputSize, checkText, detectFormat } from './detect';
import { parseSrt } from './srt';
import { parseVtt } from './vtt';
import { parsePlainTimed, parsePlainUntimed } from './plain';
import { parseChapterList } from './chapterList';
import { formatTimestamp } from './timestamp';
import type { RawSegment } from './common';
import { languageSuffix } from '../validate/messages';

const TERMINATORS = /[.!?…。！？؟।۔]/g;
const RTL = /[֐-ࣿיִ-﷿ﹰ-ﻼ]/;
const STRONG = /[\p{L}]/u;

function direction(text: string): 'ltr' | 'rtl' {
  for (const ch of text) {
    if (RTL.test(ch)) return 'rtl';
    if (STRONG.test(ch)) return 'ltr';
  }
  return 'ltr';
}

export function buildIndex(segments: readonly Segment[], language: Language): TranscriptIndex {
  const tokens = segments.map((s) => wordTokens(s.text));
  const contentKeys = tokens.map((ts) => ts.filter((t) => isContentToken(t.key, language)).map((t) => t.key));
  const segmentKeySets = tokens.map((ts) => new Set(ts.map((t) => t.key)));
  const transcriptKeys = new Set<string>();
  for (const set of segmentKeySets) for (const k of set) transcriptKeys.add(k);
  return { language, tokens, contentKeys, segmentKeySets, transcriptKeys };
}

function finish(raw: RawSegment[], format: TranscriptFormat): { segments: Segment[]; outOfOrder: number } {
  const order = raw.map((s, i) => ({ s, i }));
  const key = (s: RawSegment) => (s.startMs === null ? -1 : s.startMs);
  let outOfOrder = 0;
  for (let i = 1; i < raw.length; i++) if (key(raw[i]!) < key(raw[i - 1]!)) outOfOrder++;
  order.sort((a, b) => key(a.s) - key(b.s) || a.i - b.i);
  const sorted = order.map((x) => x.s);
  const plain = format === 'plain-timed';
  const segments = sorted.map((s, index): Segment => {
    let endMs = s.endMs;
    if (plain && s.startMs !== null) {
      const next = sorted.slice(index + 1).find((n) => n.startMs !== null);
      endMs = next ? next.startMs : null;
    }
    const label = s.startMs === null
      ? (s.untimedLabel ?? `line ${s.inputLine}`)
      : endMs === null ? formatTimestamp(s.startMs) : `${formatTimestamp(s.startMs)}–${formatTimestamp(endMs)}`;
    return { index, inputLine: s.inputLine, startMs: s.startMs, endMs, text: s.text, label };
  });
  return { segments, outOfOrder };
}

export function parseTranscript(input: string, language: Language): ParseResult {
  const byteSize = utf8ByteLength(input);
  const tooLarge = checkInputSize(byteSize);
  if (tooLarge) return { ok: false, error: tooLarge };
  const text = normalizeInput(input);
  const bad = checkText(text);
  if (bad) return { ok: false, error: bad };
  const format = detectFormat(text);

  let raw: RawSegment[] = [];
  const notes: string[] = [];
  let existingChapters: Transcript['existingChapters'] = null;
  if (format === 'srt' || format === 'vtt') {
    const r = format === 'srt' ? parseSrt(text) : parseVtt(text);
    if (!r.ok) return { ok: false, error: r.error };
    raw = r.segments;
    notes.push(...r.notes);
  } else if (format === 'plain-timed') raw = parsePlainTimed(text);
  else if (format === 'plain-untimed') raw = parsePlainUntimed(text);
  else existingChapters = parseChapterList(text);

  const { segments, outOfOrder } = finish(raw, format);
  if (outOfOrder > 0) {
    notes.push(`${outOfOrder} ${outOfOrder === 1 ? 'line was' : 'lines were'} out of time order and ${outOfOrder === 1 ? 'was' : 'were'} sorted by start time.`);
  }
  const index = buildIndex(segments, language);
  const wordCount = index.tokens.reduce((n, t) => n + t.length, 0);
  const terminators = segments.reduce((n, s) => n + (s.text.match(TERMINATORS)?.length ?? 0), 0);
  const starts = segments.map((s) => s.startMs).filter((x): x is number => x !== null);
  const ends = segments.map((s) => s.endMs).filter((x): x is number => x !== null);
  const endMs = format === 'srt' || format === 'vtt' ? Math.max(...ends) : null;
  const lastStartMs = starts.length ? Math.max(...starts) : null;
  const dirSource = format === 'chapter-list' ? existingChapters!.map((c) => c.titleText).join(' ') : segments.map((s) => s.text).join(' ');

  const transcript: Transcript = {
    format, byteSize, language, direction: direction(dirSource),
    punctuated: wordCount > 0 && terminators * 50 >= wordCount,
    segments, endMs, lastStartMs, existingChapters, notes,
  };
  return { ok: true, transcript, index, summary: summarize(transcript) };
}

function summarize(t: Transcript): ParseSummary {
  const suffix = languageSuffix(t.language);
  const n = t.segments.length;
  switch (t.format) {
    case 'srt':
    case 'vtt': {
      const name = t.format === 'srt' ? 'SRT' : 'WebVTT';
      return { format: t.format, units: n, unitLabel: 'cues', knownLengthMs: t.endMs, lengthIsLowerBound: false,
        message: `Read as ${name}: ${n} ${n === 1 ? 'cue' : 'cues'}, ${formatTimestamp(t.endMs!)} long.${suffix}` };
    }
    case 'plain-timed':
      return { format: t.format, units: n, unitLabel: 'lines', knownLengthMs: t.lastStartMs, lengthIsLowerBound: true,
        message: `Read as plain text with timestamps: ${n} ${n === 1 ? 'line' : 'lines'}, at least ${formatTimestamp(t.lastStartMs ?? 0)} long (enter the duration for the exact length).${suffix}` };
    case 'chapter-list': {
      const c = t.existingChapters!.length;
      return { format: t.format, units: c, unitLabel: 'chapters', knownLengthMs: null, lengthIsLowerBound: false,
        message: `Read as an existing chapter list: ${c} ${c === 1 ? 'chapter' : 'chapters'}. They are used exactly as written and only checked.${suffix}` };
    }
    case 'plain-untimed': {
      const paras = t.segments[0]?.label.startsWith('paragraph') ?? false;
      const label = paras ? (n === 1 ? 'paragraph' : 'paragraphs') : (n === 1 ? 'line' : 'lines');
      return { format: t.format, units: n, unitLabel: paras ? 'paragraphs' : 'lines', knownLengthMs: null, lengthIsLowerBound: false,
        message: `Read as plain text without timestamps: ${n} ${label}. Chapters need timestamps, so none were made.${suffix}` };
    }
  }
}
