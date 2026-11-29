// Chapter building (R-1 step 12, R-3b, R-6).
import type { ChapterItem, ChaptersState, Draft, Transcript, TranscriptIndex, Unit, VideoDetails } from '../types';
import { RULES, chapterCap } from '../rules';
import { formatTimestamp } from '../parse/timestamp';
import { checkGrounding } from '../ground/grounding';
import { buildSalience } from './salience';
import { selectTopics, unitKeys } from './topics';
import { buildTitleContext, selectChapterTitle } from './titles';
import * as M from '../validate/messages';

export interface KnownLength { readonly ms: number; readonly lowerBound: boolean }

/** R-6: entered duration, else max cue end (SRT/VTT), else last plain timestamp (a lower bound). */
export function knownLength(transcript: Transcript, details: VideoDetails): KnownLength | null {
  if (details.durationMs !== null) return { ms: details.durationMs, lowerBound: false };
  if (transcript.endMs !== null) return { ms: transcript.endMs, lowerBound: false };
  if (transcript.lastStartMs !== null) return { ms: transcript.lastStartMs, lowerBound: true };
  return null;
}

/** Union of the key sets of the given segments. */
export function citedKeys(index: TranscriptIndex, citations: readonly number[]): Set<string> {
  const s = new Set<string>();
  for (const c of citations) for (const k of index.segmentKeySets[c]!) s.add(k);
  return s;
}

export interface ChapterResult {
  readonly origin: Draft['origin'];
  readonly chapters: ChapterItem[];
  readonly chaptersState: ChaptersState;
  /** Segment index ranges [from, to] of generated chapters (sections for R-3), or null. */
  readonly sections: [number, number][] | null;
}

export function buildChapters(transcript: Transcript, index: TranscriptIndex, details: VideoDetails, units: readonly Unit[]): ChapterResult {
  if (transcript.format === 'chapter-list') {
    return {
      origin: 'existing-list', chaptersState: { kind: 'ok' }, sections: null,
      chapters: transcript.existingChapters!.map((c, i) => ({
        id: `ch-${i + 1}`, timeText: c.timeText, title: c.titleText, raw: c.raw, citations: [], status: 'user', grounding: null,
      })),
    };
  }
  const blocked = (chaptersState: ChaptersState): ChapterResult => ({ origin: 'generated', chapters: [], chaptersState, sections: null });
  const len = knownLength(transcript, details);
  if (!transcript.segments.some((s) => s.startMs !== null) || len === null) {
    return blocked({ kind: 'no-timestamps', message: M.stateNoTimestamps() });
  }
  if (len.ms < RULES.minVideoMs.value) {
    const t = formatTimestamp(len.ms);
    return blocked({ kind: 'too-short', measuredMs: len.ms, message: len.lowerBound ? M.stateTooShortLowerBound(t) : M.stateTooShort(t) });
  }
  const cap = chapterCap(len.ms);
  const accepted = selectTopics({ keys: unitKeys(units, transcript.language), times: units.map((u) => u.startMs), cap, knownLengthMs: len.ms });
  if (accepted.length < RULES.minChapters.value - 1) {
    return blocked({ kind: 'not-enough-material', measuredMs: len.ms, message: M.stateNotEnoughMaterial() });
  }
  const last = transcript.segments.length - 1;
  const starts = [0, ...accepted.map((u) => units[u]!.firstSegment)];
  const sections: [number, number][] = starts.map((s, i) => [s, i + 1 < starts.length ? starts[i + 1]! - 1 : last]);
  const times = [0, ...accepted.map((u) => units[u]!.startMs!)];
  const sal = buildSalience(sections.map(([a, b]) => index.contentKeys.slice(a, b + 1).flat()));
  const ctx = buildTitleContext(transcript, index, units);
  const earlier: (readonly string[])[] = [];
  const chapters = sections.map(([a, b], i): ChapterItem => {
    const citations = Array.from({ length: b - a + 1 }, (_, k) => a + k);
    const pick = selectChapterTitle(ctx, a, b, (k) => sal(k, i), earlier);
    const base = { id: `ch-${i + 1}`, timeText: formatTimestamp(times[i]!), raw: null, citations };
    if (!pick) {
      return { ...base, title: '', status: 'flagged', grounding: { scope: 'cited', missing: [], ok: false } };
    }
    earlier.push(pick.keys);
    const grounding = checkGrounding(pick.text, citedKeys(index, citations), transcript.language);
    return { ...base, title: pick.text, status: grounding.ok ? 'generated' : 'flagged', grounding };
  });
  return { origin: 'generated', chapters, chaptersState: { kind: 'ok' }, sections };
}
