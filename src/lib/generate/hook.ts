// R-3a hook: the first eligible unit of the opening region, plus at most one more.
import type { Language, LineItem, Transcript, TranscriptIndex, Unit } from '../types';
import { RULES } from '../rules';
import { PARAMS } from './params';
import { removeFillers } from './fillers';
import { charCount } from '../text/count';
import { isContentToken, wordTokens } from '../text/tokenize';
import { checkGrounding } from '../ground/grounding';
import { citedKeys } from './chapters';
import { noteHookEmpty } from '../validate/messages';

/** Eligible unit text (measured after filler removal): ≤ 200 chars, ≥ 4 words, ≥ 3 content tokens, no < >. */
export function isEligible(unitText: string, language: Language): boolean {
  const t = removeFillers(unitText, language);
  if (charCount(t) > RULES.maxLineChars.value || /[<>]/.test(t)) return false;
  const toks = wordTokens(t);
  return toks.length >= PARAMS.eligibleMinWords && toks.filter((x) => isContentToken(x.key, language)).length >= PARAMS.eligibleMinContent;
}

export function lineItem(id: string, unit: Unit, transcript: Transcript, index: TranscriptIndex): LineItem {
  const text = removeFillers(unit.text, transcript.language);
  const grounding = checkGrounding(text, citedKeys(index, unit.citations), transcript.language);
  return { id, text, citations: unit.citations, sourceText: unit.text, status: grounding.ok ? 'generated' : 'flagged', grounding };
}

export function selectHook(transcript: Transcript, index: TranscriptIndex, units: readonly Unit[]): { lines: LineItem[]; units: number[]; note: string | null } {
  const lang = transcript.language;
  const eligible = (u: Unit) => isEligible(u.text, lang);
  const untimed = units.every((u) => u.startMs === null);
  const regionSize = untimed
    ? Math.max(PARAMS.hookUntimedMinUnits, Math.ceil(units.length * PARAMS.hookUntimedFraction))
    : units.filter((u) => u.startMs === null || u.startMs < PARAMS.hookOpeningMs).length;
  const region = untimed ? units.slice(0, regionSize) : units.filter((u) => u.startMs === null || u.startMs < PARAMS.hookOpeningMs);
  const first = region.find(eligible) ?? units.find(eligible);
  if (!first) return { lines: [], units: [], note: noteHookEmpty() };
  const picked = [first];
  const next = units[first.index + 1];
  if (wordTokens(removeFillers(first.text, lang)).length < PARAMS.hookSecondLineMaxWords && next && eligible(next)) picked.push(next);
  return { lines: picked.map((u, i) => lineItem(`hook-${i + 1}`, u, transcript, index)), units: picked.map((u) => u.index), note: null };
}
