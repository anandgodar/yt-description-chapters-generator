// validateChapters (FR-013, FR-013a, catalogue chapters.*). Runs on the exact chapters copy text.
import type { CheckResult } from '../types';
import { RULES } from '../rules';
import { formatTimestamp, parseTimestamp } from '../parse/timestamp';
import * as M from './messages';

const LINE = /^\s*(\S+)(?:\s+(.*))?$/;

function fail(ruleId: CheckResult['ruleId'], message: string, chapter?: number, count?: number): CheckResult {
  const location: CheckResult['location'] = { target: 'chapters', ...(chapter !== undefined ? { chapter } : {}), ...(count !== undefined ? { count } : {}) };
  return { ruleId, status: 'fail', severity: 'blocking', location, message, fix: null, causedBy: [] };
}

export interface ParsedChapterLine { readonly timeText: string | null; readonly ms: number | null; readonly title: string }

export function parseChapterLines(text: string): ParsedChapterLine[] {
  if (text === '') return [];
  return text.split('\n').map((line) => {
    const m = LINE.exec(line);
    const ms = m ? parseTimestamp(m[1]!) : null;
    if (!m || ms === null) return { timeText: null, ms: null, title: line.trim() };
    return { timeText: m[1]!, ms, title: (m[2] ?? '').trim() };
  });
}

export function validateChapters(chapterText: string, end: { ms: number } | null): CheckResult[] {
  const lines = parseChapterLines(chapterText);
  const out: CheckResult[] = [];
  const min = RULES.minChapters.value;
  const minMs = RULES.minChapterMs.value;

  lines.forEach((l, i) => {
    if (l.ms === null) out.push(fail('chapters.bad-time', M.chaptersBadTime(i + 1), i + 1));
    else if (l.title === '') out.push(fail('chapters.empty-title', M.chaptersEmptyTitle(i + 1, l.timeText!), i + 1));
  });
  const first = lines[0];
  if (first && first.ms !== null && first.ms !== RULES.firstChapterStartMs.value) {
    out.push(fail('chapters.first-at-zero', M.chaptersFirstAtZero(first.timeText!), 1));
  }
  if (lines.length < min) out.push(fail('chapters.min-count', M.chaptersMinCount(lines.length, min), undefined, lines.length));

  let prev: { i: number; l: ParsedChapterLine } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.ms === null) continue;
    if (prev) {
      if (l.ms <= prev.l.ms!) {
        out.push(fail('chapters.ascending', M.chaptersAscending(i + 1, l.timeText!, prev.l.timeText!), i + 1));
        continue;
      }
      const len = l.ms - prev.l.ms!;
      if (len < minMs && prev.i === i - 1) {
        out.push(fail('chapters.min-length', M.chaptersMinLength(prev.i + 1, Math.floor(len / 1000), formatTimestamp(prev.l.ms! + minMs)), prev.i + 1));
      }
    }
    prev = { i, l };
  }

  const last = lines[lines.length - 1];
  if (last && last.ms !== null) {
    if (end === null) {
      out.push({ ruleId: 'chapters.last-before-end', status: 'skipped', severity: 'note', location: { target: 'chapters' },
        message: M.chaptersLastSkipped(), fix: null, causedBy: [] });
    } else if (end.ms - last.ms < RULES.lastChapterBeforeEndMs.value) {
      out.push(fail('chapters.last-before-end',
        M.chaptersLastBeforeEnd(lines.length, last.timeText!, Math.max(0, Math.floor((end.ms - last.ms) / 1000)), formatTimestamp(end.ms)), lines.length));
    }
  } else if (lines.length > 0 && end === null) {
    out.push({ ruleId: 'chapters.last-before-end', status: 'skipped', severity: 'note', location: { target: 'chapters' },
      message: M.chaptersLastSkipped(), fix: null, causedBy: [] });
  }
  // Stable order: by chapter number, rules without a chapter (min-count) where they occurred.
  return out;
}
