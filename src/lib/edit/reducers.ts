// Pure editing reducers (lib-api "Editing"). Each returns a new Draft with dirty = true.
import type { ChapterItem, CheckContext, CheckFix, Draft, HashtagItem, ItemStatus, LineItem } from '../types';
import { RULES } from '../rules';
import { checkGrounding } from '../ground/grounding';
import { typedSourceKeys } from '../copy/evaluate';
import { countHashtags } from '../validate/hashtags';
import { matchChapterLine } from '../parse/detect';

type Patch = { text?: string; timeText?: string; title?: string };

/** generated/flagged/approved/edited → edited; user stays user (data-model state machine). */
function editedStatus(s: ItemStatus): ItemStatus {
  return s === 'user' ? 'user' : 'edited';
}

function grounded(text: string, ctx: CheckContext) {
  return checkGrounding(text, typedSourceKeys(ctx), ctx.transcript.language, 'transcript+typed');
}

export function editItem(draft: Draft, id: string, patch: Patch, ctx: CheckContext): Draft {
  const ch = draft.chapters.findIndex((c) => c.id === id);
  if (ch >= 0) {
    const c = draft.chapters[ch]!;
    const title = patch.title ?? c.title;
    const next: ChapterItem = {
      ...c, timeText: patch.timeText ?? c.timeText, title, raw: null, status: editedStatus(c.status),
      grounding: c.raw !== null || (draft.origin === 'existing-list' && !c.id.startsWith('ch-u')) ? null : grounded(title, ctx),
    };
    return { ...draft, chapters: draft.chapters.map((x, i) => (i === ch ? next : x)), dirty: true };
  }
  const line = (items: readonly LineItem[]) => items.map((x) => (x.id === id && patch.text !== undefined
    ? { ...x, text: patch.text, status: editedStatus(x.status), grounding: grounded(patch.text, ctx) } : x));
  if (draft.hook.some((x) => x.id === id)) return { ...draft, hook: line(draft.hook), dirty: true };
  if (draft.summary.some((x) => x.id === id)) return { ...draft, summary: line(draft.summary), dirty: true };
  if (draft.hashtags.some((x) => x.id === id) && patch.text !== undefined) {
    const text = patch.text;
    return { ...draft, dirty: true, hashtags: draft.hashtags.map((x): HashtagItem => (x.id === id
      ? { ...x, text, status: editedStatus(x.status), grounding: grounded(text.replace(/^#/, ''), ctx) } : x)) };
  }
  return draft;
}

export function approveItem(draft: Draft, id: string): Draft {
  const approve = <T extends { id: string; status: ItemStatus }>(x: T): T =>
    (x.id === id && (x.status === 'flagged' || x.status === 'generated') ? { ...x, status: 'approved' } : x);
  return {
    ...draft, dirty: true,
    chapters: draft.chapters.map(approve), hook: draft.hook.map(approve), summary: draft.summary.map(approve), hashtags: draft.hashtags.map(approve),
  };
}

function insertAfter<T extends { id: string }>(items: readonly T[], afterId: string | null, item: T): T[] {
  const i = afterId === null ? -1 : items.findIndex((x) => x.id === afterId);
  const at = afterId === null || i < 0 ? items.length : i + 1;
  return [...items.slice(0, at), item, ...items.slice(at)];
}

export function addItem(draft: Draft, kind: 'chapter' | 'summary' | 'hashtag', afterId: string | null): Draft {
  const n = draft.userAdds + 1;
  const base = { ...draft, userAdds: n, dirty: true };
  switch (kind) {
    case 'chapter':
      return { ...base, chapters: insertAfter(draft.chapters, afterId, { id: `ch-u${n}`, timeText: '', title: '', raw: null, citations: [], status: 'user', grounding: null }) };
    case 'summary':
      return { ...base, summary: insertAfter(draft.summary, afterId, { id: `sum-u${n}`, text: '', citations: [], sourceText: null, status: 'user', grounding: null }) };
    case 'hashtag':
      return { ...base, hashtags: insertAfter(draft.hashtags, afterId, { id: `tag-u${n}`, text: '#', citations: [], status: 'user', grounding: null }) };
    default:
      throw new Error(`Items of kind "${String(kind)}" cannot be added.`);
  }
}

export function removeItem(draft: Draft, id: string): Draft {
  if (draft.hook.some((x) => x.id === id)) return draft; // FR-020: hook lines cannot be removed
  const has = [...draft.chapters, ...draft.summary, ...draft.hashtags].some((x) => x.id === id);
  if (!has) return draft;
  return {
    ...draft, dirty: true,
    chapters: draft.chapters.filter((x) => x.id !== id),
    summary: draft.summary.filter((x) => x.id !== id),
    hashtags: draft.hashtags.filter((x) => x.id !== id),
  };
}

export function setHashtagCap(draft: Draft, n: number, ctx: CheckContext): Draft {
  const typed = [...draft.hook, ...draft.summary].filter((x) => x.status !== 'flagged').map((x) => x.text).join('\n');
  const max = RULES.maxHashtags.value - countHashtags(ctx.details.title) - countHashtags(typed);
  return { ...draft, hashtagCap: Math.max(0, Math.min(Math.floor(n), max)), dirty: true };
}

function applyEdits(text: string, edits: CheckFix['edits']): string {
  let out = text;
  for (const e of [...edits].sort((a, b) => b.offset - a.offset)) out = out.slice(0, e.offset) + e.insert + out.slice(e.offset + e.length);
  return out;
}

export function applyFix(draft: Draft, fix: CheckFix): Draft {
  const id = fix.itemId;
  const c = draft.chapters.find((x) => x.id === id);
  if (c) {
    const title = applyEdits(c.title, fix.edits);
    let raw = c.raw;
    if (raw !== null) {
      const m = matchChapterLine(raw);
      const at = m ? raw.length - m.rest.length : raw.length;
      raw = raw.slice(0, at) + applyEdits(raw.slice(at), fix.edits);
    }
    const next: ChapterItem = { ...c, title, raw, status: editedStatus(c.status) };
    return { ...draft, dirty: true, chapters: draft.chapters.map((x) => (x.id === id ? next : x)) };
  }
  const fixLine = <T extends { id: string; text: string; status: ItemStatus }>(x: T): T =>
    (x.id === id ? { ...x, text: applyEdits(x.text, fix.edits), status: editedStatus(x.status) } : x);
  return { ...draft, dirty: true, hook: draft.hook.map(fixLine), summary: draft.summary.map(fixLine), hashtags: draft.hashtags.map(fixLine) };
}
