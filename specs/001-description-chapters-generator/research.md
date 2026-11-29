# Research: YouTube Description & Chapters Generator

**Feature**: `001-description-chapters-generator` | **Date**: 2026-11-29 | **Plan**: [plan.md](plan.md)

Every decision below is fixed and deterministic: the same input (transcript text, title, duration,
edits) always gives the same output in the same JavaScript engine. Numeric tuning values that are
not YouTube rules live in `src/lib/generate/params.ts`; YouTube rules and app policies live in
`src/lib/rules.ts` (see R-16).

Section R-1 to R-6 answer the spec's six "Open questions for planning", in order. R-7 onward
record the remaining technical choices.

---

## Shared definitions used by R-1 to R-6

**Normalised text.** Input is decoded as UTF-8, a leading BOM is removed, `\r\n` and `\r` become
`\n`, and every string is converted to Unicode NFC before anything else happens.

**Word token.** Words come from `new Intl.Segmenter('en', { granularity: 'word' })`, keeping only
segments with `isWordLike === true`. The locale is fixed to `'en'` so the result does not depend on
the user's browser locale; ICU's word-break rules (including its dictionaries for Chinese,
Japanese, Thai, Khmer and Lao) are the same for every locale tag, so languages written without
spaces still split into words. Apostrophes and hyphens inside a word stay in the token
(`i'll`, `re-check`), as ICU does.

**Comparison key.** A token's key is `token.normalize('NFC').toLowerCase()` (locale-independent
lower-casing, so Turkish dotted/dotless `i` behaves the same on every machine).

**Number.** A token whose key matches `^\p{Nd}+([.,]\p{Nd}+)*$`.

**Language pack.** `src/lib/text/lang/` holds one pack per language with a stopword list and a
filler list. v1 ships one pack: English (`en`). The transcript's language is the pack whose
stopwords make up at least 20% of the first 2,000 word tokens (highest ratio wins; ties go to the
pack code that sorts first). If no pack reaches 20%, the language is `und`: no stopwords (every
word is a content word, as the constitution requires) and no filler list (nothing is removed).

**Content token.** A word token whose key is not in the language's stopword list. Numbers are
always content tokens.

**Score comparison.** All floating-point scores are rounded to 9 decimal places before they are
compared, so the order of additions cannot change a tie. Every sort uses an explicit comparator and
JavaScript's stable `Array.prototype.sort`; ties are always broken by transcript position (earlier
first) unless stated otherwise.

---

## R-1. Topic-change algorithm (FR-006a)

**Decision: TextTiling-style block comparison at cue gaps, with fixed window, smoothing, depth
scores, a fixed cutoff and a fixed greedy selection order.**

1. **Units.** Segments (cues or plain-text timestamped lines) sorted by start time, stable by input
   order. A *candidate gap* is the start of segment *k* (k ≥ 1) whose start time is strictly later
   than every earlier segment's start (so duplicate or out-of-order times are never candidates and
   two chapters never share a start time).
2. **Tokens.** Content tokens (definition above) of each segment, in order, by comparison key. No
   stemming.
3. **Window size.** `W = clamp(floor(T / (2 × cap)), 10, 80)` content tokens, where `T` is the
   total number of content tokens and `cap` is the chapter cap (R-6 / rules module). A 12-minute
   talk (~1,000 content tokens, cap 6) gets W = 80; a 45-second clip gets W = 10.
4. **Block similarity.** At each candidate gap, the *left block* is the last `W` content tokens
   before the gap and the *right block* the first `W` content tokens from the gap on (fewer near the
   ends of the transcript if fewer exist). Similarity = cosine of the two term-count vectors. A gap
   where either block is empty has no score and is not a candidate.
5. **Window movement.** The window moves one candidate gap (one cue start) at a time.
6. **Smoothing.** One pass of a centred moving average of width 3 over the gap scores in order (at
   the ends, average the neighbours that exist).
7. **Depth score.** For each gap, climb left while the smoothed score does not decrease to reach the
   left peak, and the same to the right; `depth = (leftPeak − s) + (rightPeak − s)`.
8. **Candidates.** A gap is a *peak* if its depth is ≥ the previous gap's depth and > the next
   gap's depth (missing neighbours count as −∞), which picks the rightmost gap of a plateau. Peaks
   with `depth ≥ mean(depth) − stdev(depth) / 2` (population stdev over all scored gaps; Hearst's
   cutoff) are *strong peaks*.
9. **Selection.** Sort strong peaks by depth (desc), tie → earlier start time, then lower segment
   index. Walk the list and accept a gap if, using its start time **floored to whole seconds** (the
   time that will be printed), it is ≥ 10 s after `0:00`, ≥ 10 s from every accepted gap, and ≥ 10 s
   before the end of the video (end defined in R-6). Stop when `cap − 1` gaps are accepted.
10. **Minimum of three.** If fewer than 2 gaps were accepted, repeat step 9 over *all* scored gaps
    (not only strong peaks) in the same order until 2 are accepted. If 2 still cannot be accepted,
    chapters show the blocked state "not enough material for three chapters of at least 10 seconds"
    with the measured length (constitution, Input & Output Handling).
11. **Chapters.** Chapter 1 starts at `0:00` and covers segments from the first one up to the first
    accepted gap; each accepted gap (sorted by time) starts the next chapter. Times are printed with
    the generated-timestamp format (FR-012, R-12).

**Rationale.** TextTiling is the textbook lexical-cohesion method, needs no training data or model,
works in any language once text is split into words, and is a few dozen lines of plain code. Using
cue starts as the only candidate gaps makes "snapped to a cue start" true by construction. Flooring
before the 10-second checks means selection uses exactly the numbers the validators will later
parse from the copied text, so a generated list cannot fail FR-013 because of rounding. The window
formula keeps blocks roughly a quarter of an average chapter long, so short and long videos both
get usable scores.

**Alternatives considered.**
- *Fixed-length windows in seconds* — rejected: speaking rate varies a lot, so token counts give
  steadier vectors.
- *C99 / embedding-based segmentation* — rejected: needs a matrix rank step or a model; heavier, and
  an embedding model would be a runtime dependency forbidden by Principle VI.
- *Pick the top `cap − 1` depths with no cutoff* — rejected: forces weak boundaries into short or
  single-topic videos. The cutoff is kept, with a fallback so three chapters still appear when the
  rules allow.
- *Stemming* — rejected for v1: language-specific, and the extra recall is not needed at chapter
  granularity.

## R-2. Fallback unit when captions have no sentence punctuation (FR-007a)

**Decision.** A transcript is *punctuated* when it has at least 1 sentence terminator per 50 word
tokens. Terminators: `.` `!` `?` `…` `。` `！` `？` `؟` `।` `۔`.

- **Punctuated** → the unit is a sentence from the project's own splitter (not `Intl.Segmenter`
  sentence mode, whose results vary between ICU versions). The segment texts are joined in order
  with single spaces into one stream (with a map from stream offsets back to segments). A sentence
  ends after one or more terminators, optionally followed by closing quotes or brackets, when the
  next character is whitespace or the end of the stream. It does not end when the terminator is a
  `.` between two digits (`3.5`), or when the word before the `.` is on the language pack's
  abbreviation list (English: `mr mrs ms dr prof sr jr st vs etc e.g i.e`), or is a single letter.
- **Unpunctuated** (typical auto-captions; `spec-kit-ep01.srt` has 3 punctuation marks in 3,224
  words) → the unit is a *caption phrase*: whole consecutive cues merged in order. A phrase ends at a
  cue boundary when either (a) the pause from that cue's end to the next cue's start is ≥ 700 ms,
  or (b) the phrase already has ≥ 15 words. A phrase never splits a cue.
- **Untimed plain text without punctuation** → the unit is one input line.

In every case the unit's text is the exact source text with caption line breaks and runs of spaces
joined into single spaces, and the unit cites every segment it overlaps.

**Rationale.** Cue boundaries are the only structure an auto-caption file reliably has, and never
splitting a cue means a unit never cuts a word. Pauses mark phrase ends where the captioner left
them; the 15-word cap keeps units near sentence length so most stay under the 200-character limit.
The project's own splitter is fully deterministic across browsers.

**Accepted trade-off.** Hook and summary lines from unpunctuated captions read as lower-case
run-ons (`this is a tool i built for youtube creators you type a topic and you get 20 title`) and
may stop mid-phrase. That is honest — it is exactly what the transcript says — and the creator can
edit it. Adding punctuation or capitals would break FR-007a's "copied exactly".

**Alternatives considered.** Fixed word windows (would cut across cues mid-word in some caption
styles); `Intl.Segmenter` sentence mode (ICU-version dependent and useless without punctuation);
restoring punctuation with a model (adds words/characters not in the source and a dependency).

## R-3. Run selection: hook, summary, hashtags, chapter titles (FR-006b, FR-007, FR-007a)

Shared: **sections** are the generated chapters' segment ranges; when there are no chapters
(no timestamps, chapters blocked, or chapter-list input) sections are R-3c's summary groups.
`tf(t, sec)` = count of content token `t` in section `sec`; `idf(t) = ln(1 + S / df(t))` with `S`
sections and `df(t)` the number of sections containing `t`; `salience(t, sec) = tf × idf`.

**Filler removal (FR-007a).** English filler list: `um`, `uh`, `uhm`, `erm`, `er`, `ah`, `hmm`,
`mm` (removed wherever they appear as whole words) and `you know` (removed only when followed by a
comma or at the very end of the unit, so "do you know the answer" is untouched). Removing a filler
also removes one comma directly after it, then spaces are collapsed. Nothing is re-capitalised.

**Eligible unit** (for hook and summary), measured after filler removal: ≤ 200 characters (R-4),
≥ 4 words, ≥ 3 content tokens, and no `<` or `>`.

**R-3a. Hook (≤ 2 sentences).** The *opening region* is units whose first segment starts before
60 s (untimed input: the first `max(3, ceil(10% of units))` units). The first hook line is the
first eligible unit in the opening region; if none, the first eligible unit anywhere; if none,
the hook is empty with a note (FR-010). A second line is added only if the first has fewer than 15
words and the very next unit is eligible. No scoring: creators put their hook first, and this
choice cannot be gamed by repetition.

**R-3b. Chapter title (2–8 consecutive words).** The *opening window* of a section is its segments
from the first one on, adding whole segments until it holds ≥ 40 words or 5 segments, whichever
comes first. Candidate runs are 2 to 8 consecutive word tokens inside the window whose source text
between the first and last word contains only whitespace (no punctuation, so a run never crosses a
comma or sentence end) and whose first and last tokens are not stopwords. Score =
`Σ salience(token) over the run's content tokens / √L` (L = words in run). Highest score wins;
ties → earlier start, then shorter run. If the winner's key sequence equals an earlier chapter's
title, the next candidate is used. The title text is the exact source substring with whitespace
collapsed. If no candidate exists, the window grows to the whole section; if still none, the title
is empty and the chapter is flagged "no title found in this section" (grounding cannot cite an
empty title), so the copy-time rules of FR-024a apply.

**R-3c. Summary (2–5 lines).** Number of groups: with chapters, `clamp(chapters, 2, 5)`; if there
are more than 5 chapters they are joined into 5 contiguous groups of near-equal chapter count (the
first groups take the extra chapters). Without chapters, eligible units are split in order into
`clamp(floor(n / 8), 2, 5)` equal groups (earlier groups take the remainder). In each group the
line is the eligible unit (not used by the hook) with the highest
`Σ salience over its distinct content tokens / √(distinct content tokens)`; ties → earlier. Groups
with no eligible unit give no line. If fewer than 2 lines result, the summary is empty with a note
(FR-010). Lines are shown and copied in transcript order.

**R-3d. Hashtags (3 by default).** Candidates are content-token unigrams and adjacent bigrams (two
content tokens with only whitespace between them) where every token matches
`^[\p{L}\p{M}\p{N}_]+$`, is not purely digits, and has ≥ 3 graphemes (≥ 2 for Han, Hiragana,
Katakana, Hangul and Thai). A candidate must occur ≥ 2 times. Score = `count × sectionsContaining`.
Sort by score desc, tie → bigram before unigram, then earlier first occurrence. Accept in order,
skipping a unigram that is part of an accepted bigram, a bigram containing an accepted unigram, and
anything whose key equals a hashtag already in the title. Take `min(defaultCount, cap,
60 − titleHashtags)`. Text: `#` + each word's most frequent surface form in the transcript (tie →
first seen) with its first character upper-cased and the rest unchanged, joined without spaces
(`#SpecKit`, `#YouTube`). Each hashtag cites the segment(s) of its first occurrence.

**Rationale.** Every choice is a pure function of token counts and positions, so output is
reproducible and explainable; all text is copied, so grounding holds by construction and the
grounding check (R-11) is a safety net, not a filter that silently discards output.

**Alternatives considered.** TextRank/LexRank (iterative, harder to explain, little gain on single
videos); title-keyword overlap for the hook (rejected: rewards keyword stuffing and ignores the
creator's actual opening); `√L` vs `L` normalisation for titles (dividing by `L` favours 2-word
runs, no normalisation favours 8-word runs; `√L` sits between). The title lengths `√L` actually
produces on the two real fixtures must be checked when the generator is first run; if they are
poor, the exponent is changed in `params.ts` and this note updated, never tuned per fixture.

## R-4. Character counting (title ≤ 100, line ≤ 200)

**Decision.** "Characters" means **UTF-16 code units** (JavaScript `string.length`) for both
limits, implemented once as `charCount()` in `src/lib/text/count.ts`. Positions of `<` and `>` are
shown to users as *line L, character C* where C counts **grapheme clusters**
(`Intl.Segmenter` grapheme mode), because that matches what people see; internally offsets stay in
UTF-16 so the one-click fix edits the right place. Bytes are counted as UTF-8 by a hand-written
code-point walk (no allocation) and cross-checked against `TextEncoder` in tests.

**Rationale.** YouTube's own forms are web front-ends that measure with `string.length`; code units
are also the *largest* of the three counts (graphemes ≤ code points ≤ code units), so a title we
accept cannot be rejected by YouTube for being too long. The cost — an emoji-heavy title may be
blocked a few characters early — is visible in the shown count. This is marked
`TODO(YOUTUBE_HELP_CHECK)` alongside the title constant so the owner confirms it.

**Alternatives considered.** Code points (YouTube's API docs do not say which unit; less
conservative); grapheme clusters (best match to human perception but could let a title through that
YouTube rejects).

## R-5. Hashtag token rule

**Decision.**
- **What is one hashtag:** `#` at the start of the text or after whitespace, followed by one or more
  characters from `[\p{L}\p{M}\p{N}_]`. The hashtag ends at the first character not in that set.
  Regex: `/(?<=^|\s)#[\p{L}\p{M}\p{N}_]+/gu`. A `#` followed by a space or punctuation is not a
  hashtag; `C#` and `abc#def` are not hashtags.
- **What is counted toward 60:** every occurrence (duplicates included) in the title plus the
  *full-description copy text* (hook, summary, chapters and hashtag line, after flagged lines are
  left out). Hashtags typed into the hook or summary therefore count. The same total is used for
  both the hashtags target and the full-description target, because YouTube's limit is per video.
- **Space check (FR-016):** each hashtag item in the hashtag editor must match
  `^#[\p{L}\p{M}\p{N}_]+$` after trimming the ends. An item containing any whitespace fails the
  "no spaces" rule. An item without `#`, or with another character such as `-` (which ends a
  hashtag on YouTube), gets an informational note ("YouTube will read this as `#spec`") and does
  not block, because it breaks no published rule.

**Rationale.** Counting every occurrence is stricter than counting distinct tags, so the app never
lets through a video YouTube might strip. The token rule mirrors how YouTube links hashtags.

**Alternatives considered.** Counting only distinct hashtags (less safe); counting only the hashtag
line (ignores YouTube counting the whole description).

## R-6. Video length for plain text without a duration

**Decision.** The *known length* is the entered duration if there is one; else, for SRT/WebVTT,
the largest cue end time; else (plain text) the **last timestamp in the input**, which is a lower
bound. The 30-second blocked state (Story 1, scenario 5) uses the known length. For plain text
without a duration the message says "the transcript shows at least M:SS; if the video is longer,
enter its duration". The chapter cap (`max(3, floor(length_s / 120))`) and the generator's
"10 s before the end" spacing use the same known length; the *validator* for the last chapter is
still skipped with a note (FR-013a), because a lower bound cannot prove the rule holds.

**Rationale.** The last timestamp is the only length the input proves. Using it as the end during
generation is conservative (the last chapter cannot start at the final line), and blocking very
short plain texts matches what the creator can see.

**Alternatives considered.** Treating unknown length as infinite (would allow a chapter on the last
line, and a 20-second plain text would get chapters); always requiring a duration for plain text
(contradicts FR-013a, which only skips one check).

---

## R-7. Format detection and parsing

**Decision.** Order of detection on normalised text:
1. **WebVTT** if the first line starts with `WEBVTT`.
2. **SRT** if any line matches `^\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}`.
3. **Plain-text chapter list** if every non-empty line matches
   `^\s*\[?TS\]?\s+(.+)$` and the rest has ≤ 10 words (FR-006c, shape only).
4. **Plain text with timestamps** if any line starts with `\[?TS\]?` (followed by text or by nothing —
   the YouTube "Show transcript" copy puts the time on its own line).
5. Otherwise **plain text without timestamps**.

`TS` = `(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)` for plain text (`M:SS`, `MM:SS`, `H:MM:SS`, `HH:MM:SS`;
minutes 0–59 when hours are present, seconds 00–59).

- **SRT:** blocks separated by blank lines; cue number line optional; settings after the end time
  ignored; comma or dot separator; tags `<i> <b> <u> <font …>` and `{\anN}` stripped; overlapping
  cues kept with their exact times.
- **WebVTT:** header, `NOTE`, `STYLE` and `REGION` blocks skipped; cue identifiers optional; hourless
  `MM:SS.mmm` accepted; cue settings ignored; all `<…>` tags (`<c.x>`, `<v Name>`, `<00:01.000>`,
  `<ruby>`…) stripped; entities `&amp; &lt; &gt; &nbsp; &lrm; &rlm;` decoded. Rolling auto-captions:
  when a cue's first text line equals the previous cue's last text line, that repeated line is
  dropped (times unchanged).
- **Plain timestamped:** a timestamp line starts a segment; following untimed lines join it until
  the next timestamp. Lines before the first timestamp form an untimed *preamble* segment: usable
  for hook/summary/hashtags, never a chapter start. A segment's end is the next segment's start
  (unknown for the last).
- **Untimed plain:** segments are paragraphs (blank-line separated); if there is only one paragraph,
  lines. Citations say "paragraph N" / "line N".
- **Errors (whole input rejected, nothing partly read):** empty or whitespace-only; contains U+0000
  or more than 1% U+FFFD (or a file that fails `TextDecoder('utf-8', { fatal: true })`) → "not a
  text transcript"; SRT/VTT timing line with an invalid time → error naming the line number;
  SRT/VTT with zero cues → error; larger than 5 MB → size error before decoding (R-9).

**Rationale.** Header and arrow lines make SRT/VTT detection unambiguous; the chapter-list check
runs before the timestamped-transcript check because the spec defines it by shape alone.

**Risk noted.** By FR-006c's shape rule, a plain transcript whose every line is `time + ≤10 words`
is read as a chapter list. The app always says how it read the input (FR-004), so the creator sees
it; the spec deliberately forbids smarter guessing.

## R-8. Tooling and versions

**Decision.** Node.js 24 LTS; TypeScript 5.x in `strict` mode; Vite with `@vitejs/plugin-react`;
React 19 + ReactDOM (the only runtime dependencies); Vitest for unit tests and benchmarks;
`@playwright/test` (Chromium) for the single end-to-end test; `@axe-core/playwright` inside that
test for an automated WCAG scan. Exact versions are pinned in `package.json` / `package-lock.json`
when the project is scaffolded. Build target `es2022`; supported browsers: current and previous
major of Chrome, Edge, Firefox and Safari (all have `Intl.Segmenter`).

**Rationale.** Matches the user's stack; every devDependency is build/test only and never shipped.
**Alternatives considered.** Jest (slower TS setup than Vitest under Vite); Preact (smaller, but the
user chose React); Vitest browser mode for benchmarks (extra dependency; Node runs the same V8).

## R-9. Size limit, file reading and the 5 MB rule

**Decision.** For files, `File.size` is checked against 5 MB (5 × 1024 × 1024 bytes) **before** any
bytes are read. For pasted text, `utf8ByteLength(text)` is checked before parsing. Files are read
with `file.arrayBuffer()` and decoded with `TextDecoder('utf-8', { fatal: true })` in
`src/ui/platform/file.ts`; the pure lib receives a string.
**Rationale.** FR-003 forbids partial reads; checking size first guarantees it.

## R-10. Offline, network and persistence

**Decision.**
- No network code in `src/lib` (enforced by a unit test that scans `src/lib` for `fetch`,
  `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, `import(` of a URL, and
  `document`/`window`).
- Production build injects a Content-Security-Policy `<meta>` via a small inline Vite plugin:
  `default-src 'self'; connect-src 'none'; img-src 'self' data:; object-src 'none'; base-uri 'none';
  form-action 'none'`. Not applied in dev (Vite's HMR needs a socket).
- System font stack only; no web fonts, CDNs or analytics.
- A hand-written service worker (~40 lines, generated at build time with the list of emitted files)
  caches the app shell so a reload works offline (FR-027). Registered only in production.
- No `localStorage`, `sessionStorage`, IndexedDB or cookies anywhere (FR-028); a unit test scans
  `src` for these names.
- Clipboard: `navigator.clipboard.writeText`, falling back to a hidden `<textarea>` +
  `document.execCommand('copy')` when the async API is unavailable.

**Rationale.** CSP turns "makes no request to another site" from a promise into something the
browser enforces; the end-to-end test also fails on any request to another origin (SC-007).

## R-11. Grounding check

**Decision.** `checkGrounding(lineText, sources)` returns the content tokens and numbers of the
line (by comparison key) that are not in the source key set. Sources:
- generated chapter titles, hook and summary lines → the tokens of their cited segments (FR-018);
- generated hashtags → passes if the hashtag body's key equals the concatenated keys of some run of
  consecutive tokens in the cited segment(s) (`#VideoEditing` ← "video editing"); casing exempt;
- edited lines (FR-018a) → the whole transcript plus the title and duration fields (not other edited
  lines, so edits cannot vouch for each other); result is a note only;
- approved, unedited lines → not checked again.
Timestamps are exempt. The source key sets are built once per parse, so a re-check after an edit is
a set lookup per token.

## R-12. Timestamp formatting

**Decision.** Generated times: floor to whole seconds, `M:SS` below 3,600 s and `H:MM:SS` from
3,600 s on. Existing chapter lists keep the written text; validators parse both forms. The duration
field accepts the plain-text `TS` forms.

## R-13. Copy-time evaluation (FR-019, FR-019a, FR-024, FR-024a)

**Decision.** One pure function `evaluateCopyTargets(draft, context)` builds the exact clipboard
text for all five targets (flagged generated lines left out), runs every check on that text, and
returns, per target, `ready | blocked | empty` with reasons, plus notes and the number of left-out
lines. Blocking follows the FR-019a table exactly (encoded as data in
`src/lib/copy/blockingMatrix.ts` and tested row by row). **Flagged-chapter attribution:** when a
chapter rule fails on the copy text and the same rule passes on the chapters with flagged ones put
back, the message names each left-out flagged chapter and says to edit or approve it. The UI calls
the same function on every edit and on every copy, so "ready" on screen and what is copied cannot
disagree.

## R-14. Performance approach

**Decision.** Everything runs synchronously on the main thread: parse + generate + check on a
60-minute transcript is a few thousand cues and linear-time passes (TextTiling is O(gaps × W)).
After an edit only `evaluateCopyTargets` and one line's grounding check run. Vitest benchmarks
(`tests/bench/`) assert < 1 s and < 100 ms on the 64-minute derived fixture; the owner runs them on
the reference M1 MacBook Air and records results. **Fallback:** if the full pipeline exceeds 200 ms
on the reference setup, move generation into a module Web Worker (Vite supports this with no
dependency); edits stay on the main thread. Edit checks run on each input event; they are well
under one frame, so typing is never blocked.

## R-15. Fixtures (Principle V, SC-002a, SC-005, SC-008)

**Decision.** The two real episodes stay untouched in `tests/fixtures/transcripts/`. A committed,
deterministic script (`scripts/derive-fixtures.ts`) writes derived fixtures into
`tests/fixtures/transcripts/derived/`, each recording which real file and which transformation it
came from:

| Derived fixture | From | Covers |
|---|---|---|
| `ep01-hourless.vtt` | ep01 | WebVTT, hourless times, dot separator |
| `ep03-styled.vtt` | ep03 | `<c>`/`<v>` tags, cue settings, NOTE/STYLE blocks, entities |
| `ep03-bom-crlf.srt` | ep03 | BOM + CRLF |
| `ep01-no-numbers.srt` | ep01 | missing cue numbers |
| `ep03-overlap.srt` | ep03 | overlapping cues |
| `ep01-youtube-copy.txt` | ep01 | plain text, timestamp-on-own-line form |
| `ep03-inline.txt` | ep03 | plain text, `MM:SS text` lines |
| `ep03-untimed.txt` | ep03 | no timestamps (paragraphs) |
| `long-64min.srt` | ep01+ep03+ep01, time-shifted | > 1 hour, `H:MM:SS`, benchmark |
| `rolling-ep01.vtt` | ep01 | rolling auto-caption duplication |

Plus small hand-written edge fixtures in `tests/fixtures/edge/` (chapter lists from Story 1
scenarios 3 and 6, < 30 s clip, malformed timing line, empty file, binary file, over-5 MB generated
in the test at run time, not committed). That gives 12 timestamped real-content fixtures for
SC-002a/SC-008.

**Gap — owner action required.** The constitution requires *real* non-English and right-to-left
fixtures. None exist yet. Until the owner adds them (suggested: one RTL episode such as Arabic or
Hebrew, and one Japanese or Chinese episode, with permission to commit), small hand-written
snippets in `tests/fixtures/edge/` cover the parser and word-splitting paths, and are labelled as
synthetic. This must be closed before the feature is called done.

## R-16. Rules module

**Decision.** `src/lib/rules.ts` exports every YouTube rule and app policy as a frozen object:
`{ id, value, kind: 'youtube-rule' | 'app-policy', source: string | null, lastChecked: string }`,
mirroring the constitution's table (values, URLs and `TODO(YOUTUBE_HELP_CHECK)` dates copied
exactly) plus the app policies the spec adds (5 MB input, 200-character line, 3 default hashtags,
chapter cap of one per 2 minutes, 30 s minimum derived as 3 × 10 s). A unit test asserts every
`youtube-rule` has a source URL and every `lastChecked` is a date or the TODO marker; a
`npm run release-check` script exits non-zero while any `TODO(YOUTUBE_HELP_CHECK)` remains
(constitution: no release before re-check). Validators and generators import the values from
`rules.ts` and never repeat them as literals (checked in code review; a unit test greps `src/lib`
outside `rules.ts` for the distinctive literals `5000`, `5_000` and `1024 * 1024`). Generator tuning values (W bounds, 700 ms pause, 15/40 words, 20% language threshold…) live in
`src/lib/generate/params.ts` because they are not rules.

## R-17. Keyboard shortcuts and accessibility

**Decision.** Copy shortcuts `Alt+Shift+H / S / C / T / D` (hook, summary, chapters, hashtags,
description), matched on `event.code` so they work on macOS where Option changes the character;
exposed with `aria-keyshortcuts` and listed in the UI. Every copy button is also a normal focusable
button (Enter/Space). Two live regions: `role="status"` (polite) for parse results and copy
confirmations, `role="alert"` for new blocking failures. Errors linked with `aria-describedby`.
Regenerate confirmation uses the native `<dialog>` with `showModal()` (built-in focus trap). Text
fields use `dir="auto"` for right-to-left text. Theme follows `prefers-color-scheme`, with colour
tokens chosen to meet WCAG 2.2 AA in both; every state has a text label and an icon, never colour
alone.
