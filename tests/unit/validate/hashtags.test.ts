import { describe, expect, it } from 'vitest';
import { countHashtags, validateHashtagItems, validateHashtagTotal } from '../../../src/lib/validate/hashtags';
import type { HashtagItem } from '../../../src/lib/types';

const tags = (n: number, p = 't') => Array.from({ length: n }, (_, i) => `#${p}${i}`).join(' ');
const item = (id: string, text: string): HashtagItem => ({ id, text, citations: [], status: 'user', grounding: null });

describe('hashtag token rule (R-5)', () => {
  it('# at start or after whitespace; C#, abc#def and "# x" are not hashtags', () => {
    expect(countHashtags('#one two #three\n#four')).toBe(3);
    expect(countHashtags('C# abc#def # x #ok #ok')).toBe(2);
    expect(countHashtags('(#no) #yes_1 #日本')).toBe(2);
  });
});

describe('validateHashtagTotal', () => {
  it('passes at 60', () => expect(validateHashtagTotal('', tags(60))).toEqual([]));
  it('61 in the description, none in the title (Story 2 scenario 4)', () => {
    const r = validateHashtagTotal('Plain title', tags(61));
    expect(r).toHaveLength(1);
    expect(r[0]!.ruleId).toBe('hashtags.max-total');
    expect(r[0]!.message).toBe('There are 61 hashtags (0 in the title, 61 in the description). When a video has more than 60, YouTube ignores all of them. Remove 1.');
    expect(r[0]!.location).toEqual({ target: 'hashtags', count: 61 });
  });
  it('5 in the title + 56 in the description', () => {
    const r = validateHashtagTotal(`Title ${tags(5, 'x')}`, tags(56));
    expect(r[0]!.message).toBe('There are 61 hashtags (5 in the title, 56 in the description). When a video has more than 60, YouTube ignores all of them. Remove 1.');
  });
  it('counts duplicates', () => expect(validateHashtagTotal('', '#a '.repeat(61).trim())).toHaveLength(1));
});

describe('validateHashtagItems (per item)', () => {
  it('#video editing fails hashtags.no-spaces', () => {
    const r = validateHashtagItems([item('tag-1', '#SpecKit'), item('tag-2', '#video editing')]);
    expect(r).toHaveLength(1);
    expect(r[0]!.ruleId).toBe('hashtags.no-spaces');
    expect(r[0]!.severity).toBe('blocking');
    expect(r[0]!.message).toBe('Hashtag 2 ("#video editing") has a space. Hashtags can\'t contain spaces. Join the words, like #VideoEditing.');
    expect(r[0]!.location).toEqual({ target: 'hashtags', itemId: 'tag-2', count: 2 });
  });
  it('ends are trimmed before the space check', () => {
    expect(validateHashtagItems([item('tag-1', '  #SpecKit ')])).toEqual([]);
  });
  it('spec and #spec-kit give the hashtags.shape note only', () => {
    const r = validateHashtagItems([item('tag-1', 'spec'), item('tag-2', '#spec-kit')]);
    expect(r.map((x) => [x.ruleId, x.severity, x.status, x.message])).toEqual([
      ['hashtags.shape', 'note', 'fail', 'YouTube will read hashtag 1 as "spec".'],
      ['hashtags.shape', 'note', 'fail', 'YouTube will read hashtag 2 as "#spec".'],
    ]);
  });
});
