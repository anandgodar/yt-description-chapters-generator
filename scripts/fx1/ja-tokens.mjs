// Generates tests/fixtures/transcripts/synthetic-ja-01.tokens.json from the first 5 cues using
// Intl.Segmenter('ja', { granularity: 'word' }) word-like segments. NOT a hand check.
import { readFileSync, writeFileSync } from 'node:fs';
const text = readFileSync('tests/fixtures/transcripts/synthetic-ja-01.srt', 'utf8');
const cues = text.split(/\n{2,}/).filter((b) => b.includes('-->')).slice(0, 5).map((b) => {
  const lines = b.split('\n').filter(Boolean);
  return { cue: Number(lines[0]), text: lines.slice(2).join(' ') };
});
const seg = new Intl.Segmenter('ja', { granularity: 'word' });
const out = {
  method: `Generated once with Intl.Segmenter('ja', { granularity: 'word' }) keeping isWordLike segments, on Node ${process.version} (ICU ${process.versions.icu}). Not checked by hand: this proves the app's tokenizer agrees with Intl.Segmenter, not that the splits are linguistically right.`,
  ownerSpotCheck: 'pending',
  cues: cues.map((c) => ({ ...c, tokens: [...seg.segment(c.text)].filter((s) => s.isWordLike).map((s) => s.segment) })),
};
writeFileSync('tests/fixtures/transcripts/synthetic-ja-01.tokens.json', JSON.stringify(out, null, 2) + '\n');
