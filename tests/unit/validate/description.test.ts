import { describe, expect, it } from 'vitest';
import { validateBannedChars, validateDescriptionBytes } from '../../../src/lib/validate/description';
import type { ItemSpan } from '../../../src/lib/types';

describe('validateDescriptionBytes (FR-014)', () => {
  it('passes at 5,000 bytes and fails at 5,001 with the exact message', () => {
    expect(validateDescriptionBytes('a'.repeat(5000))).toEqual([]);
    const r = validateDescriptionBytes('a'.repeat(5001));
    expect(r).toHaveLength(1);
    expect(r[0]!.ruleId).toBe('description.max-bytes');
    expect(r[0]!.severity).toBe('blocking');
    expect(r[0]!.message).toBe('The description is 5,001 bytes; YouTube allows 5,000. It is 1 bytes over. Characters outside basic English take 2–4 bytes each.');
    expect(r[0]!.location).toEqual({ target: 'description', bytes: 5001 });
  });
  it('under 5,000 characters but over 5,000 bytes fails with the right overrun (Story 2 scenario 3)', () => {
    const arabic = 'م'.repeat(2600); // 2,600 chars, 5,200 bytes
    expect(arabic.length).toBeLessThan(5000);
    expect(validateDescriptionBytes(arabic)[0]!.message).toBe('The description is 5,200 bytes; YouTube allows 5,000. It is 200 bytes over. Characters outside basic English take 2–4 bytes each.');
    const cjk = '動'.repeat(1700); // 5,100 bytes
    expect(validateDescriptionBytes(cjk)[0]!.location.bytes).toBe(5100);
    const emoji = '😀'.repeat(1251); // 2,502 UTF-16 units, 5,004 bytes
    expect(validateDescriptionBytes(emoji)[0]!.location.bytes).toBe(5004);
  });
});

describe('validateBannedChars (FR-015)', () => {
  const text = 'Hook <one>\n\nSum line\nline two >x\n\n0:00 Intro\n1:00 Mid<\n\n#a #b>';
  const at = (s: string, from = 0) => text.indexOf(s, from);
  const spans: ItemSpan[] = [
    { itemId: 'hook-1', block: 'hook', start: 0, end: 10, textStart: 0 },
    { itemId: 'sum-1', block: 'summary', start: 12, end: 20, textStart: 12 },
    { itemId: 'sum-2', block: 'summary', start: 21, end: 32, textStart: 21 },
    { itemId: 'ch-1', block: 'chapter title', start: 34, end: 44, textStart: 39 },
    { itemId: 'ch-2', block: 'chapter title', start: 45, end: 54, textStart: 50 },
    { itemId: 'tag-1', block: 'hashtag', start: 56, end: 58, textStart: 56 },
    { itemId: 'tag-2', block: 'hashtag', start: 59, end: 62, textStart: 59 },
  ];
  const r = validateBannedChars(text, 'description', spans);
  it('reports every < and > per block with line, grapheme character and UTF-16 offset', () => {
    expect(r.map((x) => [x.location.block, x.location.line, x.location.char, x.location.offset, x.location.itemId])).toEqual([
      ['hook', 1, 6, at('<'), 'hook-1'],
      ['hook', 1, 10, at('>'), 'hook-1'],
      ['summary', 4, 10, at('>x'), 'sum-2'],
      ['chapter title', 7, 9, at('<', 40), 'ch-2'],
      ['hashtag', 9, 6, at('>', 60), 'tag-2'],
    ]);
    expect(r[0]!.message).toBe('The hook has "<" at line 1, character 6. YouTube does not allow < or > in descriptions. Remove it or use the fix.');
    expect(r[3]!.message).toBe('The chapter title has "<" at line 7, character 9. YouTube does not allow < or > in descriptions. Remove it or use the fix.');
    expect(r.every((x) => x.ruleId === 'text.banned-chars' && x.severity === 'blocking')).toBe(true);
  });
  it('offers a fix replacing < with ‹ and > with ›, at item-relative offsets', () => {
    expect(r[0]!.fix).toEqual({ label: 'Replace < with ‹ in hook sentence 1', itemId: 'hook-1', edits: [{ offset: 5, length: 1, insert: '‹' }] });
    expect(r[1]!.fix).toEqual({ label: 'Replace > with › in hook sentence 1', itemId: 'hook-1', edits: [{ offset: 9, length: 1, insert: '›' }] });
    expect(r[3]!.fix!.edits).toEqual([{ offset: 3, length: 1, insert: '‹' }]);
  });
  it('counts graphemes, not code units, for the character position', () => {
    const t = '👨‍👩‍👧 x<';
    const res = validateBannedChars(t, 'hook', [{ itemId: 'hook-1', block: 'hook', start: 0, end: t.length, textStart: 0 }]);
    expect(res[0]!.location.char).toBe(4);
    expect(res[0]!.location.offset).toBe(t.indexOf('<'));
  });
});
