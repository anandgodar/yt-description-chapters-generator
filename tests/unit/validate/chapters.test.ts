import { describe, expect, it } from 'vitest';
import { validateChapters } from '../../../src/lib/validate/chapters';
import { edge } from '../../helpers';

const blocking = (text: string, end: { ms: number } | null = { ms: 600_000 }) =>
  validateChapters(text, end).filter((r) => r.status === 'fail');

describe('validateChapters (FR-013)', () => {
  it('passes a valid list', () => {
    expect(validateChapters('0:00 Intro\n1:00 Setup\n5:00 Demo', { ms: 600_000 })).toEqual([]);
  });
  it('chapters.first-at-zero', () => {
    const r = blocking('0:05 Intro\n1:00 Setup\n5:00 Demo');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.first-at-zero']);
    expect(r[0]!.message).toBe("Chapter 1 starts at 0:05. YouTube needs the first chapter at 0:00. Change chapter 1's time to 0:00.");
    expect(r[0]!.location).toEqual({ target: 'chapters', chapter: 1 });
    expect(r[0]!.severity).toBe('blocking');
  });
  it('chapters.min-count', () => {
    const r = blocking('0:00 Intro\n1:00 Setup');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.min-count']);
    expect(r[0]!.message).toBe('There are 2 chapters. YouTube needs at least 3. Add 1 more.');
    expect(r[0]!.location).toEqual({ target: 'chapters', count: 2 });
    expect(blocking('')[0]!.message).toBe('There are 0 chapters. YouTube needs at least 3. Add 3 more.');
  });
  it('chapters.min-length', () => {
    const r = blocking('0:00 Intro\n0:05 Setup\n3:00 Demo');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.min-length']);
    expect(r[0]!.message).toBe('Chapter 1 is 5 seconds long. Each chapter must be at least 10 seconds. Move chapter 2 to 0:10 or later, or remove one of them.');
    expect(r[0]!.location).toEqual({ target: 'chapters', chapter: 1 });
  });
  it('chapters.ascending for an earlier and a duplicate time', () => {
    const r = blocking('0:00 Intro\n2:00 Setup\n1:00 Demo\n3:00 More');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.ascending']);
    expect(r[0]!.message).toBe("Chapter 3 (1:00) is not after chapter 2 (2:00). Times must go up with no repeats. Change chapter 3's time or move it.");
    expect(r[0]!.location).toEqual({ target: 'chapters', chapter: 3 });
    const d = blocking('0:00 Intro\n2:00 Setup\n2:00 Demo');
    expect(d.map((x) => x.ruleId)).toEqual(['chapters.ascending']);
    expect(d[0]!.message).toBe("Chapter 3 (2:00) is not after chapter 2 (2:00). Times must go up with no repeats. Change chapter 3's time or move it.");
  });
  it('chapters.bad-time', () => {
    const r = blocking('0:00 Intro\nSetup\n3:00 Demo');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.bad-time']);
    expect(r[0]!.message).toBe('Chapter 2 does not start with a time like 4:15. Type the start time before the title.');
    expect(r[0]!.location).toEqual({ target: 'chapters', chapter: 2 });
  });
  it('chapters.empty-title for a time-only line', () => {
    const r = blocking('0:00 Intro\n1:00\n3:00 Demo');
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.empty-title']);
    expect(r[0]!.message).toBe('Chapter 2 (1:00) has no title. Type a title after the time, or remove the chapter.');
    expect(blocking('0:00 Intro\n1:00   \n3:00 Demo').map((x) => x.ruleId)).toEqual(['chapters.empty-title']);
  });
  it('chapters.last-before-end fails and is skipped as a note without an end (FR-013a)', () => {
    const r = blocking('0:00 Intro\n1:00 Setup\n9:55 Demo', { ms: 600_000 });
    expect(r.map((x) => x.ruleId)).toEqual(['chapters.last-before-end']);
    expect(r[0]!.message).toBe('Chapter 3 starts at 9:55, 5 seconds before the end (10:00). The last chapter must start at least 10 seconds before the end.');
    const s = validateChapters('0:00 Intro\n1:00 Setup\n9:55 Demo', null);
    expect(s).toEqual([{
      ruleId: 'chapters.last-before-end', status: 'skipped', severity: 'note', location: { target: 'chapters' },
      message: 'The last-chapter check was skipped: plain text has no end time. Enter the video duration to turn it on.',
      fix: null, causedBy: [],
    }]);
  });
  it('parses existing-list forms 00:00, 04:15, 1:02:03', () => {
    expect(validateChapters(edge('chapter-list-story1-s3.txt').trim(), { ms: 4_000_000 })).toEqual([]);
  });
  it('Story 1 scenario 6 fails chapters.min-length for chapter 1', () => {
    const r = blocking(edge('chapter-list-story1-s6.txt').trim(), null);
    expect(r.map((x) => [x.ruleId, x.location.chapter])).toEqual([['chapters.min-length', 1]]);
  });
});
