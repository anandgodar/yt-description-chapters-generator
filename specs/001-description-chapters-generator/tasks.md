---

description: "Task list for the YouTube Description & Chapters Generator"
---

# Tasks: YouTube Description & Chapters Generator

**Input**: Design documents from `/specs/001-description-chapters-generator/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

> **Never weaken, delete or loosen a test to make it pass; if an expectation is wrong, fix the
> expectation with a written reason in the task note.**

**Implement rules (apply to `/speckit-implement` and anyone running these tasks)**:

- **Owner-only tasks** are tagged **[OWNER]** (T116's reference-machine run, T117, T119). Implement
  stops after the last non-owner task, lists the [OWNER] tasks as outstanding, and never writes
  results, dates or "pass" for a check it did not run to `docs/validation.md` (it may create the
  file with empty, clearly marked "not yet run — owner" sections).
- **The constitution is never edited by implement.** No task may modify
  `.specify/memory/constitution.md` or `.specify/memory/constitution-v1.2.0-proposed.md`.

**Constitution status**: the approved constitution is **v1.1.0**. The v1.2.0 amendment to
Principle V (labelled synthetic fixtures allowed for languages/scripts the creator does not publish
in) is saved as `.specify/memory/constitution-v1.2.0-proposed.md` and is **pending owner approval**.
References to "v1.2.0" below mean that proposed amendment.

**Tests**: REQUIRED. Constitution Principle V (approved v1.1.0; unchanged in proposed v1.2.0) and the plan's implementation order require
parser, validator and grounding tests and fixtures before implementation and before any UI
polish. Every test task below is written first and MUST fail before the matching implementation
task starts. Validator tests assert the exact message text from
[contracts/check-catalogue.md](contracts/check-catalogue.md).

**Organization**: Tasks are grouped by user story (spec.md priorities P1 → P3) so each story is an
independently testable increment. US2 and US3 build on US1, as the spec states.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2, US3 (user-story phases only)
- **[OWNER]**: only the project owner can do this (real hardware, VoiceOver, a live YouTube account); implement does not run it or record results for it
- Paths are from the repository root (single project, plan.md "Project Structure")
- `R-n` = a decision in [research.md](research.md); field citations use
  `data-model.md` `Entity.field`; constraints are not restated unless a task narrows them

## Path Conventions

- Pure logic: `src/lib/` (no DOM, network, storage, `Date`, `Math.random`)
- UI: `src/ui/`; browser APIs only in `src/ui/platform/`
- Tests: `tests/unit/`, `tests/fixtures-suite/`, `tests/bench/`, `tests/e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffold the static Vite + React + TypeScript project described in plan.md.

- [X] T001 Create the directory skeleton from plan.md "Project Structure": `src/lib/{text/lang,parse,generate,ground,validate,copy,edit}`, `src/ui/{components,platform}`, `src/sw`, `scripts`, `tests/{fixtures/transcripts/derived,fixtures/edge,unit,fixtures-suite,bench,e2e}` (leave the two real files in `tests/fixtures/transcripts/` untouched)
- [X] T002 Create `package.json` (`"type": "module"`, `engines.node` 24) with exact pinned versions (R-8): runtime `react`, `react-dom` (19.x) only; dev `vite`, `@vitejs/plugin-react`, `typescript` (5.x), `vitest`, `@playwright/test`, `@axe-core/playwright`, `@types/react`, `@types/react-dom`, plus `tsx` for running `scripts/*.ts`; scripts `dev`, `build`, `preview`, `typecheck` (`tsc --noEmit`), `test`, `test:fixtures`, `bench`, `e2e`, `fixtures`, `release-check`; run `npm install` to produce `package-lock.json`, then `npx playwright install chromium` (one-time browser download needed by T005/T113, quickstart.md "Prerequisites")
- [X] T003 [P] Create `tsconfig.json`: `strict: true`, `target`/`lib` ES2022 + DOM, `jsx: react-jsx`, `moduleResolution: bundler`, `noEmit`, include `src`, `tests`, `scripts`, `vite.config.ts`, `playwright.config.ts`
- [X] T004 [P] Create `vite.config.ts` with `@vitejs/plugin-react`, `build.target: 'es2022'`, and a Vitest `test` block: `npm test` includes only `tests/unit/**`, `npm run test:fixtures` only `tests/fixtures-suite/**`, `npm run bench` only `tests/bench/**` (environment `node`); leave a marked spot for the CSP and service-worker plugins added in T111
- [X] T005 [P] Create `playwright.config.ts`: `testDir: tests/e2e`, Chromium project only, `webServer` = `npm run build && npm run preview` on port 4173, clipboard-read/write permissions granted
- [X] T006 [P] Create `index.html` (`<html lang="en">`, `<div id="root">`, `<script type="module" src="/src/ui/main.tsx">`, no external fonts/scripts/links) and a placeholder `src/ui/main.tsx` that renders an empty `App`
- [X] T007 [P] Extend `.gitignore` with `node_modules/`, `dist/`, `test-results/`, `playwright-report/`, `coverage/`

**Checkpoint**: `npm run typecheck`, `npm test` (no tests yet) and `npm run build` succeed, and `npx playwright install chromium` has completed.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, rules module, text utilities, fixtures (including blocking FX-1), parsers,
grounding and R-2 units. Every story needs these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete. Per constitution V,
parser and grounding tests and fixtures are here, ahead of all UI work.

### Types and rules

- [X] T008 Define every type in `src/lib/types.ts` as plain readonly data per `data-model.md`: Transcript.format, Transcript.byteSize, Transcript.language, Transcript.direction, Transcript.punctuated, Transcript.segments, Transcript.endMs, Transcript.lastStartMs, Transcript.existingChapters, Transcript.notes; Segment.index, Segment.inputLine, Segment.startMs, Segment.endMs, Segment.text, Segment.label; ExistingChapterLine.raw, ExistingChapterLine.timeText, ExistingChapterLine.titleText, ExistingChapterLine.inputLine; VideoDetails.title, VideoDetails.durationText, VideoDetails.durationMs, VideoDetails.language; Draft.origin, Draft.chapters, Draft.chaptersState, Draft.hook, Draft.summary, Draft.hashtags, Draft.hashtagCap, Draft.sectionNotes, Draft.dirty; ChapterItem.id, ChapterItem.timeText, ChapterItem.title, ChapterItem.raw, ChapterItem.citations, ChapterItem.status, ChapterItem.grounding; LineItem.id, LineItem.text, LineItem.citations, LineItem.sourceText, LineItem.status, LineItem.grounding; HashtagItem.id, HashtagItem.text, HashtagItem.citations, HashtagItem.status, HashtagItem.grounding; ItemStatus; GroundingResult.scope, GroundingResult.missing, GroundingResult.ok; CheckResult.ruleId, CheckResult.status, CheckResult.severity, CheckResult.location, CheckResult.message, CheckResult.fix, CheckResult.causedBy; CopyEvaluation.target, CopyEvaluation.text, CopyEvaluation.state, CopyEvaluation.blocking, CopyEvaluation.notes, CopyEvaluation.omittedFlagged, CopyEvaluation.bytes, CopyEvaluation.chars. Also `ParseResult`, `ParseSummary`, `ParseError`, `CheckContext`, `CopyTarget`, `RuleId` (every id in check-catalogue.md), `ItemSpan`, `Unit`, `TranscriptIndex` from [contracts/lib-api.md](contracts/lib-api.md). `data-model.md` Draft.chaptersState is the discriminated union given there (`kind` plus `measuredMs`/`message` on blocked states); `data-model.md` Transcript.language and VideoDetails.language are `'en' | 'other'`
- [X] T009 Create `src/lib/rules.ts` (R-16): a frozen object of `{ id, value, kind: 'youtube-rule' | 'app-policy', source, lastChecked }` copied exactly from the constitution's constants table (values, URLs, `TODO(YOUTUBE_HELP_CHECK)` markers, including the title rule and the R-4 character-unit note) plus the app policies: 5 MB input (5 × 1024 × 1024), 200-character line, 3 default hashtags, default hashtag cap 15, chapter cap `max(3, floor(lengthS / 120))`, 30 s minimum = 3 × 10 s
- [X] T010 [P] Write `tests/unit/rules.test.ts`: every `youtube-rule` has a source URL; every `lastChecked` is an ISO date or `TODO(YOUTUBE_HELP_CHECK)`; scan `src/lib/**` except `rules.ts` and fail on the literals `5000`, `5_000`, `1024 * 1024` (R-16)
- [X] T011 [P] Write `scripts/release-check.ts` (run via `npm run release-check`): exit 1 listing each rule id whose `lastChecked` is still `TODO(YOUTUBE_HELP_CHECK)` in `src/lib/rules.ts`; exit 0 otherwise

### Text utilities (tests first)

- [X] T012 [P] Write `tests/unit/text/en.test.ts`: read plan.md, extract the six fenced lists under "English word lists" (stopword groups A, B, C, filler-removal words, filler-removal phrases, abbreviations), and assert the exported arrays from `src/lib/text/lang/en.ts` equal them when sorted (A has 250 entries)
- [X] T013 [P] Write `tests/unit/text/normalize-tokenize.test.ts`: BOM strip, CRLF/CR → LF, NFC; comparison key rules (`don’t` = `don't`; pinned consequences `STRASSE`→`strasse` ≠ `straße`, `İ`→`i̇` ≠ `i`, `ΟΔΟΣ`→`οδος`); word tokens via `Intl.Segmenter('en')` `isWordLike` keep `i'll`, `re-check`; Japanese sample splits into the token list `Intl.Segmenter('ja')` gives (expectation recorded from Intl.Segmenter, not hand-checked); number detection (`3.5`, `1,000`, and `twenty` only for `'en'`); content-token rule for `'en'` (stopword groups A/B/C excluded, digit numbers included) and for `'other'` (every word token is a content token, `in`/`me`/`twenty` included, FR-007b) — *Note: ICU splits `re-check` at the hyphen, so `wordTokens` joins word-like segments separated by exactly one hyphen with no spaces, matching the shared definition; the test was not changed.*
- [X] T014 [P] Write `tests/unit/text/count.test.ts`: `utf8ByteLength` equals `new TextEncoder().encode(s).length` for ASCII, Latin-1, CJK, Arabic, emoji + ZWJ sequences, lone surrogates; `charCount` = UTF-16 code units (R-4); grapheme position helper converts a UTF-16 offset to 1-based line/character in grapheme clusters
- [X] T015 [P] Create `src/lib/text/lang/en.ts` exporting `STOPWORDS_A`, `STOPWORDS_B`, `NUMBER_WORDS`, `FILLER_WORDS`, `FILLER_PHRASES` (`you know`), `ABBREVIATIONS` exactly as in plan.md "English word lists", plus a combined `STOPWORDS` set
- [X] T016 Implement `src/lib/text/normalize.ts` (input normalisation and `comparisonKey`) and `src/lib/text/tokenize.ts` (word tokens with UTF-16 offsets, `isNumber(key, language)`, `isStopword(key, language)`, `isContentToken(key, language)`; `'other'` uses no list) per research "Shared definitions" so T013 passes
- [X] T017 [P] Implement `src/lib/text/count.ts`: allocation-free `utf8ByteLength` code-point walk, `charCount`, `graphemePosition(text, offset)` → `{ line, char }` (R-4) so T014 passes

### Timestamps (tests first)

- [X] T018 [P] Write `tests/unit/parse/timestamp.test.ts`: `parseTimestamp` for every form in [contracts/input-formats.md](contracts/input-formats.md) "Timestamps" (SRT comma/dot, VTT with/without hours, plain `M:SS`, `MM:SS`, `H:MM:SS`, `HH:MM:SS`, `[12:30]`), rejects minutes/seconds > 59; `formatTimestamp` floors to seconds and prints `M:SS` < 3,600 s, `H:MM:SS` from 3,600 s (R-12, FR-012); `parseDuration` returns `null` for empty, `{ error }` with the `duration.invalid` message for bad text — *Note: a rejection case `60:00:00` that the implementer added while writing this test was removed before implementation: hours are not capped by the grammar, so `60:00:00` is a valid H:MM:SS; `60:00` (minutes > 59) is used instead.*
- [X] T019 Implement `src/lib/parse/timestamp.ts` (`parseTimestamp`, `formatTimestamp`, `parseDuration`) so T018 passes; `parseDuration` produces the value for `data-model.md` VideoDetails.durationMs from VideoDetails.durationText

### Purity and messages

- [X] T020 [P] Write `tests/unit/purity.test.ts`: scan every file under `src/lib/` for `document`, `window`, `navigator`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, URL `import(`, `localStorage`, `sessionStorage`, `indexedDB`, `Date`, `Math.random` (lib-api guarantee 5, R-10); scan all of `src/` for `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie` (FR-028)
- [X] T021 Create `src/lib/validate/messages.ts`: one function per message template in [contracts/check-catalogue.md](contracts/check-catalogue.md) (rule messages, notes, labels, blocked chapter states, the FR-024a attribution suffix) plus `copyConfirmation(evaluation)` building the five copy confirmations and the blocked-copy message with the flagged clause from [contracts/output-format.md](contracts/output-format.md) "Copy confirmation" (FR-024) with `{…}` placeholders as typed parameters; numbers printed with thousands separators where the catalogue shows them (`5,000`)
- [X] T022 [P] Write `tests/unit/validate/title.test.ts`: pass case; `title.required` (empty, whitespace only), `title.max-length` at 101 UTF-16 units including an emoji title, `title.banned-chars` for `<` and `>` with grapheme position — asserting exact catalogue messages and `CheckResult.location`
- [X] T023 Implement `validateTitle` in `src/lib/validate/title.ts` (FR-016a, R-4) using `rules.ts` and `messages.ts` so T022 passes; cite `data-model.md` VideoDetails.title and CheckResult.ruleId, CheckResult.status, CheckResult.severity, CheckResult.location, CheckResult.message

### Fixtures (FX-1 is blocking)

- [X] T024 Create `tests/fixtures/README.md`: provenance table for every fixture (the two real episodes with owner permission, each derived file with its source and transformation from R-15, each edge file, each FX-1 file with author, method and the word `synthetic` where it applies). Each FX-1 entry MUST say it is "pending the v1.2.0 amendment" (approved constitution v1.1.0 Principle V asks for real fixtures; these synthetic files are a stop-gap until the owner approves v1.2.0 or supplies real transcripts). The `synthetic-ja-01.tokens.json` entry MUST state honestly how its expectations were made: generated with `Intl.Segmenter('ja', { granularity: 'word' })` (`isWordLike`) on Node 24's ICU, **not** checked by hand, so the suite only proves the app's tokenizer agrees with `Intl.Segmenter`, not that the splits are linguistically right; and it is marked **[OWNER] spot-check pending: 5 cues** (owner or a Japanese reader checks the token lists of 5 named cues and records the result and date in the README)
- [X] T025 Write `scripts/derive-fixtures.ts` (`npm run fixtures`): deterministically write the 10 derived fixtures listed in R-15 into `tests/fixtures/transcripts/derived/` (`ep01-hourless.vtt`, `ep03-styled.vtt`, `ep03-bom-crlf.srt`, `ep01-no-numbers.srt`, `ep03-overlap.srt`, `ep01-youtube-copy.txt`, `ep03-inline.txt`, `ep03-untimed.txt`, `long-64min.srt` = ep01+ep03+ep01 time-shifted past 1 hour, `rolling-ep01.vtt`), each with a header/NOTE naming source and transformation where the format allows; also write `derived/manifest.json` with expected cue count and first/last cue start/end ms per file (computed from the real source times, not by the app's parser); run it and commit the outputs; a second run must produce no git diff
- [X] T026 [P] Write hand-made edge fixtures in `tests/fixtures/edge/`: `chapter-list-story1-s3.txt` (`00:00 Intro` / `04:15 Setup` / `1:02:03 Wrap up`), `chapter-list-story1-s6.txt` (`0:00 Intro` / `0:05 Setup` / `3:00 Demo`), `short-20s.srt` (< 30 s), `bad-timing.srt` (line 57-style invalid `00:01:6,000`), `empty.txt`, `binary.bin`, `utf16le-bom.srt`, `utf16-nobom.srt`, `duplicate-ts.txt` (plain text with repeated timestamps), `no-terminators.srt`, `abbrev-decimal.txt` (`Dr. Smith paid 3.5 dollars.`); the > 5 MB input is generated inside the test at run time, never committed
- [X] T027 **FX-1 (BLOCKING, plan.md / R-15)**: add `tests/fixtures/transcripts/synthetic-ja-01.srt` (Japanese, no spaces between words, timed, ≥ 2 minutes, ≥ 40 cues, punctuated with `。`), `tests/fixtures/transcripts/synthetic-ar-01.srt` (Arabic RTL, timed, ≥ 2 minutes, ≥ 40 cues, punctuated with `؟` and `.`, containing no `<` or `>`), and `tests/fixtures/transcripts/synthetic-ar-01-untimed.txt` (same Arabic text as paragraphs); each file's first cue/first line says "synthetic fixture, written for tests"; add `tests/fixtures/transcripts/synthetic-ja-01.tokens.json` with the expected word-token list for its first 5 cues, generated once with `Intl.Segmenter('ja', { granularity: 'word' })` word-like segments (not a hand check; the file's top-level `"method"` field says so, and `"ownerSpotCheck": "pending"` marks the 5-cue owner spot-check); register all four in `tests/fixtures/README.md` (the three-place labelling rule of proposed constitution v1.2.0, Principle V), each labelled "pending the v1.2.0 amendment". Replace with real transcripts when the owner supplies them. This task gates T040, T041, every generator task and "feature done" — *Note: the Arabic first cue/line puts a short Arabic label before the English "synthetic fixture, written for tests", so the first strong character (Transcript.direction) is right-to-left. Tokens generated on Node v25.2.1 / ICU 78.1 (Node 24 not installed on the implementing machine).*

### Parsers (tests first)

- [X] T028 [P] Write `tests/unit/parse/input.test.ts`: `checkInputSize` at exactly 5 MB passes and 5 MB + 1 byte fails with `too-large` message giving limit and actual size (generated string, not committed); `checkFileEncoding` flags `FF FE`, `FE FF` and ≥ 40% `00` in the first 512 bytes as `utf16` with the "Save it as UTF-8" message (`edge/utf16*.srt`); `parseTranscript` gives `empty` for `edge/empty.txt` and whitespace, `not-text` for U+0000 or > 1% U+FFFD; no partial transcript on any error (lib-api guarantee 4)
- [X] T029 [P] Write `tests/unit/parse/detect.test.ts`: detection order of R-7 (WEBVTT header → SRT arrow line → chapter-list shape → plain timed → plain untimed); both `edge/chapter-list-*.txt` detect as `chapter-list` regardless of rule failures (FR-006c); an 11-word line breaks chapter-list shape; a Japanese chapter list (`0:00 はじめに` / `1:00 設定の方法` / `2:00 まとめ`) detects as `chapter-list` with words counted as `Intl.Segmenter` word tokens (input-formats.md); every derived plain-timed fixture (`derived/ep01-youtube-copy.txt`, `derived/ep03-inline.txt`) detects as `plain-timed`, never `chapter-list`
- [X] T030 [P] Write `tests/unit/parse/srt.test.ts`: real `spec-kit-ep01.srt`/`spec-kit-ep03.srt` and `derived/ep03-bom-crlf.srt`, `derived/ep01-no-numbers.srt`, `derived/ep03-overlap.srt`; tag stripping (`<i> <b> <u> <font>` and `{\anN}`), settings ignored, comma/dot separators, stable sort by start with overlaps kept, `bad-timing` error with line number for `edge/bad-timing.srt` (message from input-formats.md), `no-cues` error
- [X] T031 [P] Write `tests/unit/parse/vtt.test.ts`: `derived/ep01-hourless.vtt`, `derived/ep03-styled.vtt` (NOTE/STYLE/REGION skipped, `<c.x> <v Name> <00:00:01.000>` stripped, entities `&amp; &lt; &gt; &nbsp; &lrm; &rlm;` decoded, settings ignored), `derived/rolling-ep01.vtt` (repeated first line dropped, times unchanged, note added to `Transcript.notes`)
- [X] T032 [P] Write `tests/unit/parse/plain.test.ts`: `derived/ep01-youtube-copy.txt` (timestamp on its own line), `derived/ep03-inline.txt` (`MM:SS text`), untimed preamble segment before the first timestamp has `startMs: null`, segment end = next start and `null` for the last, `edge/duplicate-ts.txt` keeps both segments; `derived/ep03-untimed.txt` → paragraph segments labelled `paragraph N`, single-paragraph input → `line N` labels
- [X] T033 [P] Write `tests/unit/parse/chapterList.test.ts`: `edge/chapter-list-story1-s3.txt` and `-s6.txt` produce `existingChapters` with `raw`, `timeText` (`00:00`, `04:15`, `1:02:03` unchanged), `titleText`, `inputLine`; `segments` empty; parse summary "Read as an existing chapter list: 3 chapters. They are used exactly as written and only checked. Transcript language: English."
- [X] T034 Implement input checks and detection in `src/lib/parse/detect.ts`: `checkInputSize`, `checkFileEncoding`, normalise text (T016), `empty`/`not-text` errors, R-7 detection order, producing `data-model.md` Transcript.format and Transcript.byteSize; so T028–T029 pass
- [X] T035 [P] Implement SRT parsing in `src/lib/parse/srt.ts` per [contracts/input-formats.md](contracts/input-formats.md) "SRT" producing segments that satisfy `data-model.md` Segment.index, Segment.inputLine, Segment.startMs, Segment.endMs, Segment.text, Segment.label (label `M:SS–M:SS` via `formatTimestamp`) so T030 passes
- [X] T036 [P] Implement WebVTT parsing in `src/lib/parse/vtt.ts` per input-formats.md "WebVTT" (including rolling de-duplication into Transcript.notes) producing the same `data-model.md` Segment fields as T035 so T031 passes
- [X] T037 [P] Implement plain-text parsing in `src/lib/parse/plain.ts` (timed with preamble, untimed paragraphs/lines) producing `data-model.md` Segment.startMs (null for untimed/preamble), Segment.endMs, Segment.label (`line N`, `paragraph N`) so T032 passes
- [X] T038 [P] Implement chapter-list parsing in `src/lib/parse/chapterList.ts` producing `data-model.md` ExistingChapterLine.raw, ExistingChapterLine.timeText, ExistingChapterLine.titleText, ExistingChapterLine.inputLine so T033 passes
- [X] T039 Implement `parseTranscript(text, language)` in `src/lib/parse/index.ts`: dispatch to T035–T038, sort segments stably, compute `data-model.md` Transcript.language (copied from the `language` argument, i.e. `data-model.md` VideoDetails.language; never detected, FR-007b), Transcript.direction (first strong character), Transcript.punctuated (≥ 1 R-2 terminator per 50 word tokens), Transcript.endMs (max cue end; plain → null), Transcript.lastStartMs, Transcript.existingChapters (only for chapter-list), Transcript.notes; build the cached `TranscriptIndex` (per-segment tokens, keys, content keys for the given language, per-segment key sets, whole-transcript key set, R-11); build `ParseSummary` with the exact messages in input-formats.md "Parse summary messages", including the "Transcript language: …" suffix (FR-004)
- [X] T040 Write `tests/fixtures-suite/parse.suite.test.ts` (SC-005 + FX-1 item 3) over the 2 real, 10 derived and 3 FX-1 fixtures (English ones parsed with `'en'`, FX-1 ones with `'other'`): cue count and every cue start/end ms match `derived/manifest.json` (real and FX-1 times checked against an independent regex extraction in the test); `utf8ByteLength` = `TextEncoder` length for each file's text; `synthetic-ja-01.srt` tokens match `synthetic-ja-01.tokens.json`; `synthetic-ar-01*` report `direction: 'rtl'`; a `<` inserted into an Arabic line is reported at the hand-computed grapheme position

### Grounding and units (tests first)

- [X] T041 [P] Write `tests/unit/ground/grounding.test.ts` (R-11): content tokens and numbers (digits and number words like `twenty`) missing from the source key set are returned as written, in order, de-duplicated; stopwords ignored; timestamps exempt; hashtag rule `#VideoEditing` ← "video editing" passes, `#VideoEdits` fails; casing exempt; Japanese and Arabic lines from FX-1 fixtures pass against their own segments with `'other'`; with `'other'` a missing `in` or `twenty` is reported (no stopwords, number words are plain words), with `'en'` it is not (FR-007b)
- [X] T042 Implement `checkGrounding(text, sourceKeys, language)` (and the hashtag run-concatenation variant) in `src/lib/ground/grounding.ts` returning `data-model.md` GroundingResult.scope, GroundingResult.missing, GroundingResult.ok so T041 passes
- [X] T043 [P] Write `tests/unit/generate/units.test.ts` (R-2): punctuated splitting ends after terminators + closing quotes, not on `3.5`, not after abbreviations or single letters (`edge/abbrev-decimal.txt`); unpunctuated `spec-kit-ep01.srt`: first phrase ends `…you get 20 title ideas` and `…195 passing tests` stays together (short-cue attachment before the cap), 700 ms pause ends a phrase, 15-word cap, a phrase never splits a cue; untimed unpunctuated → one line per unit; each unit's text has whitespace collapsed and cites every overlapped segment
- [X] T044 Create `src/lib/generate/params.ts` with every tuning value listed in R-16 (W bounds 10/80, smoothing width 5 × 2 passes, spacing divisor and 10 s floor, 700 ms pause, 15-word cap, short-cue ≤ 2 words at gap ≤ 0 ms, 1 terminator per 50 words, title window 40 words / 5 segments, run 2–8 / 2–5 words, ≥ 2 distinct content tokens, compound ratios, hook region 60 s, eligible unit ≥ 4 words / ≥ 3 content tokens), frozen, with a comment pointing to R-n for each
- [X] T045 Implement `buildUnits` in `src/lib/generate/units.ts` (R-2) with a stream-offset → segment map so T043 passes
- [X] T046 Create `src/lib/index.ts` exporting the Phase 2 API from [contracts/lib-api.md](contracts/lib-api.md) (`utf8ByteLength`, `checkInputSize`, `checkFileEncoding`, `parseTranscript`, `parseDuration`, `buildUnits`, `checkGrounding`, `validateTitle`, `formatTimestamp`, `parseTimestamp`, `RULES`) and all types

**Checkpoint**: `npm test` and `npm run test:fixtures` (parse suite) green, including FX-1 files.

---

## Phase 3: User Story 1 — Get valid chapters from a timestamped transcript (Priority: P1) 🎯 MVP

**Goal**: Paste/load an SRT, WebVTT or timed plain-text transcript plus a title and get a chapters
list that passes every YouTube chapter rule, or an existing chapter list kept as written and
checked, and copy it with one click or `Alt+Shift+C`.

**Independent Test**: Load a 20-minute SRT fixture (`spec-kit-ep01.srt`), enter a title, copy the
chapters; the pasted text starts at `0:00`, has ≥ 3 chapters, ascending times, every chapter ≥ 10 s,
and every title uses only words from its section. Story 1 scenarios 1–7 pass.

### Tests for User Story 1 (write first, must fail) ⚠️

- [X] T047 [P] [US1] Write `tests/unit/validate/chapters.test.ts`: a passing list; one failing case per rule with exact catalogue message and `location.chapter` — `chapters.first-at-zero`, `chapters.min-count`, `chapters.min-length`, `chapters.ascending` (earlier and duplicate time), `chapters.bad-time`, `chapters.empty-title` (time-only line), `chapters.last-before-end` fail, and `skipped` note with `severity: 'note'` when `end` is null (FR-013a); existing-list forms `00:00`, `04:15`, `1:02:03` parse; Story 1 scenario 6 list fails `chapters.min-length` for chapter 1
- [X] T048 [P] [US1] Write `tests/unit/generate/topics.test.ts` (R-1) with small synthetic token streams: candidates only at unit starts with strictly later times; W = `clamp(floor(T / (2 × cap)), 10, 80)`; cosine block similarity with empty-block candidates dropped; two width-5 smoothing passes; depth, plateau → rightmost peak, Hearst cutoff; spacing examples (45 s cap 3 → 10 s; 12:00 cap 6 → 60 s; 21:10 cap 10 → 63 s); floored-second spacing checks against `0:00`, accepted candidates and the end; tie-break depth → earlier time → lower unit index; min-of-three passes 2 and 3; equal inputs give equal output
- [X] T049 [P] [US1] Write `tests/unit/generate/titles.test.ts` (R-3b): opening window 40 words / 5 segments; run length 2–8 punctuated, 2–5 unpunctuated; never crosses a unit boundary, punctuation, or a cue pause (gap > 0 ms) in unpunctuated input; no stopword at either edge (with `'other'` there are no stopwords, so the edge rule rejects nothing, FR-007b); ≥ 2 distinct content keys; score `Σ salience / √L` with tie → earlier start → shorter; duplicate key sequence of an earlier title skipped; window grows to the whole section; no candidate → empty title, item flagged "no title found"; title text is the exact source substring, whitespace collapsed — *Note: one title-text expectation used "Hello", which is an English stopword (group B) and so can never start a title; the word was changed to "Greetings" before implementation. The rule under test is unchanged.*
- [X] T050 [P] [US1] Write `tests/unit/generate/chapters.test.ts`: chapter cap `max(3, floor(lengthS / 120))` from known length (R-6: duration, else max cue end, else last plain timestamp); Story 1 scenario 1 (12-minute input → 3–6 chapters, first `0:00`; the 12-minute input is built in the test by trimming the real `spec-kit-ep01.srt` to the cues that start before 12:00, never a separate committed or invented fixture); FR-012 formatting incl. `H:MM:SS` on `derived/long-64min.srt`; `edge/short-20s.srt` → `too-short` with measured length message, plain-text variant with the "at least … enter its duration" wording; `not-enough-material`; untimed input → `no-timestamps`; `edge/duplicate-ts.txt` never yields two chapters with the same start; chapter-list input → origin `existing-list`, chaptersState `{ kind: 'ok' }`, every item status `user` with `raw` set, even for a 20 s list; ids `ch-<n>` — *Note: the too-short plain-text input in this test first had only short lines, which FR-006c correctly reads as a chapter list; its first line was lengthened to > 10 words so it is plain timed text. Expectation unchanged.*
- [X] T051 [P] [US1] Write `tests/unit/copy/chapters-target.test.ts`: chapters copy text per [contracts/output-format.md](contracts/output-format.md) (generated → `timeText + " " + title`; unedited existing → `raw`; empty title → `timeText` only and blocked); title failures block the chapters target; skipped last-chapter check is a note and does not block (Story 1 scenario 7) and runs once a duration is given; flagged chapter left out and counted in `omittedFlagged`; FR-024a: 3 chapters with one flagged → blocked with the attribution suffix naming the chapter and `causedBy` set; Story 1 scenario 6 blocks chapters; `copyConfirmation` gives `Copied 5 chapters. No flagged lines were left out.`, `Copied 5 chapters. 1 flagged line was left out.` and `… 2 flagged lines were left out.` for 0/1/2 omitted, and the blocked message (with attribution suffix) when blocked (FR-024, output-format.md)

### Implementation for User Story 1

- [X] T052 [P] [US1] Implement section salience in `src/lib/generate/salience.ts` (R-3 shared: `tf`, `idf = ln(1 + S / df)`, `tf × idf`, 9-decimal rounding helper `round9` for all float comparisons)
- [X] T053 [US1] Implement `segmentTopics` in `src/lib/generate/topics.ts` (R-1 steps 1–11, values from `params.ts`) so T048 passes
- [X] T054 [US1] Implement chapter-title selection in `src/lib/generate/titles.ts` (R-3b) using `salience.ts` so T049 passes
- [X] T055 [US1] Implement chapter building in `src/lib/generate/chapters.ts`: known length and cap (R-6), blocked states (generated only), `ChapterItem`s per R-1 step 12 filling `data-model.md` ChapterItem.id, ChapterItem.timeText, ChapterItem.title, ChapterItem.citations, ChapterItem.status, ChapterItem.grounding (grounding via `checkGrounding` against cited segments; empty title → `flagged`); chapter-list input maps each line to ChapterItem.raw with status `user` and grounding `null`; sets `data-model.md` Draft.chaptersState and Draft.origin; so T050 passes
- [X] T056 [US1] Implement `generateDraft` in `src/lib/generate/index.ts` for chapters (`hook`, `summary`, `hashtags` empty for now): fills `data-model.md` Draft.origin, Draft.chapters, Draft.chaptersState, Draft.sectionNotes (chapters note), Draft.hashtagCap (from rules), Draft.dirty = false
- [X] T057 [US1] Implement `validateChapters(chapterText, end)` in `src/lib/validate/chapters.ts` (FR-013, FR-013a, catalogue `chapters.*`) so T047 passes; parses each line's leading timestamp with `parseTimestamp`
- [X] T058 [US1] Implement chapters text assembly in `src/lib/copy/assemble.ts` (output-format.md "chapters" row) returning text plus an `ItemSpan[]` map from text offsets back to item ids
- [X] T059 [US1] Implement `evaluateCopyTargets` in `src/lib/copy/evaluate.ts` for the `chapters` target (others return `empty` for now): leave out `flagged` items, run `validateTitle` and `validateChapters` on the exact text, compute FR-024a attribution by re-running with flagged chapters restored, fill `data-model.md` CopyEvaluation.target, CopyEvaluation.text, CopyEvaluation.state, CopyEvaluation.blocking, CopyEvaluation.notes, CopyEvaluation.omittedFlagged, CopyEvaluation.bytes, CopyEvaluation.chars and CheckResult.causedBy; so T051 passes
- [X] T060 [US1] Export `generateDraft`, `segmentTopics`, `evaluateCopyTargets`, `validateChapters`, `copyConfirmation` from `src/lib/index.ts`
- [X] T061 [US1] Write `tests/fixtures-suite/chapters.suite.test.ts` (SC-002a, guarantees 1–2) over every timestamped fixture (2 real and 9 timed derived with `'en'`, `synthetic-ja-01.srt` and `synthetic-ar-01.srt` with `'other'`): every timed real or derived fixture of ≥ 3 minutes MUST produce `ready` chapters (so the next check cannot pass vacuously); `generateDraft` twice → deep-equal; whenever chapters are `ready`, every FR-013 validator passes on `CopyEvaluation.text`; every generated title is a substring of its cited segments' joined text and passes `checkGrounding`; first chapter `0:00`; no flagged chapter appears in copy text

### UI for User Story 1

- [X] T062 [P] [US1] Create `src/ui/styles.css`: colour tokens on `:root` with a `prefers-color-scheme: dark` override (WCAG 2.2 AA: text ≥ 4.5:1, UI borders ≥ 3:1), system font stack, one column below 960 px and two columns from 960 px, visible focus ring ≥ 3:1, no horizontal scroll at 320 px
- [X] T063 [P] [US1] Implement `src/ui/platform/file.ts` (R-9): check `File.size` with `checkInputSize` before reading, read first 512 bytes for `checkFileEncoding`, then `arrayBuffer()` + `TextDecoder('utf-8', { fatal: true })`, mapping decode failure to the "not a text transcript" error
- [X] T064 [P] [US1] Implement `src/ui/platform/clipboard.ts`: `navigator.clipboard.writeText` with hidden-`<textarea>` + `execCommand('copy')` fallback (R-10); returns success/failure
- [X] T065 [P] [US1] Implement `src/ui/platform/shortcuts.ts`: global `keydown` listener matching `event.code` for `Alt+Shift+H/S/C/T/D` (R-17) with `preventDefault()`, mapping to copy targets; export the `aria-keyshortcuts` strings
- [X] T066 [P] [US1] Implement `src/ui/platform/perf.ts`: `mark`/`measure` helpers for `generate:start`/`generate:end` and `edit:start`/`edit:end` (User Timing only, ui.md "Performance marks")
- [X] T067 [P] [US1] Create `src/ui/components/LiveRegions.tsx`: one `role="status"` (polite) and one `role="alert"` region with an imperative `announce(kind, text)` via context
- [X] T068 [US1] Implement `src/ui/useDraft.ts`: `useReducer` over input text, `data-model.md` VideoDetails.title, VideoDetails.durationText, VideoDetails.durationMs (via `parseDuration`), VideoDetails.language (default `'en'`), ParseResult and Draft; derive `evaluateCopyTargets` with `useMemo`; actions `setInput`, `setTitle`, `setDuration`, `setLanguage` (does not touch an existing draft; sets a "Regenerate to use the new language." note), `generate` (calls `parseTranscript(text, language)` then `generateDraft`, wrapped in `generate:start`/`end` marks); no persistence of any kind (FR-028) — *Note: an input that has the chapter-list shape is read and used straight away (there is nothing to generate and the Generate button is hidden, ui.md row 5).*
- [X] T069 [US1] Implement `src/ui/components/InputPanel.tsx`: controls 1–5 and 4a of [contracts/ui.md](contracts/ui.md) with the listed accessible names and testids (`file-input`, `transcript` with `dir="auto"`, `title` with `dir="auto"` and live `n / 100` count, `duration`, `language` select English/Other with its hint, `generate`), `validateTitle` messages linked by `aria-describedby`, `duration.invalid` field error; Generate hidden for chapter-list input
- [X] T070 [P] [US1] Implement `src/ui/components/ParseSummary.tsx` (`data-testid="parse-summary"`): shows `ParseSummary.message` or the parse error, announced via status/alert regions
- [X] T071 [P] [US1] Implement `src/ui/components/StatusList.tsx`: renders `CheckResult[]` rows each with icon (✓ / ✕ / ⓘ) and a text word (Ready / Blocked / Note), never colour alone (FR-029)
- [X] T072 [US1] Implement `src/ui/components/ChaptersEditor.tsx`: rows with `chapter-{n}-time` and `chapter-{n}-title` inputs (accessible names "Chapter {n} time"/"Chapter {n} title"; read-only in US1, editing wired in T107), blocked-state message replacing the list, skipped-check note, chapter `StatusList`
- [X] T073 [US1] Implement `src/ui/components/CopyBar.tsx` with the `copy-chapters` button ("Copy chapters", shortcut shown, `aria-keyshortcuts`): `aria-disabled="true"` plus reason when blocked/empty; on activate copies `CopyEvaluation.text` only when `ready` and announces `copyConfirmation(evaluation)` via status (e.g. "Copied 5 chapters. 1 flagged line was left out."), or the blocked message via alert, copying nothing (FR-024, FR-024a); hook into `shortcuts.ts`
- [X] T074 [US1] Compose `src/ui/App.tsx` and finalise `src/ui/main.tsx`: `LiveRegions` provider, `InputPanel`, `ParseSummary`, `ChaptersEditor`, `CopyBar`; two-column layout from `styles.css`; set `generate:end` mark in an effect after copy states commit

**Checkpoint**: US1 is a usable MVP — Story 1 scenarios 1–7 pass by hand on `npm run dev`, and
`npm test` + `npm run test:fixtures` are green.

---

## Phase 4: User Story 2 — Get a full ready-to-paste description (Priority: P2)

**Goal**: Add hook, summary and hashtags, each citing its source; assemble the full description
(hook, summary, chapters, hashtags), show its byte count, and copy any of the five targets.

**Independent Test**: Load `derived/long-64min.srt`, generate, copy the full description: it has
hook, summary, chapters and hashtags in that order, ≤ 5,000 UTF-8 bytes, no `<`/`>`, and every word
and number in hook and summary lines appears in the cited section. Story 2 scenarios 1–5 pass.

### Tests for User Story 2 (write first, must fail) ⚠️

- [X] T075 [P] [US2] Write `tests/unit/generate/fillers.test.ts`: `removeFillers` removes `um uh uhm erm ah hmm mm mhm` as whole words by comparison key plus one following comma; `you know` only before a comma or at unit end ("do you know the answer" unchanged); `er` and `like` never removed; spaces collapsed; no re-capitalisation; with `'other'` nothing is removed (`Ich komme um 8 Uhr, you know` unchanged), with `'en'` the same `um` is removed (FR-007b)
- [X] T076 [P] [US2] Write `tests/unit/generate/hook.test.ts` (R-3a): eligibility (≤ 200 chars after filler removal, ≥ 4 words, ≥ 3 content tokens, no `<`/`>`); first eligible unit starting before 60 s; untimed opening region `max(3, ceil(10%))` units; second line only if the first has < 15 words and the very next unit is eligible; none → empty with note; `LineItem.text` = `removeFillers(unit.text)`, `sourceText` = unit text, ids `hook-<n>`
- [X] T077 [P] [US2] Write `tests/unit/generate/summary.test.ts` (R-3c): group count with chapters `clamp(chapters, 2, 5)` and > 5 chapters merged into 5 near-equal contiguous groups (earlier groups larger); without chapters `clamp(floor(n / 8), 2, 5)` groups; per-group best unit by `Σ salience / √distinct`, ties earlier, hook units excluded; < 2 lines → empty with note; transcript order; ids `sum-<n>`; Story 2 scenario 5 (untimed → lines cite `paragraph N`/`line N`)
- [X] T078 [P] [US2] Write `tests/unit/generate/hashtags.test.ts` (R-3d): candidate rules (unigrams and adjacent bigrams in one unit, distinct keys, letter/number/underscore only, not digits, not number words, ≥ 3 graphemes or ≥ 2 for Han/Kana/Hangul/Thai, ≥ 2 occurrences, no stopwords); integer salience `n² / s` compared by cross-multiplication; compound-bigram rule (`c ≥ 3`, `2c ≥ b`, `4c ≥ a`) with a small input where `spec kit` outranks and replaces `spec`; tie order; key-sharing skip; title-hashtag skip; count `min(3, cap, 60 − titleHashtags)`; surface form `#SpecKit`; citation = first occurrence; with `'other'` no stopword or number-word exclusion applies (FR-007b); determinism on `spec-kit-ep03.srt` (no exact-output assertion: R-3d's simulation is "not a tuning target")
- [X] T079 [P] [US2] Write `tests/unit/validate/description.test.ts`: `validateDescriptionBytes` passes at 5,000 bytes and fails at 5,001 with the exact message; a text under 5,000 characters but over 5,000 bytes (Arabic/CJK/emoji) fails with the right overrun (Story 2 scenario 3, constitution V); `validateBannedChars` reports each `<`/`>` per block (`hook`, `summary`, `chapter title`, `hashtag`) with line and grapheme character, UTF-16 `offset`, item id from `ItemSpan`, and a fix replacing `<`→`‹`, `>`→`›` — *Note: two ItemSpan offsets in the hand-built span map of this test were miscounted while writing it (`ch-2` end, both hashtag spans); they were corrected to the real offsets of the test text before implementation. No expected message or position changed.*
- [X] T080 [P] [US2] Write `tests/unit/validate/hashtags.test.ts` (R-5): token regex (`#` at start or after whitespace; `C#`, `abc#def`, `# x` not hashtags); `validateHashtagTotal` counts every occurrence in title + description text, 61 fails with the exact message in both Story 2 scenario 4 cases (0 + 61, and 5 in title + 56); `validateHashtagItems` per item: `#video editing` fails `hashtags.no-spaces`, `spec` and `#spec-kit` give the `hashtags.shape` note only
- [X] T081 [P] [US2] Write `tests/unit/copy/assemble.test.ts`: every row of output-format.md (hook joined by one space; summary one per line; hashtags one line; description = non-empty blocks in order hook, summary, chapters, hashtags joined by `\n\n`, no trailing newline/spaces, never two blank lines; title never included)
- [X] T082 [P] [US2] Write `tests/unit/copy/blockingMatrix.test.ts`: iterate every row of the check-catalogue blocking matrix, build a draft that triggers only that check, and assert `evaluateCopyTargets` blocks exactly the marked targets and no others; note rows block nothing (FR-019a)
- [X] T083 [P] [US2] Write `tests/unit/copy/evaluate.test.ts`: lib-api guarantee 3 (`ready` ⇔ no blocking text-level failure on `text` and, for hashtags/description, no blocking `validateHashtagItems` failure on the included items); hashtag total uses the description text for both hashtags and description targets; `bytes`/`chars` of description; `empty` state when a target has no content; `duration.short` note; `copyConfirmation` for hook, summary, hashtags and description gives the exact texts in output-format.md "Copy confirmation" for 0, 1 and 2 omitted flagged items, including singular/plural of `{n}` (FR-024)

### Implementation for User Story 2

- [X] T084 [P] [US2] Implement `removeFillers(text, language)` in `src/lib/generate/fillers.ts` using `FILLER_WORDS`/`FILLER_PHRASES` from `en.ts` for `'en'` and no list for `'other'` (`data-model.md` Transcript.language) so T075 passes
- [X] T085 [P] [US2] Implement hook selection in `src/lib/generate/hook.ts` (R-3a) producing `data-model.md` LineItem.id, LineItem.text, LineItem.citations, LineItem.sourceText, LineItem.status, LineItem.grounding (grounding against cited segments; missing → `flagged`) and respecting Draft.hook, so T076 passes
- [X] T086 [P] [US2] Implement summary selection in `src/lib/generate/summary.ts` (R-3c) producing the same `data-model.md` LineItem fields (ids `sum-<n>`) and respecting Draft.summary, so T077 passes
- [X] T087 [P] [US2] Implement hashtag selection in `src/lib/generate/hashtags.ts` (R-3d, integer arithmetic only) producing `data-model.md` HashtagItem.id, HashtagItem.text, HashtagItem.citations, HashtagItem.status, HashtagItem.grounding (run-concatenation grounding) within Draft.hashtagCap, so T078 passes
- [X] T088 [US2] Extend `generateDraft` in `src/lib/generate/index.ts`: build sections (chapters, else R-3c groups), call hook → summary → hashtags, fill `data-model.md` Draft.hook, Draft.summary, Draft.hashtags and Draft.sectionNotes (FR-010 "left empty because…" notes for each empty section)
- [X] T089 [P] [US2] Implement `validateDescriptionBytes` and `validateBannedChars` in `src/lib/validate/description.ts` producing `data-model.md` CheckResult.location (graphemes for `char`, UTF-16 for `offset`) and CheckResult.fix, so T079 passes
- [X] T090 [P] [US2] Implement `validateHashtagTotal` and `validateHashtagItems` in `src/lib/validate/hashtags.ts` (R-5) so T080 passes
- [X] T091 [US2] Extend `src/lib/copy/assemble.ts` with hook, summary, hashtags and description targets plus their `ItemSpan` maps so T081 passes
- [X] T092 [US2] Encode the FR-019a matrix as data in `src/lib/copy/blockingMatrix.ts` (rule id + block → set of blocked targets, note rows)
- [X] T093 [US2] Extend `evaluateCopyTargets` in `src/lib/copy/evaluate.ts` to all five targets using `blockingMatrix.ts`, text-level validators on each target's text and `validateHashtagItems` on included items, notes (`hashtags.shape`, `duration.short`, skipped check), and `omittedFlagged` across all items, so T082–T083 pass
- [X] T094 [US2] Export `removeFillers`, `validateDescriptionBytes`, `validateBannedChars`, `validateHashtagTotal`, `validateHashtagItems` from `src/lib/index.ts`
- [X] T095 [US2] Write `tests/fixtures-suite/description.suite.test.ts` (SC-008, guarantee 2, constitution V) over every fixture incl. untimed and FX-1 (English with `'en'`, FX-1 with `'other'`): 100% of generated hook/summary lines equal `removeFillers` of a unit built from their cited segments and are ≤ 200 characters; every generated line and hashtag passes `checkGrounding` on its citations; flagged lines never appear in any copy text; determinism; description of `long-64min.srt` ≤ 5,000 bytes with the four blocks in order

### UI for User Story 2

- [X] T096 [P] [US2] Implement `src/ui/components/SourceLink.tsx` ("Source: {label}" button, accessible name "Show source for {item}", testid `source-{id}`) and `src/ui/components/SourceViewer.tsx` (accessible name "Transcript sources", each segment `tabindex="-1"` with testid `segment-{index}`, `dir="auto"`; selecting a link scrolls to and focuses the first cited segment, which gets an outline and the text label "Cited"); also add a `SourceLink` to every generated chapter row in `src/ui/components/ChaptersEditor.tsx` (ui.md rows 9 and 11) (FR-009)
- [X] T097 [P] [US2] Implement `src/ui/components/HookEditor.tsx`, `src/ui/components/SummaryEditor.tsx` and `src/ui/components/HashtagEditor.tsx`: one input per item (`hook-{n}`, `summary-{n}`, `hashtag-{n}`, accessible names from ui.md, `dir="auto"`), a `SourceLink` per item, flagged label text, section note when empty, hashtag total `{n} of 60 ({t} in title)`; read-only in US2, editing wired in T107 — *Note: the three editors share `LineList`/`FlagLabel` in `src/ui/components/ItemEditors.tsx`.*
- [X] T098 [P] [US2] Implement `src/ui/components/DescriptionPreview.tsx` (testid `description-preview`, accessible name "Full description preview"): read-only, shows exactly `CopyEvaluation.text` of the description target and a byte meter `2,431 / 5,000 bytes` with over-limit text
- [X] T099 [US2] Extend `src/ui/components/CopyBar.tsx` with `copy-hook`, `copy-summary`, `copy-hashtags`, `copy-description` (all five targets, shortcuts H/S/T/D) announcing `copyConfirmation(evaluation)` for every target (output-format.md "Copy confirmation": each ends with the flagged clause, e.g. "Copied the full description (2,431 bytes). 1 flagged line was left out.")
- [X] T100 [US2] Wire `HookEditor`, `SummaryEditor`, `HashtagEditor`, `DescriptionPreview` and `SourceViewer` into `src/ui/App.tsx` (source viewer in the input column)

**Checkpoint**: Story 2 scenarios 1–5 pass by hand; all unit and fixture suites green.

---

## Phase 5: User Story 3 — Edit everything and copy the final version (Priority: P3)

**Goal**: Edit every chapter time/title, hook, summary line and hashtag; add/remove items; approve
flagged lines; apply the `<`/`>` fix only on request; regenerate only after confirmation; every
edit re-checked straight away.

**Independent Test**: Generate, move chapter 2 to 5 s after chapter 1 → `chapters.min-length`
reported and chapters/description blocked; fix it → block clears; type `<` in the hook → position
reported, text unchanged until "Fix". Story 3 scenarios 1–7 pass.

### Tests for User Story 3 (write first, must fail) ⚠️

- [X] T101 [P] [US3] Write `tests/unit/edit/reducers.test.ts`: every transition of the `data-model.md` ItemStatus state machine (generated→edited, generated→approved, flagged→approved, flagged→edited, approved→edited, edited→edited, user→user); `editItem` sets `Draft.dirty`; editing an existing-list chapter switches its copy line from `raw` to `timeText + " " + title`; `addItem` ids `ch-u<n>`, `sum-u<n>`, `tag-u<n>` with status `user`, never reused after a removal; `addItem` has no `'hook'` kind and `removeItem` on a hook id leaves the draft unchanged (FR-020); `removeItem`; `setHashtagCap` clamps to `60 − (title hashtags + hashtags in hook and summary text)`; `applyFix` changes only the given offsets; reducers never mutate their input
- [X] T102 [P] [US3] Write `tests/unit/edit/edited-grounding.test.ts` (FR-018a, R-11): Story 3 scenario 7 — summary edited to add `40` gets the `grounding.edited-note` naming `40`, stays included, and every target's `state` is unchanged; source is transcript + title + duration only (one edited line cannot vouch for another); approved unedited lines are not re-checked; existing-list chapters get no note
- [X] T103 [P] [US3] Write `tests/unit/stories/us3.test.ts` running Story 3 scenarios 1–6 through the lib API: chapter 4 earlier than chapter 3 → `chapters.ascending` message and chapters/description blocked; `<` in hook → `text.banned-chars` with position, text unchanged until `applyFix`; flagged line left out of the description with `omittedFlagged = 1`; approving or editing it includes it next copy; `hashtags.no-spaces` blocks hashtags + description; hashtag cap can be raised only until title + output reaches 60 — *Note: scenario 1 first moved chapter 4 to chapter 3's exact time (a duplicate); before implementation it was changed to chapter 2's time so chapter 4 is truly earlier, as the scenario says.*

### Implementation for User Story 3

- [X] T104 [US3] Implement `editItem`, `approveItem`, `addItem`, `removeItem`, `applyFix` and `setHashtagCap(draft, n, ctx)` (clamped to `60 − (title hashtags + hashtags in hook and summary text)` per `data-model.md` Draft.hashtagCap, spec edge case "Creator raises the hashtag limit") in `src/lib/edit/reducers.ts`, updating `data-model.md` ChapterItem.id, LineItem.id, HashtagItem.id (user-added `ch-u<n>`/`sum-u<n>`/`tag-u<n>`, no hook adds or removals), ChapterItem.status, LineItem.status, HashtagItem.status, ChapterItem.timeText, ChapterItem.title, ChapterItem.raw, LineItem.text, HashtagItem.text, Draft.hashtagCap and Draft.dirty, with edited-line grounding of GroundingResult.scope `'transcript+typed'` (using Transcript.language); signatures as in [contracts/lib-api.md](contracts/lib-api.md) "Editing"; so T101–T103 pass
- [X] T105 [US3] Export the edit reducers from `src/lib/index.ts`
- [X] T106 [US3] Extend `src/ui/useDraft.ts` with edit, approve, add, remove, applyFix, setHashtagCap and regenerate actions; wrap each edit's input event with `edit:start`/`edit:end` marks (end set in an effect after the re-check commits); track readiness per target to announce only changes ("Chapters are ready to copy." / "Chapters can't be copied: 1 problem.")
- [X] T107 [US3] Make `src/ui/components/ChaptersEditor.tsx`, `HookEditor.tsx`, `SummaryEditor.tsx` and `HashtagEditor.tsx` editable (in `src/ui/components/`): `onChange` → `editItem`, add/remove buttons for chapters, summary lines and hashtags (none for the hook, FR-020) with accessible names, hashtag-cap control, per-item `StatusList` and edited-line notes; every item input gets `aria-describedby` pointing at its own status rows/notes and `aria-invalid="true"` while a blocking check fails on it (ui.md "Status and announcements", constitution VII) — *Note: `chapters.min-length` is attached to both chapters it involves (chapter i and chapter i + 1, whose move it suggests), so the moved chapter's inputs carry `aria-invalid` and the message.*
- [X] T108 [US3] Add per-item "Approve" buttons (testid `approve-{id}`, name "Approve {item}") for flagged items and per-failure "Fix" buttons (testid `fix-{id}`, name "Replace < with ‹ in {item}") that call `applyFix` only when pressed (FR-015), in `src/ui/components/StatusList.tsx`
- [X] T109 [P] [US3] Implement `src/ui/components/ConfirmDialog.tsx`: native `<dialog>` with `showModal()`, "Replace your edits?" text, Cancel focused first, Escape cancels, Enter confirms only on the confirm button (R-17, FR-025)
- [X] T110 [US3] Wire Regenerate in `src/ui/components/InputPanel.tsx` and `src/ui/App.tsx`: button label "Regenerate" once a draft exists; when `Draft.dirty` open `ConfirmDialog` and regenerate only on confirm; no regenerate for `existing-list` drafts

**Checkpoint**: All three stories work end to end by hand; all unit and fixture suites green.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Offline/CSP, benchmarks, the end-to-end test, accessibility verification, release
gates. UI polish only after Phases 2–5 tests are green (constitution V).

- [X] T111 Add the build-only CSP `<meta>` plugin and the service-worker plugin to `vite.config.ts`, create `src/sw/sw.template.js` (cache the emitted file list, serve cache-first, own origin only) and `src/ui/platform/registerSw.ts` (register in production only), imported from `src/ui/main.tsx` (R-10, FR-027)
- [X] T112 [P] Write `tests/bench/pipeline.bench.ts` (R-14, constitution VI): on `derived/long-64min.srt`, parse + `generateDraft` + `evaluateCopyTargets` < 1,000 ms, and one `editItem` + `evaluateCopyTargets` re-check < 100 ms (median of 20 runs); print the numbers
- [X] T113 Write `tests/e2e/flow.spec.ts` (single Playwright test, production build, keyboard only) following quickstart.md steps 1–7: load `spec-kit-ep03.srt` via file input, generate, all five targets "Ready"; chapter 2 to 5 s after chapter 1 → blocked + message, fix → ready; `<` in hook → position, unchanged until Fix → `‹`; `chapter-2-time` has `aria-invalid="true"` and `aria-describedby` resolving to the `chapters.min-length` message while blocked; `source-ch-1` focuses its cited segment; `Alt+Shift+D` → clipboard equals `description-preview` and the status text ends with the flagged clause; request guard failing on any non-app origin; `@axe-core/playwright` WCAG 2.2 AA scan in light and dark colour schemes; 320 px viewport has no horizontal scroll; choose Transcript language Other, load `synthetic-ar-01.srt` and assert transcript/source fields keep `dir="auto"` and render RTL (FX-1 item 3); Chromium timing on `long-64min.srt` (`generate` < 1,000 ms, median of 10 `edit` < 100 ms via `performance.getEntriesByName`) — *Note: the test waits for the async file read to fill the transcript field before pressing Generate (an early run regenerated the previous transcript). That run also exposed a real bug, now fixed: the English "Cited" label inside a source segment made `dir="auto"` resolve to LTR for Arabic text; labels now carry their own `dir`. Source links use visually hidden text for the "Show source for {item}" name so the visible "Source: …" text is part of the accessible name (WCAG 2.5.3, axe `label-content-name-mismatch`).*
- [X] T114 [P] UI polish in `src/ui/styles.css` and components: spacing, 200% zoom check, contrast verification of every token pair in both themes (after T113's axe scan is green) — *Note: contrast of every token pair in both themes is asserted by `tests/unit/contrast.test.ts`; 200% zoom is checked in the e2e as a 640 px viewport (1280 px at 200%) with no horizontal scroll, plus 320 px.*
- [X] T115 [P] Update `README.md` with what the tool does, privacy promise, how to run (`npm ci`, `npm run dev`, `npm run build && npm run preview`), the test commands from quickstart.md, the Transcript language choice (English word lists only; choose Other for any other language), and the synthetic FX-1 fixtures note
- [X] T116 Run every command in quickstart.md "Automated validation" (`typecheck`, `test`, `test:fixtures`, `bench`, `e2e`, `build`/`preview`, `fixtures` with no git diff) on the implementing machine and report the output (bench numbers there are labelled with that machine, not the reference one) — *Result 2026-11-29 on the implementing machine (Apple M1 Pro, macOS, Node v25.2.1 — not the reference M1 Air): typecheck ok; `npm test` 413 passed; `test:fixtures` 198 passed; `bench` passed (full pipeline median 63 ms, edit re-check median 0.12 ms); `e2e` 1 passed (Chromium generate 62–79 ms, edits 2–7 ms); build ok; `fixtures` produced no git diff; `release-check` exit 1 as expected (8 rules still TODO(YOUTUBE_HELP_CHECK)).*
- [ ] T116a [OWNER] Run `npm run bench` and the e2e timing check on the reference M1 MacBook Air and record the numbers and date in `docs/validation.md` (constitution VI budgets are judged on this machine only)
- [ ] T117 [OWNER] Manual keyboard + VoiceOver smoke check (constitution gate 4) and network/offline check (SC-007) per quickstart.md "Manual checks" 1–3; record date and results in `docs/validation.md`
- [X] T118 Feature-done gate (check only; implement MUST NOT edit any constitution file): check whether the owner has approved v1.2.0, i.e. `.specify/memory/constitution.md` itself reads **Version 1.2.0** and its Sync Impact Report no longer says "pending owner approval" (the proposed file `.specify/memory/constitution-v1.2.0-proposed.md` existing is **not** approval); confirm the FX-1 files (T027) are committed, each meets the v1.2.0 labelling rule (`synthetic` in the filename, the note inside the file, an entry in `tests/fixtures/README.md` saying "pending the v1.2.0 amendment"), and `parse.suite`, `chapters.suite`, `description.suite` are green on them. **If v1.2.0 is approved**: update the Complexity Tracking #1 status in `specs/001-description-chapters-generator/plan.md` to resolved and drop the "pending" labels. **If it is still unapproved**: leave T118 unchecked, change nothing in the constitution or plan, and report "T118 blocked: constitution v1.2.0 amendment not approved; synthetic FX-1 fixtures remain labelled pending the amendment; feature not done under approved v1.1.0". — *Checked 2026-11-29: T118 blocked: constitution v1.2.0 amendment not approved; synthetic FX-1 fixtures remain labelled pending the amendment; feature not done under approved v1.1.0. (FX-1 files are committed, labelled in all three places, and parse/chapters/description suites are green on them.)* *Checked 2026-11-30: PASSED. The owner approved constitution v1.2.0 (commit d695dbe); `.specify/memory/constitution.md` reads Version 1.2.0 with STATUS APPROVED (that status line is the owner's uncommitted working-tree edit; implement did not touch it). FX-1 files committed and labelled `synthetic` in filename, in-file note and `tests/fixtures/README.md`; "pending the v1.2.0 amendment" labels dropped from the README and plan.md, the synthetic labels kept, and the [OWNER] 5-cue Japanese spot-check still pending. plan.md Complexity Tracking #1 marked resolved. `npm test` 413/413 passed; `npm run test:fixtures` 198/198 passed (parse/chapters/description suites, incl. 33 synthetic-fixture cases).*
- [ ] T119 [OWNER] Release gate: re-check each YouTube Help source in `src/lib/rules.ts`, set `lastChecked`, confirm the R-4 character unit, run `npm run release-check` (exit 0), and do SC-002b on YouTube (SRT, WebVTT, plain-text fixtures, one > 1 hour) with results and date in `docs/validation.md`

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup; blocks every story. Inside it: T008 → everything;
  T015–T017 → parsers and grounding; T024–T027 (fixtures, **FX-1 blocking**) → T040, T041 and T043 and
  every generator task in US1–US2; T034–T039 → T040.
- **US1 (Phase 3)**: after Phase 2. MVP.
- **US2 (Phase 4)**: after US1 (uses its sections, `assemble.ts`, `evaluate.ts`, `CopyBar`, `App`).
- **US3 (Phase 5)**: after US2 (edits all four item kinds and every copy target).
- **Polish (Phase 6)**: after the stories it covers; T113 needs US1–US3; T114 only after T113's
  axe scan and all unit/fixture suites are green; T118 gates "feature done" (stays unchecked while v1.2.0 is unapproved); T119 gates release.
- **Implement stop point**: after the last non-[OWNER] task (T118's check). T116a, T117, T119 and
  the FX-1 5-cue Japanese spot-check are left for the owner and listed as outstanding.

### Story completion order

```text
Setup ─▶ Foundational (incl. FX-1) ─▶ US1 (P1, MVP) ─▶ US2 (P2) ─▶ US3 (P3) ─▶ Polish
```

### Within each story

Tests (fail first) → lib modules (generate/validate/copy) → `src/lib/index.ts` exports →
fixture suite → UI components → `App.tsx` wiring.

### Shared-file sequences (not parallel)

- `src/lib/generate/index.ts`: T056 → T088
- `src/lib/copy/assemble.ts`: T058 → T091; `src/lib/copy/evaluate.ts`: T059 → T093
- `src/lib/index.ts`: T046 → T060 → T094 → T105
- `src/ui/useDraft.ts`: T068 → T106; `CopyBar.tsx`: T073 → T099; `App.tsx`: T074 → T100 → T110
- `ChaptersEditor.tsx`: T072 → T096 → T107; Hook/Summary/Hashtag editors: T097 → T107
- `vite.config.ts`: T004 → T111

## Parallel Examples

### Phase 2

```text
# After T008/T009:
T010 rules.test.ts · T011 release-check.ts · T012 en.test.ts · T013 normalize-tokenize.test.ts
T014 count.test.ts · T015 en.ts · T018 timestamp.test.ts · T020 purity.test.ts · T022 title.test.ts
# Fixtures and parser tests:
T026 edge fixtures · T027 FX-1 · T028–T033 parser tests
# After T034:
T035 srt.ts · T036 vtt.ts · T037 plain.ts · T038 chapterList.ts
```

### User Story 1

```text
T047 chapters.test.ts · T048 topics.test.ts · T049 titles.test.ts · T050 chapters gen test · T051 chapters-target test
T052 salience.ts (parallel with tests)
UI: T062 styles.css · T063 file.ts · T064 clipboard.ts · T065 shortcuts.ts · T066 perf.ts · T067 LiveRegions.tsx
```

### User Story 2

```text
T075–T083 (all nine test files)
T084 fillers.ts · T085 hook.ts · T086 summary.ts · T087 hashtags.ts · T089 description.ts · T090 hashtags validator
UI: T096 SourceLink/SourceViewer · T097 editors · T098 DescriptionPreview
```

### User Story 3

```text
T101 reducers.test.ts · T102 edited-grounding.test.ts · T103 us3.test.ts · T109 ConfirmDialog.tsx
```

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational, including **FX-1 (T027)** and green parser/grounding tests.
2. Phase 3 (US1): chapters generation, chapter validators, chapters copy target, minimal UI.
3. **Stop and validate**: US1 independent test and Story 1 scenarios 1–7; this alone is a useful
   product (valid chapters, copy with one key).

### Incremental delivery

1. + US2 → full description with hook, summary, hashtags, byte meter, five copy targets.
2. + US3 → editing, approve, fix, regenerate confirmation.
3. Polish → offline/CSP, bench, e2e, accessibility, release gates.

### Gates that cannot be skipped

- Tests before implementation in every phase; validator tests assert exact messages.
- FX-1 (T027) before T040 and every generator task; feature not done until T118 passes, which
  needs owner approval of v1.2.0 (implement never edits the constitution).
- No test is weakened, deleted or loosened to go green; a wrong expectation is fixed with a
  written reason in the task note.
- Only checks that were actually run are recorded in `docs/validation.md`; [OWNER] checks stay
  empty until the owner runs them.
- UI polish (T114) only after unit, fixture and e2e suites are green.
- No release until T119 (`release-check` exit 0, SC-002b recorded).
