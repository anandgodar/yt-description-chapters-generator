// Word tokens (Intl.Segmenter word mode, locale fixed to 'en') and token classes.
import type { Language, Token } from '../types';
import { comparisonKey } from './normalize';
import { NUMBER_WORD_SET, STOPWORDS } from './lang/en';

const segmenter = new Intl.Segmenter('en', { granularity: 'word' });
const HYPHENS = new Set(['-', '‐', '‑']);
const DIGIT_NUMBER = /^\p{Nd}+([.,]\p{Nd}+)*$/u;

/**
 * Word-like segments with UTF-16 offsets. Hyphen-joined words (`re-check`) stay one token, as the
 * shared definitions require; ICU itself splits them at the hyphen, so adjacent word-like segments
 * joined by exactly one hyphen and no space are merged here.
 */
export function wordTokens(text: string): Token[] {
  const out: Token[] = [];
  let pendingHyphenAt = -1;
  for (const s of segmenter.segment(text)) {
    if (s.isWordLike) {
      const prev = out[out.length - 1];
      if (prev && pendingHyphenAt === prev.end && s.index === prev.end + 1) {
        const merged = text.slice(prev.start, s.index + s.segment.length);
        out[out.length - 1] = { text: merged, key: comparisonKey(merged), start: prev.start, end: s.index + s.segment.length };
      } else {
        out.push({ text: s.segment, key: comparisonKey(s.segment), start: s.index, end: s.index + s.segment.length });
      }
      pendingHyphenAt = -1;
    } else if (s.segment.length === 1 && HYPHENS.has(s.segment) && out.length > 0 && out[out.length - 1]!.end === s.index) {
      pendingHyphenAt = s.index;
    } else {
      pendingHyphenAt = -1;
    }
  }
  return out;
}

export function isDigitNumber(key: string): boolean {
  return DIGIT_NUMBER.test(key);
}

export function isNumber(key: string, language: Language): boolean {
  return isDigitNumber(key) || (language === 'en' && NUMBER_WORD_SET.has(key));
}

export function isStopword(key: string, language: Language): boolean {
  return language === 'en' && STOPWORDS.has(key);
}

/** 'en': not a stopword (digit numbers always count). 'other': every word token. */
export function isContentToken(key: string, language: Language): boolean {
  if (isDigitNumber(key)) return true;
  return !isStopword(key, language);
}
