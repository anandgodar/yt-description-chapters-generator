import { describe, expect, it } from 'vitest';
import { generateDraft } from '../../../src/lib/generate/index';
import { parseTranscript } from '../../../src/lib/parse/index';
import { parseTimestamp } from '../../../src/lib/parse/timestamp';
import type { VideoDetails } from '../../../src/lib/types';
import { derived, edge, real } from '../../helpers';

const details = (over: Partial<VideoDetails> = {}): VideoDetails =>
  ({ title: 'Test video', durationText: '', durationMs: null, language: 'en', ...over });
function draft(text: string, over: Partial<VideoDetails> = {}) {
  const d = details(over);
  const r = parseTranscript(text, d.language);
  if (!r.ok) throw new Error(r.error.message);
  return generateDraft({ transcript: r.transcript, index: r.index, details: d });
}

/** Trim the real ep01 SRT to the cues that start before 12:00 (never a committed fixture). */
function ep01Under12(): string {
  return real('spec-kit-ep01.srt').replace(/\r/g, '').split(/\n\n+/).filter((b) => {
    const m = /(\d\d):(\d\d):(\d\d),(\d{3}) -->/.exec(b);
    return m && ((+m[1]! * 60 + +m[2]!) * 60 + +m[3]!) < 720;
  }).join('\n\n');
}

describe('chapter generation', () => {
  it('Story 1 scenario 1: 12-minute input → 3–6 chapters, first 0:00, at most one per 2 minutes', () => {
    const d = draft(ep01Under12(), { durationText: '12:00', durationMs: 720_000 });
    expect(d.chaptersState).toEqual({ kind: 'ok' });
    expect(d.chapters.length).toBeGreaterThanOrEqual(3);
    expect(d.chapters.length).toBeLessThanOrEqual(6);
    expect(d.chapters[0]!.timeText).toBe('0:00');
    expect(d.origin).toBe('generated');
    expect(d.chapters.map((c) => c.id)).toEqual(d.chapters.map((_, i) => `ch-${i + 1}`));
  });
  it('cap from known length: max(3, floor(lengthS / 120))', () => {
    const d = draft(real('spec-kit-ep01.srt')); // 21:10 → cap 10
    expect(d.chapters.length).toBeLessThanOrEqual(10);
    expect(d.chapters.length).toBeGreaterThanOrEqual(3);
  });
  it('FR-012: H:MM:SS from one hour on long-64min.srt', () => {
    const d = draft(derived('long-64min.srt'));
    expect(d.chaptersState.kind).toBe('ok');
    for (const c of d.chapters) {
      const ms = parseTimestamp(c.timeText)!;
      expect(c.timeText).toMatch(ms >= 3_600_000 ? /^\d:\d\d:\d\d$/ : /^\d{1,2}:\d\d$/);
    }
    expect(d.chapters.some((c) => parseTimestamp(c.timeText)! >= 3_600_000)).toBe(true);
  });
  it('too-short with the measured length (SRT)', () => {
    const d = draft(edge('short-20s.srt'));
    expect(d.chaptersState).toEqual({
      kind: 'too-short', measuredMs: 20_000,
      message: 'Chapters need at least 3 sections of 10 seconds, so the video must be at least 30 seconds. This one is 0:20.',
    });
    expect(d.chapters).toEqual([]);
  });
  it('too-short plain-text variant asks for the duration', () => {
    const d = draft('0:00 welcome everyone to a short plain text transcript with timestamps on every line\n0:10 a short plain text with times\n0:20 and the end of it all here');
    expect(d.chaptersState).toEqual({
      kind: 'too-short', measuredMs: 20_000,
      message: 'Chapters need at least 3 sections of 10 seconds, so the video must be at least 30 seconds. The transcript shows at least 0:20; if the video is longer, enter its duration.',
    });
  });
  it('not-enough-material', () => {
    const srt = '1\n00:00:00,000 --> 00:00:40,000\nOne single long cue that covers the whole video and nothing else at all.';
    const d = draft(srt);
    expect(d.chaptersState).toEqual({ kind: 'not-enough-material', measuredMs: 40_000,
      message: "There isn't enough spoken material to place 3 chapters at least 10 seconds apart." });
  });
  it('untimed input → no-timestamps', () => {
    const d = draft(derived('ep03-untimed.txt'));
    expect(d.chaptersState).toEqual({ kind: 'no-timestamps',
      message: "Chapters can't be made without timestamps. This transcript has none, so no chapters were made." });
  });
  it('duplicate timestamps never give two chapters the same start', () => {
    const d = draft(edge('duplicate-ts.txt'), { durationText: '2:00', durationMs: 120_000 });
    const times = d.chapters.map((c) => c.timeText);
    expect(new Set(times).size).toBe(times.length);
  });
  it('chapter-list input → existing-list, ok, status user with raw, even for a 20 s list', () => {
    const d = draft(edge('chapter-list-story1-s6.txt'));
    expect(d.origin).toBe('existing-list');
    expect(d.chaptersState).toEqual({ kind: 'ok' });
    expect(d.chapters.map((c) => [c.id, c.raw, c.status, c.timeText, c.title, c.grounding])).toEqual([
      ['ch-1', '0:00 Intro', 'user', '0:00', 'Intro', null],
      ['ch-2', '0:05 Setup', 'user', '0:05', 'Setup', null],
      ['ch-3', '3:00 Demo', 'user', '3:00', 'Demo', null],
    ]);
    const short = draft('0:00 Intro\n0:05 Setup\n0:10 Demo');
    expect(short.chaptersState).toEqual({ kind: 'ok' });
  });
  it('generated chapters cite their section and are grounded', () => {
    const d = draft(real('spec-kit-ep03.srt'));
    for (const c of d.chapters) {
      expect(c.citations.length).toBeGreaterThan(0);
      expect(c.raw).toBeNull();
      if (c.title) { expect(c.status).toBe('generated'); expect(c.grounding?.ok).toBe(true); }
      else expect(c.status).toBe('flagged');
    }
    expect(d.dirty).toBe(false);
    expect(d.hashtagCap).toBe(15);
  });
});
