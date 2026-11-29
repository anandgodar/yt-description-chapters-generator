import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as en from '../../../src/lib/text/lang/en';

const plan = readFileSync('specs/001-description-chapters-generator/plan.md', 'utf8');
const section = plan.split('## English word lists')[1]!.split('## Project Structure')[0]!;
const blocks = [...section.matchAll(/```text\n([\s\S]*?)```/g)].map((m) => m[1]!);

const words = (b: string) => b.split(/\s+/).filter(Boolean).sort();
const lines = (b: string) => b.split('\n').map((l) => l.trim()).filter(Boolean).sort();
const sorted = (a: readonly string[]) => [...a].sort();

describe('English word lists match plan.md exactly', () => {
  it('has six fenced lists', () => expect(blocks).toHaveLength(6));
  it('group A (250 function words)', () => {
    expect(words(blocks[0]!)).toHaveLength(250);
    expect(sorted(en.STOPWORDS_A)).toEqual(words(blocks[0]!));
  });
  it('group B (spoken fillers)', () => expect(sorted(en.STOPWORDS_B)).toEqual(words(blocks[1]!)));
  it('group C (number words)', () => expect(sorted(en.NUMBER_WORDS)).toEqual(words(blocks[2]!)));
  it('filler-removal words', () => expect(sorted(en.FILLER_WORDS)).toEqual(words(blocks[3]!)));
  it('filler-removal phrases', () => expect(sorted(en.FILLER_PHRASES)).toEqual(lines(blocks[4]!)));
  it('abbreviations', () => expect(sorted(en.ABBREVIATIONS)).toEqual(words(blocks[5]!)));
  it('combined STOPWORDS is the union of A, B and C', () => {
    expect([...en.STOPWORDS].sort()).toEqual([...new Set([...en.STOPWORDS_A, ...en.STOPWORDS_B, ...en.NUMBER_WORDS])].sort());
  });
});
