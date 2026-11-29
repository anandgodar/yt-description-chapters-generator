// evaluateCopyTargets (R-13): build each target's exact clipboard text, check that text, and
// assign every result to targets through the FR-019a matrix (blockingMatrix.ts).
import type { CheckContext, CheckResult, CopyEvaluation, CopyTarget, Draft, HashtagItem, LineItem, ChapterItem } from '../types';
import { utf8ByteLength, charCount } from '../text/count';
import { formatTimestamp } from '../parse/timestamp';
import { validateTitle } from '../validate/title';
import { validateChapters } from '../validate/chapters';
import { validateBannedChars, validateDescriptionBytes } from '../validate/description';
import { validateHashtagItems, validateHashtagTotal } from '../validate/hashtags';
import { assembleAll, assembleChapters, isIncluded } from './assemble';
import { targetsFor } from './blockingMatrix';
import { durationShort, flaggedChapterAttribution, groundingEditedNote } from '../validate/messages';
import { checkGrounding } from '../ground/grounding';
import { wordTokens } from '../text/tokenize';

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

/** Source keys for edited lines (FR-018a): whole transcript + title + duration, never other edits. */
export function typedSourceKeys(ctx: CheckContext): Set<string> {
  const keys = new Set(ctx.index.transcriptKeys);
  for (const t of wordTokens(`${ctx.details.title} ${ctx.details.durationText}`)) keys.add(t.key);
  return keys;
}

/** FR-018a notes for edited and user-added lines (existing-list chapters get none). */
export function editedNotes(draft: Draft, ctx: CheckContext): CheckResult[] {
  const keys = typedSourceKeys(ctx);
  const lang = ctx.transcript.language;
  const out: CheckResult[] = [];
  const check = (id: string, text: string) => {
    const g = checkGrounding(text, keys, lang, 'transcript+typed');
    if (!g.ok) out.push({ ruleId: 'grounding.edited-note', status: 'fail', severity: 'note', location: { target: 'description', itemId: id },
      message: groundingEditedNote(g.missing), fix: null, causedBy: [] });
  };
  const userText = (s: LineItem['status']) => s === 'edited' || s === 'user';
  for (const h of [...draft.hook, ...draft.summary] as LineItem[]) if (userText(h.status)) check(h.id, h.text);
  for (const c of draft.chapters as ChapterItem[]) {
    const existing = draft.origin === 'existing-list' && !c.id.startsWith('ch-u');
    if (userText(c.status) && !existing && c.title.trim() !== '') check(c.id, c.title);
  }
  for (const t of draft.hashtags as HashtagItem[]) if (userText(t.status)) check(t.id, t.text.replace(/^#/, ''));
  return out;
}

export function evaluateCopyTargets(draft: Draft, ctx: CheckContext): Record<CopyTarget, CopyEvaluation> {
  const a = assembleAll(draft);
  const all: { r: CheckResult; only?: CopyTarget }[] = [];
  const push = (rs: readonly CheckResult[], only?: CopyTarget) => rs.forEach((r) => all.push({ r, ...(only ? { only } : {}) }));

  push(validateTitle(ctx.details.title));
  // Text-level checks run on the exact text of the target they belong to.
  for (const t of TARGETS) push(validateBannedChars(a[t].text, t, a[t].spans), t);
  if (draft.chapters.length) push(chapterChecks(draft, ctx, a.chapters.text));
  push(validateDescriptionBytes(a.description.text));
  push(validateHashtagTotal(ctx.details.title, a.description.text));
  push(validateHashtagItems(draft.hashtags.filter((h) => isIncluded(h.status))));
  push(editedNotes(draft, ctx));
  const end = ctx.transcript.endMs;
  if (ctx.details.durationMs !== null && end !== null && ctx.details.durationMs < end) {
    push([{ ruleId: 'duration.short', status: 'fail', severity: 'note', location: { target: 'duration' },
      message: durationShort(formatTimestamp(ctx.details.durationMs), formatTimestamp(end)), fix: null, causedBy: [] }]);
  }

  const out = {} as Record<CopyTarget, CopyEvaluation>;
  for (const t of TARGETS) {
    const mine = all.filter((x) => x.only === undefined || x.only === t).map((x) => x.r);
    const blocking = mine.filter((r) => targetsFor(r).blocks.includes(t));
    const notes = mine.filter((r) => targetsFor(r).notes.includes(t) || (t === 'hashtags' && r.ruleId === 'hashtags.shape'));
    const asm = a[t];
    const empty = t === 'chapters' ? draft.chapters.length === 0 : asm.text === '' && asm.omitted === 0;
    out[t] = {
      target: t, text: asm.text, state: empty ? 'empty' : blocking.length ? 'blocked' : 'ready',
      blocking, notes, omittedFlagged: asm.omitted, bytes: utf8ByteLength(asm.text), chars: charCount(asm.text), items: asm.items,
    };
  }
  return out;
}
