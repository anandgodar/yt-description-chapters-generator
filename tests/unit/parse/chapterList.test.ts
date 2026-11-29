import { describe, expect, it } from 'vitest';
import { parseTranscript } from '../../../src/lib/parse/index';
import { edge } from '../../helpers';

describe('existing chapter list (FR-006c)', () => {
  it('Story 1 scenario 3 kept exactly as written', () => {
    const r = parseTranscript(edge('chapter-list-story1-s3.txt'), 'en');
    if (!r.ok) throw new Error(r.error.message);
    expect(r.transcript.format).toBe('chapter-list');
    expect(r.transcript.segments).toEqual([]);
    expect(r.transcript.existingChapters).toEqual([
      { raw: '00:00 Intro', timeText: '00:00', titleText: 'Intro', inputLine: 1 },
      { raw: '04:15 Setup', timeText: '04:15', titleText: 'Setup', inputLine: 2 },
      { raw: '1:02:03 Wrap up', timeText: '1:02:03', titleText: 'Wrap up', inputLine: 3 },
    ]);
    expect(r.summary.message).toBe('Read as an existing chapter list: 3 chapters. They are used exactly as written and only checked. Transcript language: English.');
  });
  it('Story 1 scenario 6 also kept', () => {
    const r = parseTranscript(edge('chapter-list-story1-s6.txt'), 'en');
    if (!r.ok) throw new Error(r.error.message);
    expect(r.transcript.existingChapters!.map((c) => c.raw)).toEqual(['0:00 Intro', '0:05 Setup', '3:00 Demo']);
  });
  it('raw keeps inner spacing but drops trailing whitespace; brackets kept', () => {
    const r = parseTranscript('[0:00]  Intro  \r\n1:00 Next part\n2:00 End', 'other');
    if (!r.ok) throw new Error(r.error.message);
    expect(r.transcript.existingChapters![0]).toEqual({ raw: '[0:00]  Intro', timeText: '[0:00]', titleText: 'Intro', inputLine: 1 });
    expect(r.summary.message.endsWith(' Transcript language: Other (no word lists).')).toBe(true);
  });
});
