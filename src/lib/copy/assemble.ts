// Exact clipboard text per copy target (contracts/output-format.md), with an ItemSpan map.
import type { BlockName, ChapterItem, CopyTarget, Draft, HashtagItem, ItemSpan, LineItem } from '../types';
import { matchChapterLine } from '../parse/detect';

export interface Assembled {
  readonly text: string;
  readonly spans: ItemSpan[];
  /** Number of included items. */
  readonly items: number;
  /** Number of flagged items left out. */
  readonly omitted: number;
}

export const isIncluded = (status: ChapterItem['status']) => status !== 'flagged';

/** The copy line of one chapter and the offset of its title inside the line. */
export function chapterLine(c: ChapterItem): { line: string; titleAt: number } {
  if (c.raw !== null) {
    const m = matchChapterLine(c.raw);
    return { line: c.raw, titleAt: m ? c.raw.length - m.rest.length : c.raw.length };
  }
  const title = c.title.trim() === '' ? '' : c.title;
  return title === '' ? { line: c.timeText, titleAt: c.timeText.length } : { line: `${c.timeText} ${title}`, titleAt: c.timeText.length + 1 };
}

export function assembleChapters(draft: Draft, includeFlagged = false): Assembled {
  const spans: ItemSpan[] = [];
  const lines: string[] = [];
  let offset = 0;
  let omitted = 0;
  for (const c of draft.chapters) {
    if (!includeFlagged && !isIncluded(c.status)) { omitted++; continue; }
    const { line, titleAt } = chapterLine(c);
    if (lines.length) offset += 1;
    spans.push({ itemId: c.id, block: 'chapter title', start: offset, end: offset + line.length, textStart: offset + titleAt, label: `chapter ${draft.chapters.indexOf(c) + 1} title` });
    lines.push(line);
    offset += line.length;
  }
  return { text: lines.join('\n'), spans, items: lines.length, omitted };
}

function joinItems(items: readonly (LineItem | HashtagItem)[], sep: string, block: BlockName, name: (i: number) => string): Assembled {
  const spans: ItemSpan[] = [];
  const parts: string[] = [];
  let offset = 0;
  let omitted = 0;
  items.forEach((it, i) => {
    if (!isIncluded(it.status)) { omitted++; return; }
    if (parts.length) offset += sep.length;
    spans.push({ itemId: it.id, block, start: offset, end: offset + it.text.length, textStart: offset, label: name(i + 1) });
    parts.push(it.text);
    offset += it.text.length;
  });
  return { text: parts.join(sep), spans, items: parts.length, omitted };
}

export function assembleAll(draft: Draft): Record<CopyTarget, Assembled> {
  const hook = joinItems(draft.hook, ' ', 'hook', (n) => `hook sentence ${n}`);
  const summary = joinItems(draft.summary, '\n', 'summary', (n) => `summary line ${n}`);
  const chapters = assembleChapters(draft);
  const hashtags = joinItems(draft.hashtags, ' ', 'hashtag', (n) => `hashtag ${n}`);
  const spans: ItemSpan[] = [];
  let text = '';
  for (const block of [hook, summary, chapters, hashtags]) {
    if (block.text === '') continue;
    if (text !== '') text += '\n\n';
    const at = text.length;
    spans.push(...block.spans.map((s) => ({ ...s, start: s.start + at, end: s.end + at, textStart: s.textStart + at })));
    text += block.text;
  }
  const description: Assembled = {
    text, spans,
    items: hook.items + summary.items + chapters.items + hashtags.items,
    omitted: hook.omitted + summary.omitted + chapters.omitted + hashtags.omitted,
  };
  return { hook, summary, chapters, hashtags, description };
}
