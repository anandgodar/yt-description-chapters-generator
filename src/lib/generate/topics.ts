// R-1 TextTiling-style topic segmentation at unit starts.
import type { Language, TranscriptIndex, Unit } from '../types';
import { isContentToken, wordTokens } from '../text/tokenize';
import { PARAMS } from './params';
import { round9 } from './salience';

export function windowSize(totalTokens: number, cap: number): number {
  return Math.min(PARAMS.windowMax, Math.max(PARAMS.windowMin, Math.floor(totalTokens / (2 * cap))));
}

export function spacingSeconds(knownLengthMs: number, cap: number): number {
  return Math.max(PARAMS.spacingFloorS, Math.floor(Math.floor(knownLengthMs / 1000) / (PARAMS.spacingDivisor * cap)));
}

export function smooth(scores: readonly number[]): number[] {
  let s = scores.slice();
  const half = Math.floor(PARAMS.smoothingWidth / 2);
  for (let p = 0; p < PARAMS.smoothingPasses; p++) {
    s = s.map((_, i) => {
      let sum = 0, n = 0;
      for (let j = Math.max(0, i - half); j <= Math.min(s.length - 1, i + half); j++) { sum += s[j]!; n++; }
      return round9(sum / n);
    });
  }
  return s;
}

export function depths(s: readonly number[]): number[] {
  return s.map((v, i) => {
    let l = i; while (l > 0 && s[l - 1]! >= s[l]!) l--;
    let r = i; while (r < s.length - 1 && s[r + 1]! >= s[r]!) r++;
    return round9((s[l]! - v) + (s[r]! - v));
  });
}

function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of a) { na += v * v; const w = b.get(k); if (w) dot += v * w; }
  for (const v of b.values()) nb += v * v;
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}
function counts(keys: readonly string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

export interface TopicInput {
  /** Content-token keys per unit, in order. */
  readonly keys: readonly (readonly string[])[];
  /** Unit times (ms) or null. */
  readonly times: readonly (number | null)[];
  readonly cap: number;
  readonly knownLengthMs: number;
  readonly debug?: boolean;
}

/** Returns accepted candidate unit indexes, sorted by time (R-1 steps 1–11). */
export function selectTopics(input: TopicInput): number[] & { debug?: { candidates: number[] } } {
  const { keys, times, cap, knownLengthMs } = input;
  // 1. candidates
  const candidates: number[] = [];
  let maxT = -Infinity;
  times.forEach((t, k) => {
    if (t === null) return;
    if (k >= 1 && t > maxT) candidates.push(k);
    if (t > maxT) maxT = t;
  });
  // 2–4. blocks
  const flat: string[] = [];
  const startAt: number[] = [];
  keys.forEach((ks) => { startAt.push(flat.length); flat.push(...ks); });
  const W = windowSize(flat.length, cap);
  const scored: { unit: number; score: number }[] = [];
  for (const k of candidates) {
    const p = startAt[k]!;
    const left = flat.slice(Math.max(0, p - W), p);
    const right = flat.slice(p, p + W);
    if (left.length === 0 || right.length === 0) continue;
    scored.push({ unit: k, score: round9(cosine(counts(left), counts(right))) });
  }
  const result = [] as number[] & { debug?: { candidates: number[] } };
  if (input.debug) result.debug = { candidates: scored.map((x) => x.unit) };
  if (scored.length === 0) return result;
  // 6–8.
  const sm = smooth(scored.map((x) => x.score));
  const dp = depths(sm);
  const mean = dp.reduce((a, b) => a + b, 0) / dp.length;
  const sd = Math.sqrt(dp.reduce((a, b) => a + (b - mean) ** 2, 0) / dp.length);
  const cutoff = round9(mean - sd / 2);
  const entries = scored.map((x, i) => ({ unit: x.unit, timeS: Math.floor(times[x.unit]! / 1000), depth: dp[i]!, i }));
  const isPeak = (i: number) => dp[i]! >= (i > 0 ? dp[i - 1]! : -Infinity) && dp[i]! > (i < dp.length - 1 ? dp[i + 1]! : -Infinity);
  const order = (list: typeof entries) => list.slice().sort((a, b) => b.depth - a.depth || a.timeS - b.timeS || a.unit - b.unit);
  const strong = order(entries.filter((e) => isPeak(e.i) && e.depth >= cutoff));
  const all = order(entries);
  // 9–11.
  const lengthS = Math.floor(knownLengthMs / 1000);
  const accepted: typeof entries = [];
  const walk = (list: typeof entries, spacing: number, stopAt: number) => {
    for (const e of list) {
      if (accepted.length >= stopAt) return;
      if (accepted.some((a) => a.unit === e.unit)) continue;
      if (e.timeS < spacing || lengthS - e.timeS < spacing) continue;
      if (accepted.some((a) => Math.abs(a.timeS - e.timeS) < spacing)) continue;
      accepted.push(e);
    }
  };
  const spacing = spacingSeconds(knownLengthMs, cap);
  walk(strong, spacing, cap - 1);
  if (accepted.length < 2) walk(all, spacing, 2);
  if (accepted.length < 2) walk(all, PARAMS.spacingFloorS, 2);
  accepted.sort((a, b) => a.timeS - b.timeS || a.unit - b.unit);
  result.push(...accepted.map((a) => a.unit));
  return result;
}

/** Content-token keys of each unit's own text. */
export function unitKeys(units: readonly Unit[], language: Language): string[][] {
  return units.map((u) => wordTokens(u.text).filter((t) => isContentToken(t.key, language)).map((t) => t.key));
}

/** Accepted boundary segment indexes (first segment of each accepted unit), lib-api `segmentTopics`. */
export function segmentTopics(index: TranscriptIndex, opts: { capChapters: number; knownLengthMs: number; units: readonly Unit[] }): number[] {
  const { units } = opts;
  return selectTopics({ keys: unitKeys(units, index.language), times: units.map((u) => u.startMs), cap: opts.capChapters, knownLengthMs: opts.knownLengthMs })
    .map((u) => units[u]!.firstSegment);
}
