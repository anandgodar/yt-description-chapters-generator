// R-3c summary: one line per group, best Σ salience / √distinct, in transcript order.
import type { LineItem, Transcript, TranscriptIndex, Unit } from '../types';
import { PARAMS } from './params';
import { buildSalience, round9 } from './salience';
import { isEligible, lineItem } from './hook';
import { isContentToken, wordTokens } from '../text/tokenize';
import { noteSummaryEmpty } from '../validate/messages';

/** n items into k contiguous near-equal groups, earlier groups larger. */
export function groupSizes(n: number, k: number): number[] {
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Sections for R-3 when there are no chapters: eligible units split into clamp(floor(n/8), 2, 5)
 * groups; each group covers the units from its first eligible unit up to the next group's.
 * Returns the group index of each unit (null when no unit is eligible: one section).
 */
export function unitGroups(units: readonly Unit[], eligibleIdx: readonly number[]): number[] {
  if (eligibleIdx.length === 0) return units.map(() => 0);
  const k = clamp(Math.floor(eligibleIdx.length / PARAMS.summaryUnitsPerGroup), PARAMS.summaryMinGroups, PARAMS.summaryMaxGroups);
  const sizes = groupSizes(eligibleIdx.length, k);
  const startUnit: number[] = [];
  let at = 0;
  for (const s of sizes) { if (s > 0) startUnit.push(eligibleIdx[at]!); at += s; }
  return units.map((u) => { let g = 0; for (let i = 0; i < startUnit.length; i++) if (u.index >= startUnit[i]!) g = i; return g; });
}

/** Section index of each unit: chapter sections when given (by first segment), else summary groups. */
export function unitSections(transcript: Transcript, units: readonly Unit[], sections: readonly [number, number][] | null): number[] {
  if (sections) return units.map((u) => Math.max(0, sections.findIndex(([a, b]) => u.firstSegment >= a && u.firstSegment <= b)));
  const elig = units.filter((u) => isEligible(u.text, transcript.language)).map((u) => u.index);
  return unitGroups(units, elig);
}

export function selectSummary(
  transcript: Transcript, index: TranscriptIndex, units: readonly Unit[], sections: readonly [number, number][] | null, hookUnits: ReadonlySet<number>,
): { lines: LineItem[]; note: string | null } {
  const lang = transcript.language;
  const sec = unitSections(transcript, units, sections);
  const S = Math.max(...sec, 0) + 1;
  const keysOf = (u: Unit) => wordTokens(u.text).filter((t) => isContentToken(t.key, lang)).map((t) => t.key);
  const sal = buildSalience(Array.from({ length: S }, (_, s) => units.filter((u) => sec[u.index] === s).flatMap(keysOf)));
  // Groups: chapter groups (clamp(chapters, 2, 5), > 5 merged) or the summary groups themselves.
  let groupOf: number[];
  if (sections) {
    const k = clamp(sections.length, PARAMS.summaryMinGroups, PARAMS.summaryMaxGroups);
    const sizes = groupSizes(sections.length, Math.min(k, sections.length));
    const chapterGroup: number[] = [];
    sizes.forEach((s, g) => { for (let i = 0; i < s; i++) chapterGroup.push(g); });
    groupOf = sec.map((s) => chapterGroup[s]!);
  } else groupOf = sec;
  const best = new Map<number, { u: Unit; score: number }>();
  for (const u of units) {
    if (hookUnits.has(u.index) || !isEligible(u.text, lang)) continue;
    // Fillers are English stopwords, so filler removal does not change the content tokens.
    const distinct = [...new Set(keysOf(u))];
    if (distinct.length === 0) continue;
    const score = round9(distinct.reduce((n, k) => n + sal(k, sec[u.index]!), 0) / Math.sqrt(distinct.length));
    const g = groupOf[u.index]!;
    const cur = best.get(g);
    if (!cur || score > cur.score) best.set(g, { u, score });
  }
  const chosen = [...best.values()].map((x) => x.u).sort((a, b) => a.index - b.index);
  if (chosen.length < 2) return { lines: [], note: noteSummaryEmpty() };
  return { lines: chosen.map((u, i) => lineItem(`sum-${i + 1}`, u, transcript, index)), note: null };
}
