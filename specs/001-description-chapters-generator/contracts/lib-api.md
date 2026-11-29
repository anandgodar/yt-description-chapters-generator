# Contract: `src/lib` public API

The UI imports only from `src/lib/index.ts`. Every function is pure (no DOM, no network, no
globals, no `Date`, no randomness) and synchronous. Types are defined in
[../data-model.md](../data-model.md).

```ts
// ── Input ───────────────────────────────────────────────────────────────
export function utf8ByteLength(text: string): number;
export function checkInputSize(byteLength: number): ParseError | null;     // FR-003
export function checkFileEncoding(head: Uint8Array): ParseError | null;    // R-7: UTF-16 BOM or ≥40% 0x00 in first 512 bytes → 'utf16'

export function parseTranscript(text: string, language: 'en' | 'other'): ParseResult; // FR-002, FR-004, FR-007b
export type ParseResult =
  | { ok: true; transcript: Transcript; index: TranscriptIndex; summary: ParseSummary }
  | { ok: false; error: ParseError };
export interface ParseSummary { format: Transcript['format']; units: number;  // cues or lines
  unitLabel: 'cues' | 'lines' | 'chapters'; knownLengthMs: number | null; lengthIsLowerBound: boolean;
  message: string; }                                                         // "Read as SRT: 330 cues, 21:10 long."
export interface ParseError { code: 'too-large' | 'utf16' | 'empty' | 'not-text' | 'bad-timing' | 'no-cues';
  line: number | null; message: string; }

export function parseDuration(text: string): { ms: number } | { error: string } | null; // null = empty

// ── Generation (deterministic) ──────────────────────────────────────────
export function generateDraft(input: {
  transcript: Transcript; index: TranscriptIndex; details: VideoDetails;
}): Draft;                                            // FR-006 … FR-012, R-1 … R-3

// Lower-level, exported for tests and benchmarks:
export function segmentTopics(index: TranscriptIndex, opts: { capChapters: number;
  knownLengthMs: number }): number[];                 // accepted gap segment indexes, R-1
export function buildUnits(transcript: Transcript, index: TranscriptIndex): Unit[]; // R-2
export function removeFillers(text: string, language: 'en' | 'other'): string;  // FR-007a/b; 'other' returns text unchanged (whitespace collapsed)

// ── Editing (pure reducers; return a new Draft, set dirty = true) ───────
export function editItem(draft: Draft, id: string, patch: { text?: string; timeText?: string; title?: string }, ctx: CheckContext): Draft;
export function approveItem(draft: Draft, id: string): Draft;
export function addItem(draft: Draft, kind: 'chapter' | 'summary' | 'hashtag', afterId: string | null): Draft; // no hook adds (FR-020)
export function removeItem(draft: Draft, id: string): Draft;                 // hook items cannot be removed (FR-020)
export function setHashtagCap(draft: Draft, n: number, ctx: CheckContext): Draft;
  // clamped to 60 − (hashtags in title + hashtags in hook and summary text), R-5; data-model Draft.hashtagCap
export function applyFix(draft: Draft, fix: NonNullable<CheckResult['fix']>): Draft;   // FR-015

// ── Checking ────────────────────────────────────────────────────────────
export interface CheckContext { transcript: Transcript; index: TranscriptIndex; details: VideoDetails; }
export function checkGrounding(text: string, sourceKeys: ReadonlySet<string>, language: 'en' | 'other'): GroundingResult;
  // 'en': English stopwords skipped, number words checked as numbers; 'other': every word checked
export function evaluateCopyTargets(draft: Draft, ctx: CheckContext): Record<CopyTarget, CopyEvaluation>;
// Named validators (each pure, each returns CheckResult[]; see check-catalogue.md):
export function validateTitle(title: string): CheckResult[];
export function validateChapters(chapterText: string, end: { ms: number } | null): CheckResult[]; // incl. chapters.empty-title
export function validateDescriptionBytes(text: string): CheckResult[];
export function validateBannedChars(text: string, target: CopyTarget, itemMap: ItemSpan[]): CheckResult[];
export function validateHashtagTotal(title: string, descriptionText: string): CheckResult[];
export function validateHashtagItems(items: readonly HashtagItem[]): CheckResult[]; // item-level: no-spaces, shape
export function copyConfirmation(e: CopyEvaluation): string;  // FR-024 status text, output-format.md "Copy confirmation"

// ── Formatting ──────────────────────────────────────────────────────────
export function formatTimestamp(ms: number): string;  // floor to s; M:SS / H:MM:SS (FR-012)
export function parseTimestamp(text: string): number | null; // all accepted forms → ms

// ── Rules ───────────────────────────────────────────────────────────────
export { RULES } from './rules';                      // R-16
```

## Guarantees (tested)

1. **Determinism (per engine)**: `generateDraft` called twice on equal inputs in the same engine
   returns deep-equal drafts. Identical output across engines is not promised, because
   `Math.log`/`Math.sqrt` are implementation-approximated (research, "Score comparison"); hashtag
   ranking uses integer comparisons only and is identical everywhere.
2. **Extractive**: every generated `LineItem.text` equals `removeFillers(unit.text)` for a unit
   built from its cited segments; every generated chapter title is a substring of the cited
   segments' joined text (whitespace collapsed); every generated hashtag passes R-11.
3. **Copy = check**: `evaluateCopyTargets(...)[t].state === 'ready'` ⇔ (a) every *text-level*
   validator (`validateTitle` on the title; `validateChapters`, `validateDescriptionBytes`,
   `validateBannedChars`, `validateHashtagTotal` on `evaluateCopyTargets(...)[t].text` and, for the
   hashtag total, the description text) yields no blocking failure for `t`, **and** (b) for the
   hashtags and description targets, `validateHashtagItems` run **per item** on exactly the hashtag
   items included in that text yields no blocking failure. `hashtags.no-spaces` cannot be checked
   on the joined text, because items are joined with spaces and a space inside an item is
   indistinguishable from the separator.
4. **No partial parse**: `parseTranscript` returns either a full transcript or an error.
5. **Purity**: no file under `src/lib` references `document`, `window`, `navigator`, `fetch`,
   `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage`, `indexedDB`, `Date` or
   `Math.random` (enforced by `tests/unit/purity.test.ts`).
