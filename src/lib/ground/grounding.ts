// Grounding check (R-11, constitution II).
import type { GroundingResult, Language, Token } from '../types';
import { comparisonKey } from '../text/normalize';
import { isContentToken, isNumber, wordTokens } from '../text/tokenize';

const TIMESTAMP = /\[?(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?\]?/g;

/** Mask timestamps with spaces so they are exempt (offsets stay the same). */
function maskTimestamps(text: string): string {
  return text.replace(TIMESTAMP, (m) => ' '.repeat(m.length));
}

/** Tokens that grounding checks: content tokens and numbers (incl. English number words). */
export function checkedTokens(text: string, language: Language): Token[] {
  return wordTokens(maskTimestamps(text)).filter((t) => isContentToken(t.key, language) || isNumber(t.key, language));
}

export function checkGrounding(
  text: string,
  sourceKeys: ReadonlySet<string>,
  language: Language,
  scope: GroundingResult['scope'] = 'cited',
): GroundingResult {
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const t of checkedTokens(text, language)) {
    if (sourceKeys.has(t.key) || seen.has(t.key)) continue;
    seen.add(t.key);
    missing.push(t.text);
  }
  return { scope, missing, ok: missing.length === 0 };
}

/** Hashtag body key must equal the concatenated keys of some run of consecutive cited tokens. */
export function checkHashtagGrounding(tag: string, citedTokens: readonly (readonly Token[])[]): GroundingResult {
  const body = comparisonKey(tag.replace(/^#/, ''));
  const keys = citedTokens.flat().map((t) => t.key);
  let ok = false;
  for (let i = 0; i < keys.length && !ok; i++) {
    let acc = '';
    for (let j = i; j < keys.length; j++) {
      acc += keys[j];
      if (acc === body) { ok = true; break; }
      if (acc.length >= body.length || !body.startsWith(acc)) break;
    }
  }
  return { scope: 'cited', missing: ok ? [] : [tag], ok };
}
