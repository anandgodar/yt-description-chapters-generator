// evaluateCopyTargets (R-13): build each target's exact clipboard text and check that text.
import type { CheckContext, CheckResult, CopyEvaluation, CopyTarget, Draft } from '../types';
import { utf8ByteLength, charCount } from '../text/count';
import { validateTitle } from '../validate/title';
import { validateChapters } from '../validate/chapters';
import { assembleChapters } from './assemble';
import { flaggedChapterAttribution } from '../validate/messages';

export const TARGETS: readonly CopyTarget[] = ['hook', 'summary', 'chapters', 'hashtags', 'description'];

export function chapterEnd(ctx: CheckContext): { ms: number } | null {
  if (ctx.details.durationMs !== null) return { ms: ctx.details.durationMs };
  if (ctx.transcript.endMs !== null) return { ms: ctx.transcript.endMs };
  return null;
}

/** Chapter checks on the copy text, with FR-024a attribution to left-out flagged chapters. */
export function chapterChecks(draft: Draft, ctx: CheckContext, text: string): CheckResult[] {
  const end = chapterEnd(ctx);
  const results = validateChapters(text, end);
  const flagged = draft.chapters.map((c, i) => ({ c, k: i + 1 })).filter((x) => x.c.status === 'flagged');
  if (flagged.length === 0) return results;
  const restored = validateChapters(assembleChapters(draft, true).text, end);
  const failsRestored = new Set(restored.filter((r) => r.status === 'fail').map((r) => r.ruleId));
  return results.map((r) => {
    if (r.status !== 'fail' || failsRestored.has(r.ruleId)) return r;
    const suffix = flagged.map((f) => flaggedChapterAttribution(f.k, f.c.title)).join(' ');
    return { ...r, message: `${r.message} ${suffix}`, causedBy: flagged.map((f) => f.c.id) };
  });
}

function evaluation(target: CopyTarget, text: string, blocking: CheckResult[], notes: CheckResult[], omitted: number, items: number, empty: boolean): CopyEvaluation {
  return {
    target, text, state: empty ? 'empty' : blocking.length ? 'blocked' : 'ready',
    blocking, notes, omittedFlagged: omitted, bytes: utf8ByteLength(text), chars: charCount(text), items,
  };
}

export function evaluateCopyTargets(draft: Draft, ctx: CheckContext): Record<CopyTarget, CopyEvaluation> {
  const titleFails = validateTitle(ctx.details.title);
  const out = {} as Record<CopyTarget, CopyEvaluation>;
  for (const t of TARGETS) out[t] = evaluation(t, '', titleFails, [], 0, 0, true);

  const ch = assembleChapters(draft);
  const checks = draft.chapters.length ? chapterChecks(draft, ctx, ch.text) : [];
  out.chapters = evaluation('chapters', ch.text,
    [...titleFails, ...checks.filter((r) => r.status === 'fail' && r.severity === 'blocking')],
    checks.filter((r) => r.severity === 'note'), ch.omitted, ch.items, draft.chapters.length === 0);
  return out;
}
