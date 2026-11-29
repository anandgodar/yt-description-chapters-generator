// R-14, constitution VI: budgets on derived/long-64min.srt. Numbers are printed with the machine they ran on;
// the constitution's measurement of record is the reference M1 MacBook Air (owner task T116a).
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { cpus, platform, arch } from 'node:os';
import { editItem, evaluateCopyTargets, generateDraft, parseTranscript } from '../../src/lib/index';
import type { CheckContext } from '../../src/lib/types';
import { D, fixture } from '../helpers';

const text = fixture(join(D, 'long-64min.srt'));
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]!; };
const machine = `${platform()} ${arch()}, ${cpus()[0]?.model ?? 'unknown CPU'}, Node ${process.version}`;

function pipeline() {
  const r = parseTranscript(text, 'en');
  if (!r.ok) throw new Error(r.error.message);
  const ctx: CheckContext = { transcript: r.transcript, index: r.index, details: { title: 'Long video', durationText: '', durationMs: null, language: 'en' } };
  const draft = generateDraft(ctx);
  const ev = evaluateCopyTargets(draft, ctx);
  return { ctx, draft, ev };
}

describe('pipeline budgets on long-64min.srt', () => {
  it('parse + generateDraft + evaluateCopyTargets < 1,000 ms (median of 20 runs)', () => {
    pipeline(); // warm-up
    const times = Array.from({ length: 20 }, () => { const t = performance.now(); pipeline(); return performance.now() - t; });
    const m = median(times);
    console.log(`[bench] full pipeline median ${m.toFixed(1)} ms (min ${Math.min(...times).toFixed(1)}, max ${Math.max(...times).toFixed(1)}) on ${machine}`);
    expect(m).toBeLessThan(1000);
  });
  it('one editItem + evaluateCopyTargets re-check < 100 ms (median of 20 runs)', () => {
    const { ctx, draft } = pipeline();
    const line = draft.summary[0]!;
    const times = Array.from({ length: 20 }, (_, i) => {
      const t = performance.now();
      const d = editItem(draft, line.id, { text: `${line.text} ${i}` }, ctx);
      evaluateCopyTargets(d, ctx);
      return performance.now() - t;
    });
    const m = median(times);
    console.log(`[bench] edit re-check median ${m.toFixed(2)} ms (max ${Math.max(...times).toFixed(2)}) on ${machine}`);
    expect(m).toBeLessThan(100);
  });
});
