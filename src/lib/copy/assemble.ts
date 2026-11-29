// Exact clipboard text per copy target (contracts/output-format.md), with an ItemSpan map.
import type { ChapterItem, Draft, ItemSpan } from '../types';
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
    spans.push({ itemId: c.id, block: 'chapter title', start: offset, end: offset + line.length, textStart: offset + titleAt });
    lines.push(line);
    offset += line.length;
  }
  return { text: lines.join('\n'), spans, items: lines.length, omitted };
}
