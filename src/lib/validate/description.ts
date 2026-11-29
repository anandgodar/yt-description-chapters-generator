// Description byte limit (FR-014) and < > positions with a one-click fix (FR-015).
import type { CheckResult, CopyTarget, ItemSpan } from '../types';
import { RULES } from '../rules';
import { graphemePosition, utf8ByteLength } from '../text/count';
import { descriptionMaxBytes, textBannedChars } from './messages';

export function validateDescriptionBytes(text: string): CheckResult[] {
  const b = utf8ByteLength(text);
  const max = RULES.descriptionMaxBytes.value;
  if (b <= max) return [];
  return [{ ruleId: 'description.max-bytes', status: 'fail', severity: 'blocking', location: { target: 'description', bytes: b },
    message: descriptionMaxBytes(b, max), fix: null, causedBy: [] }];
}

const REPLACE: Record<string, string> = { '<': '‹', '>': '›' };

/** Fallback item name from its id: hook-1 → "hook sentence 1". */
export function itemLabelFromId(id: string): string {
  const m = /^(hook|sum|ch|tag)-(u?)(\d+)$/.exec(id);
  if (!m) return id;
  const n = m[3]!;
  const extra = m[2] ? ' (added)' : '';
  switch (m[1]) {
    case 'hook': return `hook sentence ${n}`;
    case 'sum': return `summary line ${n}${extra}`;
    case 'ch': return `chapter ${n} title${extra}`;
    default: return `hashtag ${n}${extra}`;
  }
}

export function validateBannedChars(text: string, target: CopyTarget, itemMap: readonly ItemSpan[]): CheckResult[] {
  const out: CheckResult[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (!RULES.bannedDescriptionChars.value.includes(c)) continue;
    const span = itemMap.find((s) => i >= s.start && i < s.end);
    const block = span?.block ?? 'hook';
    const { line, char } = graphemePosition(text, i);
    const label = span ? span.label ?? itemLabelFromId(span.itemId) : '';
    const fix = span && i >= span.textStart
      ? { label: `Replace ${c} with ${REPLACE[c]} in ${label}`, itemId: span.itemId, edits: [{ offset: i - span.textStart, length: 1, insert: REPLACE[c]! }] }
      : null;
    out.push({
      ruleId: 'text.banned-chars', status: 'fail', severity: 'blocking',
      location: { target, line, char, offset: i, block, ...(span ? { itemId: span.itemId } : {}) },
      message: textBannedChars(block, c, line, char), fix, causedBy: [],
    });
  }
  return out;
}
