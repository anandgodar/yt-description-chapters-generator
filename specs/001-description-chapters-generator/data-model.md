# Data Model: YouTube Description & Chapters Generator

**Feature**: `001-description-chapters-generator` | **Date**: 2026-11-29 | **Plan**: [plan.md](plan.md)

All types live in `src/lib/types.ts` and are plain, immutable data (no classes, no DOM types).
Times are integer **milliseconds** internally; printed chapter times are whole seconds (R-12).
String offsets are UTF-16 code units. Algorithms referenced as R-n are in [research.md](research.md).

## Entity overview

```text
InputContext ──parse──▶ ParseResult ──(ok)──▶ Transcript ──1:n──▶ Segment
     │                                             │
     │                                     generateDraft()
     ▼                                             ▼
VideoDetails ─────────────────────────────▶ Draft ──▶ ChapterItem[] ─cites─▶ Segment[]
                                              │──▶ LineItem[] (hook, summary) ─cites─▶ Segment[]
                                              └──▶ HashtagItem[] ─cites─▶ Segment[]
Draft + Transcript + VideoDetails ──evaluateCopyTargets()──▶ CopyEvaluation ──▶ CheckResult[]
```

## Transcript

| Field | Type | Notes |
|---|---|---|
| `format` | `'srt' \| 'vtt' \| 'plain-timed' \| 'plain-untimed' \| 'chapter-list'` | Detected (R-7); user never chooses. |
| `byteSize` | `number` | UTF-8 bytes of the input as given. |
| `language` | `'en' \| 'other'` | Copied from `VideoDetails.language` at parse time; never detected (FR-007b). `'en'` applies the English word lists; `'other'` applies none (every word is a content word, only digits are numbers, no filler removed). |
| `direction` | `'ltr' \| 'rtl'` | First strong character; display also uses `dir="auto"`. |
| `punctuated` | `boolean` | ≥ 1 terminator per 50 words (R-2). |
| `segments` | `Segment[]` | Sorted by start, stable by input order. Empty for `chapter-list`. |
| `endMs` | `number \| null` | SRT/VTT: max cue end. Plain text: `null`. |
| `lastStartMs` | `number \| null` | Last timestamp seen; lower bound for plain text (R-6). |
| `existingChapters` | `ExistingChapterLine[] \| null` | Only for `chapter-list`. |
| `notes` | `string[]` | e.g. "3 lines out of time order", "rolling captions de-duplicated". |

**Validation**: input > 5 MB → `ParseError{code:'too-large', limit, actual}` before decoding;
UTF-16 file bytes → `ParseError{code:'utf16'}` ("save it as UTF-8") before decoding (R-7);
empty, binary or malformed → `ParseError` with `line` when known. No partial `Transcript` is ever
returned.

## Segment

| Field | Type | Notes |
|---|---|---|
| `index` | `number` | Position after sorting (0-based); stable id for citations. |
| `inputLine` | `number` | 1-based line in the input where it starts (for "line N" and errors). |
| `startMs` | `number \| null` | `null` for untimed text and plain-text preamble. |
| `endMs` | `number \| null` | Cue end; plain text: next segment's start or `null`. |
| `text` | `string` | Tags stripped, entities decoded, line breaks joined with single spaces. |
| `label` | `string` | Human citation label: `4:15–4:32`, `line 12`, `paragraph 3`. |

Derived once per parse (not stored on the segment, but cached in `TranscriptIndex`): word tokens,
comparison keys, content-token keys, the per-segment key set, and the whole-transcript key set used
by the grounding check (R-11).

## ExistingChapterLine (chapter-list input only)

| Field | Type | Notes |
|---|---|---|
| `raw` | `string` | The line exactly as written (trailing whitespace/CR removed). |
| `timeText` | `string` | e.g. `00:00`, `04:15`, `1:02:03` — never reformatted (FR-012). |
| `titleText` | `string` | Text after the timestamp and separating whitespace. |
| `inputLine` | `number` | 1-based. |

## VideoDetails (user-typed)

| Field | Type | Validation |
|---|---|---|
| `title` | `string` | Required; ≤ 100 UTF-16 code units (R-4); no `<` `>` (FR-016a). Hashtags in it count toward 60 (R-5). |
| `durationText` | `string` | Optional; plain-text `TS` forms (R-7). Invalid → field error, treated as not entered. |
| `durationMs` | `number \| null` | Parsed from `durationText`. Note shown if shorter than the transcript's last cue. |
| `language` | `'en' \| 'other'` | Required; default `'en'` (FR-007b). Changing it does not change an existing draft; it applies on the next Generate/Regenerate. |

## Draft

| Field | Type | Notes |
|---|---|---|
| `origin` | `'generated' \| 'existing-list'` | Existing lists are never regenerated (FR-006c). |
| `chapters` | `ChapterItem[]` | |
| `chaptersState` | `{ kind: 'ok' } \| { kind: 'no-timestamps'; message } \| { kind: 'too-short' \| 'not-enough-material'; measuredMs; message }` | Discriminated union; the blocked states carry `measuredMs` and the catalogue message. `too-short` and `not-enough-material` occur **only when `origin === 'generated'`** (R-6). An `existing-list` draft is always `'ok'`: its lines are kept and shown as written, and any rule failure (e.g. a 20-second video's list failing `chapters.min-length`) is reported by the validators and blocks through the matrix. |
| `hook` | `LineItem[]` | 0–2 items. Hook lines can be edited but not added or removed (FR-020). |
| `summary` | `LineItem[]` | 0 or 2–5 items as generated; user may add/remove freely. |
| `hashtags` | `HashtagItem[]` | 3 by default; generation limit `min(cap, 60 − titleHashtags)`. |
| `hashtagCap` | `number` | Default 15 (rules); user may raise it to at most `60 − (hashtags in the title + hashtags in the hook and summary text)` (R-5 token rule), so title plus output never passes 60. |
| `sectionNotes` | `Record<'hook'\|'summary'\|'chapters'\|'hashtags', string \| null>` | FR-010 "left empty because…". |
| `dirty` | `boolean` | True after any edit, approve, add or remove; drives the regenerate warning (FR-025). |

## ChapterItem

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Deterministic: `ch-<n>` at generation; `ch-u<n>` for user-added (`u<n>` counts additions in the draft, never reused after removal). |
| `timeText` | `string` | Generated: `M:SS` / `H:MM:SS`. Existing/edited: as typed. |
| `title` | `string` | May be empty only for a generated chapter flagged "no title found" (R-3b). An empty or whitespace-only title in any **included** chapter (approved, edited, user-added) fails `chapters.empty-title` and blocks chapters + description; it is never silently dropped. |
| `raw` | `string \| null` | Existing-list line, used verbatim while unedited. |
| `citations` | `number[]` | Segment indexes the chapter covers (empty for existing/user-added). |
| `status` | `ItemStatus` | See state machine. Existing-list chapters start as `user`. |
| `grounding` | `GroundingResult \| null` | Generated items: computed at generation. Edited: note only. |

## LineItem (hook sentence or summary line)

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Generated: `hook-<n>`, `sum-<n>`; user-added summary line: `sum-u<n>`. There is no user-added hook id (hook lines cannot be added). `<n>` is 1-based; `u<n>` counts additions in the draft, never reused after removal. |
| `text` | `string` | Generated: exact unit text after filler removal (R-3). |
| `citations` | `number[]` | Segments the unit overlaps (FR-009). |
| `sourceText` | `string \| null` | The unit before filler removal (shown in the source viewer). |
| `status` | `ItemStatus` | |
| `grounding` | `GroundingResult \| null` | |

## HashtagItem

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | `tag-<n>` at generation; `tag-u<n>` for user-added (never reused after removal). |
| `text` | `string` | Includes `#`. |
| `citations` | `number[]` | Segment(s) of first occurrence. |
| `status` | `ItemStatus` | |
| `grounding` | `GroundingResult \| null` | Run-concatenation rule (R-11). |

## ItemStatus — state transitions

```text
                 grounding passes
  (generate) ─────────────────────▶ generated ──edit──▶ edited ◀──edit── edited
       │                               │                  ▲
       │ grounding fails               │approve           │edit
       ▼                               ▼                  │
    flagged ──────approve──────▶ approved ─────edit───────┘
       │
       └──────edit──────▶ edited

  (user adds chapter, summary line or hashtag / existing chapter list) ──▶ user ──edit──▶ user
```

| Status | Included in copies? | Checked how? |
|---|---|---|
| `generated` | Yes | Grounded at generation (FR-018). |
| `flagged` | **No** (left out; counted in copy confirmation, FR-024) | Label names missing words. |
| `approved` | Yes | Not re-checked for grounding (constitution II). Still validated by every YouTube rule; an approved chapter with an empty title fails `chapters.empty-title`. |
| `edited` | Yes | Re-checked after every edit vs transcript + typed fields; note only (FR-018a). Editing a chapter title to empty fails `chapters.empty-title` (blocking). |
| `user` | Yes | Added or existing-list item: creator's text; added lines get the FR-018a note, existing-list chapters get none (constitution II). |

Regenerate (only after confirmation when `dirty`) replaces the whole draft; an `existing-list`
draft has no regenerate action.

## GroundingResult

| Field | Type | Notes |
|---|---|---|
| `scope` | `'cited' \| 'transcript+typed'` | Generated vs edited (R-11). |
| `missing` | `string[]` | Words/numbers not found, as written in the line, in order, de-duplicated. |
| `ok` | `boolean` | `missing.length === 0` (and, for chapter titles, title non-empty). |

## CheckResult

| Field | Type | Notes |
|---|---|---|
| `ruleId` | `RuleId` | e.g. `chapters.first-at-zero` — full list in [contracts/check-catalogue.md](contracts/check-catalogue.md). |
| `status` | `'pass' \| 'fail' \| 'skipped'` | `skipped` only for `chapters.last-before-end` (FR-013a). |
| `severity` | `'blocking' \| 'note'` | Notes never change readiness. |
| `location` | `{ target, chapter?, line?, char?, offset?, bytes?, count? }` | Chapter numbers 1-based; `char` in graphemes, `offset` in UTF-16 (R-4). |
| `message` | `string` | Plain language: rule, where, how to fix (FR-017). |
| `fix` | `{ label, itemId, edits: { offset, length, insert }[] } \| null` | Only the `<`/`>` one-click fix (`<`→`‹`, `>`→`›`); applied by `applyFix()` only when the user chooses it. |
| `causedBy` | `string[]` | Ids of left-out flagged chapters (FR-024a attribution). |

## CopyEvaluation (per copy target)

| Field | Type | Notes |
|---|---|---|
| `target` | `'hook' \| 'summary' \| 'chapters' \| 'hashtags' \| 'description'` | Five targets (FR-023). |
| `text` | `string` | Exact clipboard text, flagged lines left out ([contracts/output-format.md](contracts/output-format.md)). |
| `state` | `'ready' \| 'blocked' \| 'empty'` | `blocked` ⇒ copy writes nothing. |
| `blocking` | `CheckResult[]` | Failures that block this target per the FR-019a matrix: text-level validators on `text`, plus item-level validators (`hashtags.no-spaces`) on the included items `text` was built from. |
| `notes` | `CheckResult[]` | Skipped check, edited-line notes, hashtag notes. |
| `omittedFlagged` | `number` | Shown in the copy confirmation. |
| `bytes` / `chars` | `number` | UTF-8 bytes and UTF-16 chars of `text` (shown for description). |
