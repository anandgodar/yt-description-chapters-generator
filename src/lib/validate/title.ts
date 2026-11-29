// validateTitle (FR-016a, R-4): required, ≤ 100 UTF-16 code units, no < or >.
import type { CheckResult } from '../types';
import { RULES } from '../rules';
import { charCount, graphemePosition } from '../text/count';
import { titleBannedChars, titleMaxLength, titleRequired } from './messages';

function fail(ruleId: CheckResult['ruleId'], message: string, location: CheckResult['location']): CheckResult {
  return { ruleId, status: 'fail', severity: 'blocking', location, message, fix: null, causedBy: [] };
}

export function validateTitle(title: string): CheckResult[] {
  if (title.trim() === '') return [fail('title.required', titleRequired(), { target: 'title' })];
  const out: CheckResult[] = [];
  const n = charCount(title);
  const max = RULES.titleMaxChars.value;
  if (n > max) out.push(fail('title.max-length', titleMaxLength(n, max), { target: 'title', count: n }));
  const banned = RULES.titleBannedChars.value;
  for (let i = 0; i < title.length; i++) {
    const c = title[i]!;
    if (banned.includes(c)) {
      const { char } = graphemePosition(title, i);
      out.push(fail('title.banned-chars', titleBannedChars(c, char), { target: 'title', char, offset: i }));
    }
  }
  return out;
}
