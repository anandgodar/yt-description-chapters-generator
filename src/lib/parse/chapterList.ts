// Existing chapter list (FR-006c): every line kept exactly as written.
import type { ExistingChapterLine } from '../types';
import { matchChapterLine } from './detect';

export function parseChapterList(text: string): ExistingChapterLine[] {
  const out: ExistingChapterLine[] = [];
  text.split('\n').forEach((line, i) => {
    if (line.trim() === '') return;
    const raw = line.replace(/\s+$/, '');
    const m = matchChapterLine(raw)!;
    out.push({ raw, timeText: m.time, titleText: m.rest.trim(), inputLine: i + 1 });
  });
  return out;
}
