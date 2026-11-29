import { describe, expect, it } from 'vitest';
import { selectTopics, spacingSeconds, windowSize, smooth, depths } from '../../../src/lib/generate/topics';

/** Units with distinct vocabularies per topic, one unit per 10 s. */
function stream(topics: string[][], unitsPerTopic: number, secondsPerUnit = 10) {
  const keys: string[][] = [];
  const times: (number | null)[] = [];
  let t = 0;
  for (const words of topics) {
    for (let u = 0; u < unitsPerTopic; u++) {
      keys.push(words.map((w, i) => `${w}${(u + i) % 3}`));
      times.push(t * 1000);
      t += secondsPerUnit;
    }
  }
  return { keys, times };
}

describe('R-1 helpers', () => {
  it('W = clamp(floor(T / (2 × cap)), 10, 80)', () => {
    expect(windowSize(1000, 6)).toBe(80);
    expect(windowSize(100, 3)).toBe(16);
    expect(windowSize(20, 3)).toBe(10);
  });
  it('spacing examples', () => {
    expect(spacingSeconds(45_000, 3)).toBe(10);
    expect(spacingSeconds(720_000, 6)).toBe(60);
    expect(spacingSeconds(1_270_520, 10)).toBe(63);
  });
  it('two width-5 smoothing passes averaging existing neighbours', () => {
    const once = (s: number[]) => s.map((_, i) => {
      const w = s.slice(Math.max(0, i - 2), i + 3);
      return w.reduce((a, b) => a + b, 0) / w.length;
    });
    const raw = [1, 0, 1, 0, 1, 0, 0.5];
    const got = smooth(raw);
    once(once(raw)).forEach((v, i) => expect(got[i]).toBeCloseTo(v, 9));
  });
  it('depth climbs while not decreasing', () => {
    const d = depths([0.9, 0.5, 0.2, 0.6, 0.8]);
    [0, 0.4, 1.3, 0.2, 0].forEach((v, i) => expect(d[i]).toBeCloseTo(v, 9));
  });
});

describe('selectTopics (R-1)', () => {
  const topics = [['alpha', 'beta', 'gamma'], ['delta', 'eps', 'zeta'], ['eta', 'theta', 'iota'], ['kappa', 'lam', 'mu']];
  it('finds the vocabulary changes', () => {
    const { keys, times } = stream(topics, 12);
    const r = selectTopics({ keys, times, cap: 4, knownLengthMs: 480_000 });
    expect(r.map((u) => times[u])).toEqual([120_000, 240_000, 360_000]);
  });
  it('candidates only at unit starts with strictly later times; empty blocks dropped', () => {
    const keys = [['a', 'b'], ['a'], ['c'], [], ['d']];
    const times = [0, 0, 20_000, 10_000, 40_000];
    const r = selectTopics({ keys, times, cap: 3, knownLengthMs: 60_000, debug: true });
    expect(r.debug!.candidates).toEqual([2, 4]);
  });
  it('equal inputs give equal output', () => {
    const { keys, times } = stream(topics, 9);
    const a = selectTopics({ keys, times, cap: 4, knownLengthMs: 360_000 });
    const b = selectTopics({ keys: keys.map((k) => [...k]), times: [...times], cap: 4, knownLengthMs: 360_000 });
    expect(a).toEqual(b);
  });
  it('respects spacing from 0:00, between chapters and before the end (floored seconds)', () => {
    const { keys, times } = stream(topics, 12);
    const r = selectTopics({ keys, times, cap: 4, knownLengthMs: 480_000 });
    const sp = spacingSeconds(480_000, 4);
    const secs = r.map((u) => Math.floor(times[u]! / 1000));
    for (const s of secs) { expect(s).toBeGreaterThanOrEqual(sp); expect(480 - s).toBeGreaterThanOrEqual(sp); }
    for (let i = 1; i < secs.length; i++) expect(secs[i]! - secs[i - 1]!).toBeGreaterThanOrEqual(sp);
  });
  it('stops at cap − 1', () => {
    const { keys, times } = stream(topics, 12);
    expect(selectTopics({ keys, times, cap: 3, knownLengthMs: 480_000 })).toHaveLength(2);
  });
  it('passes 2 and 3 fill up to 2 boundaries for a single-topic stream', () => {
    const { keys, times } = stream([['same', 'words', 'here']], 10, 4);
    const r = selectTopics({ keys, times, cap: 3, knownLengthMs: 40_000 });
    expect(r).toHaveLength(2);
  });
  it('returns fewer than 2 when spacing makes it impossible', () => {
    const { keys, times } = stream([['a', 'b', 'c'], ['d', 'e', 'f']], 2, 5); // 20 s total
    expect(selectTopics({ keys, times, cap: 3, knownLengthMs: 20_000 }).length).toBeLessThan(2);
  });
});
