// Every user-facing message template from contracts/check-catalogue.md, contracts/input-formats.md
// and contracts/output-format.md. Tests assert these exact texts.
import type { CopyEvaluation, CopyTarget } from '../types';

/** Thousands separators, fixed to `,` (never locale-dependent). */
export function thousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ── Title ────────────────────────────────────────────────────────────────
export const titleRequired = (): string =>
  "Enter the video title. It's needed to count hashtags and is required before anything can be copied.";
export const titleMaxLength = (n: number, max: number): string =>
  `The title is ${n} characters; YouTube allows ${max}. Remove ${n - max} characters.`;
export const titleBannedChars = (c: string, pos: number): string =>
  `The title has "${c}" at character ${pos}. YouTube does not allow < or > in titles. Remove it.`;

// ── Chapters ─────────────────────────────────────────────────────────────
export const chaptersFirstAtZero = (t: string): string =>
  `Chapter 1 starts at ${t}. YouTube needs the first chapter at 0:00. Change chapter 1's time to 0:00.`;
export const chaptersMinCount = (n: number, min: number): string =>
  `There are ${n} chapters. YouTube needs at least ${min}. Add ${min - n} more.`;
export const chaptersMinLength = (i: number, s: number, t: string): string =>
  `Chapter ${i} is ${s} seconds long. Each chapter must be at least 10 seconds. Move chapter ${i + 1} to ${t} or later, or remove one of them.`;
export const chaptersAscending = (i: number, t: string, t0: string): string =>
  `Chapter ${i} (${t}) is not after chapter ${i - 1} (${t0}). Times must go up with no repeats. Change chapter ${i}'s time or move it.`;
export const chaptersBadTime = (i: number): string =>
  `Chapter ${i} does not start with a time like 4:15. Type the start time before the title.`;
export const chaptersEmptyTitle = (i: number, t: string): string =>
  `Chapter ${i} (${t}) has no title. Type a title after the time, or remove the chapter.`;
export const chaptersLastBeforeEnd = (i: number, t: string, s: number, end: string): string =>
  `Chapter ${i} starts at ${t}, ${s} seconds before the end (${end}). The last chapter must start at least 10 seconds before the end.`;
export const chaptersLastSkipped = (): string =>
  'The last-chapter check was skipped: plain text has no end time. Enter the video duration to turn it on.';

/** FR-024a attribution suffix. */
export const flaggedChapterAttribution = (k: number, title: string): string =>
  `This happens because chapter ${k} ("${title}") is flagged and left out. Edit or approve chapter ${k} to include it.`;

// ── Blocked chapter states ───────────────────────────────────────────────
export const stateNoTimestamps = (): string =>
  "Chapters can't be made without timestamps. This transcript has none, so no chapters were made.";
export const stateTooShort = (len: string): string =>
  `Chapters need at least 3 sections of 10 seconds, so the video must be at least 30 seconds. This one is ${len}.`;
export const stateTooShortLowerBound = (len: string): string =>
  `Chapters need at least 3 sections of 10 seconds, so the video must be at least 30 seconds. The transcript shows at least ${len}; if the video is longer, enter its duration.`;
export const stateNotEnoughMaterial = (): string =>
  "There isn't enough spoken material to place 3 chapters at least 10 seconds apart.";

// ── Description, text, hashtags ──────────────────────────────────────────
export const descriptionMaxBytes = (b: number, max: number): string =>
  `The description is ${thousands(b)} bytes; YouTube allows ${thousands(max)}. It is ${thousands(b - max)} bytes over. Characters outside basic English take 2–4 bytes each.`;
export const textBannedChars = (block: string, c: string, l: number, pos: number): string =>
  `The ${block} has "${c}" at line ${l}, character ${pos}. YouTube does not allow < or > in descriptions. Remove it or use the fix.`;
export const hashtagsMaxTotal = (n: number, t: number, d: number, max: number): string =>
  `There are ${n} hashtags (${t} in the title, ${d} in the description). When a video has more than ${max}, YouTube ignores all of them. Remove ${n - max}.`;
export const hashtagsNoSpaces = (i: number, text: string): string =>
  `Hashtag ${i} ("${text}") has a space. Hashtags can't contain spaces. Join the words, like #VideoEditing.`;
export const hashtagsShape = (i: number, read: string): string =>
  `YouTube will read hashtag ${i} as "${read}".`;

// ── Grounding ────────────────────────────────────────────────────────────
export const groundingFlagged = (words: readonly string[]): string =>
  `Not found in the cited transcript: ${words.join(', ')}. This line is left out of copies until you edit or approve it.`;
export const groundingNoTitle = (): string =>
  'No title found in this section. This chapter is left out of copies until you edit or approve it.';
export const groundingEditedNote = (words: readonly string[]): string =>
  `Not found in the transcript or your fields: ${words.join(', ')}.`;

// ── Duration ─────────────────────────────────────────────────────────────
export const durationInvalid = (): string => 'Enter the duration like 12:30 or 1:02:03.';
export const durationShort = (d: string, c: string): string =>
  `The duration (${d}) is shorter than the transcript's last cue (${c}). The duration you entered is used.`;

// ── Section notes (FR-010) ───────────────────────────────────────────────
export const noteHookEmpty = (): string =>
  'The hook was left empty because no sentence in the transcript is short enough (200 characters or fewer) and has at least 4 words.';
export const noteSummaryEmpty = (): string =>
  'The summary was left empty because the transcript has fewer than 2 suitable sentences besides the hook.';
export const noteHashtagsEmpty = (): string =>
  'Hashtags were left empty because no word or word pair appears at least twice in the transcript.';
export const noteChaptersExisting = (): string =>
  'These chapters are your existing chapter list, used exactly as written and only checked.';
export const noteLanguageChanged = (): string => 'Regenerate to use the new language.';

// ── Input / parse messages (input-formats.md) ────────────────────────────
const MIB = 2 ** 20;
function mb(bytes: number): string {
  return `${Math.round((bytes / MIB) * 10) / 10} MB`;
}
export const errTooLarge = (actual: number, limit: number): string => {
  const shown = mb(actual) === mb(limit) ? `${thousands(actual)} bytes` : mb(actual);
  return `This transcript is ${shown}; the limit is ${mb(limit)}. Nothing was read.`;
};
export const errUtf16 = (): string => 'This file is saved as UTF-16 text. Save it as UTF-8 and load it again. Nothing was read.';
export const errEmpty = (): string => 'The transcript is empty. Paste a transcript or load a file.';
export const errNotText = (): string => 'This is not a text transcript. Load an SRT, WebVTT or plain-text file.';
export const errBadTimingSrt = (line: number, time: string): string =>
  `line ${line} has the time "${time}", which is not a valid SRT time (expected HH:MM:SS,mmm).`;
export const errBadTimingVtt = (line: number, time: string): string =>
  `line ${line} has the time "${time}", which is not a valid WebVTT time (expected HH:MM:SS.mmm or MM:SS.mmm).`;
export const errNoCues = (format: 'SRT' | 'WebVTT'): string => `the ${format} file has no cues.`;
export const couldNotRead = (reason: string): string => `Could not read the transcript: ${reason}`;

export const languageSuffix = (language: 'en' | 'other'): string =>
  language === 'en' ? ' Transcript language: English.' : ' Transcript language: Other (no word lists).';

// ── Copy confirmation (output-format.md) ─────────────────────────────────
export function flaggedClause(k: number): string {
  if (k === 0) return 'No flagged lines were left out.';
  if (k === 1) return '1 flagged line was left out.';
  return `${k} flagged lines were left out.`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const TARGET_NAMES: Readonly<Record<CopyTarget, string>> = Object.freeze({
  hook: 'hook',
  summary: 'summary',
  chapters: 'chapters',
  hashtags: 'hashtags',
  description: 'full description',
});

export function blockedCopy(target: CopyTarget, attribution: string | null): string {
  const base = `Nothing was copied: the ${TARGET_NAMES[target]} can't be copied — see the messages above.`;
  return attribution ? `${base} ${attribution}` : base;
}

/** FR-024 status text for a copy; the blocked message (with attribution) when blocked or empty. */
export function copyConfirmation(e: CopyEvaluation): string {
  if (e.state !== 'ready') {
    const attributed = e.blocking.find((b) => b.causedBy.length > 0);
    const suffix = attributed ? attributed.message.slice(attributed.message.indexOf('This happens because')) : null;
    return blockedCopy(e.target, suffix && suffix.startsWith('This happens because') ? suffix : null);
  }
  const clause = flaggedClause(e.omittedFlagged);
  switch (e.target) {
    case 'hook': return `Copied the hook (${plural(e.items, 'sentence', 'sentences')}). ${clause}`;
    case 'summary': return `Copied the summary (${plural(e.items, 'line', 'lines')}). ${clause}`;
    case 'chapters': return `Copied ${plural(e.items, 'chapter', 'chapters')}. ${clause}`;
    case 'hashtags': return `Copied ${plural(e.items, 'hashtag', 'hashtags')}. ${clause}`;
    case 'description': return `Copied the full description (${thousands(e.bytes)} bytes). ${clause}`;
  }
}
