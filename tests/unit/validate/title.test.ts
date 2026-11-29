import { describe, expect, it } from 'vitest';
import { validateTitle } from '../../../src/lib/validate/title';

const fails = (title: string) => validateTitle(title).filter((r) => r.status === 'fail');

describe('validateTitle (FR-016a)', () => {
  it('passes a normal title', () => expect(fails('How I write chapters #YouTube')).toEqual([]));

  it('title.required for empty and whitespace-only', () => {
    for (const t of ['', '   \n']) {
      const r = fails(t);
      expect(r).toHaveLength(1);
      expect(r[0]!.ruleId).toBe('title.required');
      expect(r[0]!.severity).toBe('blocking');
      expect(r[0]!.message).toBe("Enter the video title. It's needed to count hashtags and is required before anything can be copied.");
      expect(r[0]!.location).toEqual({ target: 'title' });
    }
  });

  it('title.max-length at 101 UTF-16 units', () => {
    expect(fails('a'.repeat(100))).toEqual([]);
    const r = fails('a'.repeat(101));
    expect(r.map((x) => x.ruleId)).toEqual(['title.max-length']);
    expect(r[0]!.message).toBe('The title is 101 characters; YouTube allows 100. Remove 1 characters.');
    expect(r[0]!.location).toEqual({ target: 'title', count: 101 });
  });

  it('title.max-length counts an emoji as 2 units', () => {
    const t = 'a'.repeat(98) + '😀' + 'b'; // 98 + 2 + 1 = 101
    const r = fails(t);
    expect(r.map((x) => x.ruleId)).toEqual(['title.max-length']);
    expect(r[0]!.message).toBe('The title is 101 characters; YouTube allows 100. Remove 1 characters.');
  });

  it('title.banned-chars for < and > with grapheme position', () => {
    const r = fails('👨‍👩‍👧 a<b>');
    expect(r.map((x) => x.ruleId)).toEqual(['title.banned-chars', 'title.banned-chars']);
    expect(r[0]!.message).toBe('The title has "<" at character 4. YouTube does not allow < or > in titles. Remove it.');
    expect(r[0]!.location).toEqual({ target: 'title', char: 4, offset: '👨‍👩‍👧 a'.length });
    expect(r[1]!.message).toBe('The title has ">" at character 6. YouTube does not allow < or > in titles. Remove it.');
  });
});
