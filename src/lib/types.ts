// All types are plain, readonly data (data-model.md). No classes, no DOM types.
// Times are integer milliseconds; string offsets are UTF-16 code units.

export type Language = 'en' | 'other';

export type TranscriptFormat = 'srt' | 'vtt' | 'plain-timed' | 'plain-untimed' | 'chapter-list';

export interface Segment {
  readonly index: number;
  readonly inputLine: number;
  readonly startMs: number | null;
  readonly endMs: number | null;
  readonly text: string;
  readonly label: string;
}

export interface ExistingChapterLine {
  readonly raw: string;
  readonly timeText: string;
  readonly titleText: string;
  readonly inputLine: number;
}

export interface Transcript {
  readonly format: TranscriptFormat;
  readonly byteSize: number;
  readonly language: Language;
  readonly direction: 'ltr' | 'rtl';
  readonly punctuated: boolean;
  readonly segments: readonly Segment[];
  readonly endMs: number | null;
  readonly lastStartMs: number | null;
  readonly existingChapters: readonly ExistingChapterLine[] | null;
  readonly notes: readonly string[];
}

export interface VideoDetails {
  readonly title: string;
  readonly durationText: string;
  readonly durationMs: number | null;
  readonly language: Language;
}

/** One word token with its position in the text it came from. */
export interface Token {
  readonly text: string;
  readonly key: string;
  /** UTF-16 offset of the token in its source text. */
  readonly start: number;
  readonly end: number;
}

/** Derived once per parse (R-11). */
export interface TranscriptIndex {
  readonly language: Language;
  /** Word tokens per segment. */
  readonly tokens: readonly (readonly Token[])[];
  /** Content-token keys per segment, in order. */
  readonly contentKeys: readonly (readonly string[])[];
  /** Key set per segment (all word-token keys). */
  readonly segmentKeySets: readonly ReadonlySet<string>[];
  /** Key set of the whole transcript. */
  readonly transcriptKeys: ReadonlySet<string>;
}

export interface ParseSummary {
  readonly format: TranscriptFormat;
  readonly units: number;
  readonly unitLabel: 'cues' | 'lines' | 'chapters' | 'paragraphs';
  readonly knownLengthMs: number | null;
  readonly lengthIsLowerBound: boolean;
  readonly message: string;
}

export type ParseErrorCode = 'too-large' | 'utf16' | 'empty' | 'not-text' | 'bad-timing' | 'no-cues';

export interface ParseError {
  readonly code: ParseErrorCode;
  readonly line: number | null;
  readonly message: string;
}

export type ParseResult =
  | { readonly ok: true; readonly transcript: Transcript; readonly index: TranscriptIndex; readonly summary: ParseSummary }
  | { readonly ok: false; readonly error: ParseError };

export type ItemStatus = 'generated' | 'flagged' | 'approved' | 'edited' | 'user';

export interface GroundingResult {
  readonly scope: 'cited' | 'transcript+typed';
  readonly missing: readonly string[];
  readonly ok: boolean;
}

export interface ChapterItem {
  readonly id: string;
  readonly timeText: string;
  readonly title: string;
  readonly raw: string | null;
  readonly citations: readonly number[];
  readonly status: ItemStatus;
  readonly grounding: GroundingResult | null;
}

export interface LineItem {
  readonly id: string;
  readonly text: string;
  readonly citations: readonly number[];
  readonly sourceText: string | null;
  readonly status: ItemStatus;
  readonly grounding: GroundingResult | null;
}

export interface HashtagItem {
  readonly id: string;
  readonly text: string;
  readonly citations: readonly number[];
  readonly status: ItemStatus;
  readonly grounding: GroundingResult | null;
}

export type ChaptersState =
  | { readonly kind: 'ok' }
  | { readonly kind: 'no-timestamps'; readonly message: string }
  | { readonly kind: 'too-short' | 'not-enough-material'; readonly measuredMs: number; readonly message: string };

export type SectionName = 'hook' | 'summary' | 'chapters' | 'hashtags';

export interface Draft {
  readonly origin: 'generated' | 'existing-list';
  readonly chapters: readonly ChapterItem[];
  readonly chaptersState: ChaptersState;
  readonly hook: readonly LineItem[];
  readonly summary: readonly LineItem[];
  readonly hashtags: readonly HashtagItem[];
  readonly hashtagCap: number;
  readonly sectionNotes: Readonly<Record<SectionName, string | null>>;
  readonly dirty: boolean;
  /** Counter for user-added ids (`u<n>`), never reused after removal. */
  readonly userAdds: number;
}

export type CopyTarget = 'hook' | 'summary' | 'chapters' | 'hashtags' | 'description';

export type RuleId =
  | 'title.required'
  | 'title.max-length'
  | 'title.banned-chars'
  | 'chapters.first-at-zero'
  | 'chapters.min-count'
  | 'chapters.min-length'
  | 'chapters.ascending'
  | 'chapters.bad-time'
  | 'chapters.empty-title'
  | 'chapters.last-before-end'
  | 'description.max-bytes'
  | 'text.banned-chars'
  | 'hashtags.max-total'
  | 'hashtags.no-spaces'
  | 'hashtags.shape'
  | 'grounding.flagged'
  | 'grounding.edited-note'
  | 'duration.invalid'
  | 'duration.short';

/** Which block of the copy text a location refers to. */
export type BlockName = 'hook' | 'summary' | 'chapter title' | 'hashtag';

export interface CheckLocation {
  readonly target: CopyTarget | 'title' | 'duration';
  readonly chapter?: number;
  readonly line?: number;
  readonly char?: number;
  readonly offset?: number;
  readonly bytes?: number;
  readonly count?: number;
  readonly itemId?: string;
  readonly block?: BlockName;
}

export interface FixEdit {
  readonly offset: number;
  readonly length: number;
  readonly insert: string;
}

export interface CheckFix {
  readonly label: string;
  readonly itemId: string;
  /** Offsets are UTF-16 offsets inside the item's text. */
  readonly edits: readonly FixEdit[];
}

export interface CheckResult {
  readonly ruleId: RuleId;
  readonly status: 'pass' | 'fail' | 'skipped';
  readonly severity: 'blocking' | 'note';
  readonly location: CheckLocation;
  readonly message: string;
  readonly fix: CheckFix | null;
  readonly causedBy: readonly string[];
}

export interface CopyEvaluation {
  readonly target: CopyTarget;
  readonly text: string;
  readonly state: 'ready' | 'blocked' | 'empty';
  readonly blocking: readonly CheckResult[];
  readonly notes: readonly CheckResult[];
  readonly omittedFlagged: number;
  readonly bytes: number;
  readonly chars: number;
  /** Number of included items (for the copy confirmation). */
  readonly items: number;
}

/** Maps a span of copy text back to the item it came from. */
export interface ItemSpan {
  readonly itemId: string;
  readonly block: BlockName;
  /** UTF-16 offsets into the copy text. */
  readonly start: number;
  readonly end: number;
  /** Offset inside the copy text where the item's editable text begins. */
  readonly textStart: number;
  /** Human name of the item, e.g. "hook sentence 1", "chapter 2 title". */
  readonly label?: string;
}

/** R-2 unit (sentence or caption phrase). */
export interface Unit {
  readonly index: number;
  readonly text: string;
  readonly citations: readonly number[];
  /** Start time of the segment holding the first word, or null. */
  readonly startMs: number | null;
  /** First cited segment index. */
  readonly firstSegment: number;
  /** Punctuated input only: UTF-16 span in the joined segment stream (see generate/units.ts). */
  readonly streamStart?: number;
  readonly streamEnd?: number;
}

export interface CheckContext {
  readonly transcript: Transcript;
  readonly index: TranscriptIndex;
  readonly details: VideoDetails;
}
