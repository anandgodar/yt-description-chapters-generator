// FR-007a filler removal (English list only; 'other' removes nothing, FR-007b).
import type { Language } from '../types';
import { FILLER_PHRASES, FILLER_WORD_SET } from '../text/lang/en';
import { collapseWhitespace } from '../text/normalize';
import { wordTokens } from '../text/tokenize';

export function removeFillers(text: string, language: Language): string {
  if (language !== 'en') return collapseWhitespace(text);
  const toks = wordTokens(text);
  const cut: [number, number][] = [];
  const withComma = (end: number) => (text[end] === ',' ? end + 1 : end);
  const phrases = FILLER_PHRASES.map((p) => p.split(' '));
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (FILLER_WORD_SET.has(t.key)) { cut.push([t.start, withComma(t.end)]); continue; }
    for (const words of phrases) {
      const run = toks.slice(i, i + words.length);
      if (run.length !== words.length || !run.every((r, k) => r.key === words[k])) continue;
      if (!run.every((r, k) => k === 0 || text.slice(run[k - 1]!.end, r.start).trim() === '')) continue;
      const end = run[run.length - 1]!.end;
      if (text[end] === ',' || text.slice(end).trim() === '') {
        cut.push([t.start, withComma(end)]);
        i += words.length - 1;
      }
    }
  }
  let out = '';
  let pos = 0;
  for (const [a, b] of cut) { out += text.slice(pos, a); pos = b; }
  out += text.slice(pos);
  return collapseWhitespace(out);
}
