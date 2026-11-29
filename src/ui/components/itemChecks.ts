// Attach check results to the items they are about (ui.md "Status and announcements").
import type { CheckResult, CopyEvaluation, CopyTarget, Draft } from '../../lib/index';

export type ItemChecks = ReadonlyMap<string, readonly CheckResult[]>;

export function itemChecks(draft: Draft, ev: Record<CopyTarget, CopyEvaluation>): ItemChecks {
  const m = new Map<string, CheckResult[]>();
  const add = (id: string | undefined, r: CheckResult) => {
    if (!id) return;
    const list = m.get(id) ?? [];
    if (!list.some((x) => x.message === r.message)) list.push(r);
    m.set(id, list);
  };
  const included = draft.chapters.filter((c) => c.status !== 'flagged');
  const chapterId = (n: number | undefined) => (n === undefined ? undefined : included[n - 1]?.id);
  for (const t of ['hook', 'summary', 'hashtags'] as const) for (const r of [...ev[t].blocking, ...ev[t].notes]) add(r.location.itemId, r);
  for (const r of ev.chapters.blocking) {
    if (r.location.itemId) add(r.location.itemId, r);
    else if (r.ruleId.startsWith('chapters.')) {
      add(chapterId(r.location.chapter), r);
      if (r.ruleId === 'chapters.min-length') add(chapterId((r.location.chapter ?? 0) + 1), r);
    }
  }
  for (const r of ev.description.notes) if (r.ruleId === 'grounding.edited-note') add(r.location.itemId, r);
  return m;
}

export const isBlocking = (rs: readonly CheckResult[] | undefined) => (rs ?? []).some((r) => r.status === 'fail' && r.severity === 'blocking');
