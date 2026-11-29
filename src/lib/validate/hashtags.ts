// Hashtag rules (R-5): total over title + description copy text; per-item space and shape checks.
import type { CheckResult, HashtagItem } from '../types';
import { RULES } from '../rules';
import { hashtagsMaxTotal, hashtagsNoSpaces, hashtagsShape } from './messages';

const TOKEN = /(?<=^|\s)#[\p{L}\p{M}\p{N}_]+/gu;
const ITEM = /^#[\p{L}\p{M}\p{N}_]+$/u;
const PREFIX = /^#[\p{L}\p{M}\p{N}_]+/u;

export function hashtagsIn(text: string): string[] {
  return text.match(TOKEN) ?? [];
}
export function countHashtags(text: string): number {
  return hashtagsIn(text).length;
}

export function validateHashtagTotal(title: string, descriptionText: string): CheckResult[] {
  const t = countHashtags(title);
  const d = countHashtags(descriptionText);
  const max = RULES.maxHashtags.value;
  if (t + d <= max) return [];
  return [{ ruleId: 'hashtags.max-total', status: 'fail', severity: 'blocking', location: { target: 'hashtags', count: t + d },
    message: hashtagsMaxTotal(t + d, t, d, max), fix: null, causedBy: [] }];
}

export function validateHashtagItems(items: readonly HashtagItem[]): CheckResult[] {
  const out: CheckResult[] = [];
  items.forEach((item, i) => {
    const text = item.text.trim();
    const location = { target: 'hashtags' as const, itemId: item.id, count: i + 1 };
    if (/\s/.test(text)) {
      out.push({ ruleId: 'hashtags.no-spaces', status: 'fail', severity: 'blocking', location, message: hashtagsNoSpaces(i + 1, text), fix: null, causedBy: [] });
    } else if (!ITEM.test(text)) {
      const read = PREFIX.exec(text)?.[0] ?? text;
      out.push({ ruleId: 'hashtags.shape', status: 'fail', severity: 'note', location, message: hashtagsShape(i + 1, read), fix: null, causedBy: [] });
    }
  });
  return out;
}
