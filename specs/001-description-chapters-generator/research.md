# Research: YouTube Description & Chapters Generator

**Feature**: `001-description-chapters-generator` | **Date**: 2026-11-29 | **Plan**: [plan.md](plan.md)

Every decision below is fixed and **deterministic per engine**: the same input (transcript text,
title, duration, edits) always gives the same output in the same JavaScript engine (see "Score
comparison" for why identical output across engines is not promised). Numeric tuning values that are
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
(`i'll`, `re-check`), as ICU does (ICU also keeps the typographic apostrophe `’` inside a word).

**Comparison key.** A token's key is
`token.normalize('NFC').replace(/[‘’]/g, "'").toLowerCase()`: NFC, then the
typographic apostrophes `’` and `‘` become `'` (so `don’t` and `don't` are the same word and both
match the stopword list), then `String.prototype.toLowerCase()`. This is deliberately **simple
lower-casing, not locale lower-casing and not Unicode case folding**: `toLocaleLowerCase` is never
called (so the result does not depend on the browser locale), and no case-folding table is
shipped. Documented consequences, each pinned by a unit test so a change is noticed:
- `ß` and `SS` do not match (`STRASSE` → `strasse`, `Straße` → `straße`);
- `İ` (U+0130) becomes `i̇` (`i` + U+0307), which does not match `i`;
- Greek final sigma follows `toLowerCase`'s context rule (`ΟΔΟΣ` → `οδος`).
These only affect non-English text; with Transcript language Other no word list is used (below).

**Number.** A token whose key matches `^\p{Nd}+([.,]\p{Nd}+)*$`, or, when the Transcript language
is English, whose key is on the English number-word list (plan, "English word lists"). Numbers are
always checked by grounding (R-11).

**Word lists — chosen by the creator (FR-007b).** v1 ships one set of word lists, English,
committed verbatim in [plan.md](plan.md#english-word-lists-srclibtextlangents) and implemented in
`src/lib/text/lang/en.ts`: function-word stopwords, spoken-filler stopwords, number words, the
filler-removal words and phrases (FR-007a) and the abbreviation list (R-2). There is **no language
detection**. The creator picks the Transcript language (`VideoDetails.language`: `'en'` default, or
`'other'`), and `parseTranscript` copies it to `Transcript.language`:
- `'en'`: all English lists apply.
- `'other'`: **no list applies** (constitution II): no stopwords, no number words, no filler
  removal, no abbreviations. Every word token is a content token.
Detection by stopword ratio was rejected: fragile, and untestable without real non-English
fixtures. Text is read, displayed, counted and split into words the same way for both choices.
Adding a language later means adding a pack and a third choice.

**Content token.** With `'en'`, a word token whose key is not on the English stopword list (any of
its three groups); with `'other'`, every word token. Digit numbers are always content tokens. Number words are stopwords for scoring, title
edges and hashtags, but still count as numbers for grounding.

**Score comparison.** Floating-point scores that use `Math.log` or `Math.sqrt` (R-1 cosine,
R-3 salience and title/summary scores) are rounded to 9 decimal places before they are compared, so
the order of additions cannot change a tie. ECMAScript leaves `Math.log` (and the other `Math`
functions) *implementation-approximated*, so the last bits can differ between engines: output is
**deterministic per engine**, not guaranteed identical across engines. Unit and fixture tests run
in Node (V8); the e2e test runs in Chromium (also V8). Hashtag ranking (R-3d) uses only integer
arithmetic and exact cross-multiplied comparisons, so it is identical everywhere. Every sort uses an
explicit comparator and JavaScript's stable `Array.prototype.sort`; ties are always broken by
transcript position (earlier first) unless stated otherwise.

---

## R-1. Topic-change algorithm (FR-006a)

**Decision: TextTiling-style block comparison at R-2 unit starts, with fixed window, wider
smoothing, depth scores, a fixed cutoff, a length-scaled minimum spacing and a fixed greedy
selection order.** Applies only to generated chapters; an existing chapter list (FR-006c) is never
segmented.

1. **Candidates are unit starts only.** The R-2 units (sentences, caption phrases) are built first.
   A unit's *time* is the start time of the segment that holds its first word, so every candidate
   is snapped to a cue start. A *candidate boundary* is unit *k* (k ≥ 1) whose time is strictly
   later than the time of every earlier unit; when two or more units start inside the same segment,
   or times repeat or go backwards, only the first such unit is a candidate (so two chapters never
   share a start time). Units with no time (untimed text, plain-text preamble) are never candidates.
   A candidate never falls mid-phrase or mid-sentence. In a punctuated transcript a sentence that
   begins mid-cue starts its chapter at that cue's start, so the cue's first words (the tail of the
   previous sentence) go to the new chapter; this is the only way to be both at a sentence start
   and at a cue start.
2. **Tokens.** Content tokens (definition above) of each unit, in order, by comparison key. No
   stemming.
3. **Window size.** `W = clamp(floor(T / (2 × cap)), 10, 80)` content tokens, where `T` is the
   total number of content tokens and `cap` is the chapter cap (R-6 / rules module). A 12-minute
   talk (~1,000 content tokens, cap 6) gets W = 80; a 45-second clip gets W = 10.
4. **Block similarity.** At each candidate, the *left block* is the last `W` content tokens before
   the unit and the *right block* the first `W` content tokens from the unit on (fewer near the ends
   of the transcript if fewer exist). Similarity = cosine of the two term-count vectors. A candidate
   where either block is empty has no score and is dropped.
5. **Window movement.** The window moves one candidate (one unit start) at a time.
6. **Smoothing (wider).** Two passes of a centred moving average of width 5 (candidates k−2 … k+2)
   over the scores in order; at the ends, average the neighbours that exist.
7. **Depth score.** For each candidate, climb left while the smoothed score does not decrease to
   reach the left peak, and the same to the right; `depth = (leftPeak − s) + (rightPeak − s)`.
8. **Peaks.** A candidate is a *peak* if its depth is ≥ the previous candidate's depth and > the
   next one's (missing neighbours count as −∞), which picks the rightmost candidate of a plateau.
   Peaks with `depth ≥ mean(depth) − stdev(depth) / 2` (population stdev over all scored
   candidates; Hearst's cutoff) are *strong peaks*.
9. **Minimum spacing.** `spacingS = max(10, floor(knownLengthS / (2 × cap)))` whole seconds, with
   `knownLengthS` = known length (R-6) floored to seconds. Examples: 45 s clip, cap 3 → 10 s;
   12:00 talk, cap 6 → 60 s; `spec-kit-ep01.srt` (21:10, cap 10) → 63 s. Integer arithmetic only.
10. **Selection.** Sort strong peaks by depth (desc), tie → earlier time, then lower unit index.
    Walk the list and accept a candidate if, using its time **floored to whole seconds** (the time
    that will be printed), it is ≥ `spacingS` after `0:00`, ≥ `spacingS` from every accepted
    candidate, and ≥ `spacingS` before the end of the video (end defined in R-6). Stop when
    `cap − 1` are accepted.
11. **Minimum of three.** If fewer than 2 were accepted: pass 2 repeats step 10 over *all* scored
    candidates (not only strong peaks) with the same `spacingS`; pass 3 repeats it over all scored
    candidates with spacing 10 s (YouTube's own minimum). Each pass keeps what earlier passes
    accepted and stops at 2 (passes 2–3 only fill up to the minimum). If 2 still cannot be accepted,
    chapters show the blocked state `not-enough-material` with the measured length (constitution,
    Input & Output Handling).
12. **Chapters.** Chapter 1 starts at `0:00` and covers units from the first one up to the first
    accepted candidate; each accepted candidate (sorted by time) starts the next chapter. Times are
    printed with the generated-timestamp format (FR-012, R-12).

**Rationale.** TextTiling is the textbook lexical-cohesion method, needs no training data or model,
works in any language once text is split into words, and is a few dozen lines of plain code.
Allowing boundaries only at unit starts (instead of at every cue) means a chapter never begins in
the middle of a phrase such as `you get 20 title | ideas`. Auto-captions cut cues by length, not
by meaning: in `spec-kit-ep01.srt`, 315 of the 329 gaps between cues are zero or negative, so a cue
start says nothing about where a phrase starts. Unit-level candidates are still dense (hundreds per
episode), and width-3 single-pass smoothing leaves many shallow local peaks at that density; two
width-5 passes remove that noise without moving real dips by more than a couple of units. A fixed
10-second spacing lets several chapters bunch inside one minute of a long video; spacing of half an
average chapter (`length / cap / 2`) prevents that and is still loose enough for real topic changes
to fit. Flooring
before the spacing checks means selection uses exactly the numbers the validators will later parse
from the copied text, so a generated list cannot fail FR-013 because of rounding. The window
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
  `.` between two digits (`3.5`), or when the word before the `.` is on the English
  abbreviation list (plan, "English word lists": `mr mrs ms dr prof sr jr st vs etc e.g i.e`), or is a single letter.
- **Unpunctuated** (typical auto-captions; `spec-kit-ep01.srt` has 3 punctuation marks in 3,224
  words) → the unit is a *caption phrase*: whole consecutive cues merged in order. At each cue
  boundary, in this order:
  1. **Pause.** If the pause from this cue's end to the next cue's start is ≥ 700 ms, the phrase
     ends.
  2. **Short-cue attachment (before the cap).** Otherwise, if the phrase has ≥ 15 words *and* the
     next cue has ≤ 2 words *and* starts at or before this cue's end (gap ≤ 0 ms: touching or
     overlapping), that next cue is attached to this phrase, and the phrase then ends after it. At
     most one cue is attached per phrase, so a phrase is at most 2 words over the cap from this rule.
  3. **Cap.** Otherwise, if the phrase has ≥ 15 words, it ends.
  4. Otherwise the next cue joins the phrase.

  A phrase never splits a cue. Example from `spec-kit-ep01.srt`: cue 1 (`this is a tool i built for
  youtube creators you type a topic and you get 20 title`, 18 words) is followed with a 0 ms gap by
  cue 2 (`ideas`), so the first phrase ends `…you get 20 title ideas` instead of `…20 title`; the
  same rule keeps `…195 passing tests` together.
- **Untimed plain text without punctuation** → the unit is one input line.

In every case the unit's text is the exact source text with caption line breaks and runs of spaces
joined into single spaces, and the unit cites every segment it overlaps.

**Rationale.** Cue boundaries are the only structure an auto-caption file reliably has, and never
splitting a cue means a unit never cuts a word. Pauses mark phrase ends where the captioner left
them; the 15-word cap keeps units near sentence length so most stay under the 200-character limit.
YouTube's auto-captions often emit a long cue followed, with no gap, by a 1–2 word cue that
finishes the word group (`title` | `ideas`, `passing` | `tests`); applying the cap before looking at
that short cue would end phrases mid-word-group, so the attachment check runs first. The project's
own splitter is fully deterministic across browsers.

**Accepted trade-off.** Hook and summary lines from unpunctuated captions read as lower-case
run-ons (`this is a tool i built for youtube creators you type a topic and you get 20 title ideas`)
and may still stop mid-phrase where no short cue or pause marks the end. That is honest — it is exactly what the transcript says — and the creator can
edit it. Adding punctuation or capitals would break FR-007a's "copied exactly".

**Alternatives considered.** Fixed word windows (would cut across cues mid-word in some caption
styles); `Intl.Segmenter` sentence mode (ICU-version dependent and useless without punctuation);
restoring punctuation with a model (adds words/characters not in the source and a dependency).

## R-3. Run selection: hook, summary, hashtags, chapter titles (FR-006b, FR-007, FR-007a)

Shared: **sections** are the generated chapters' segment ranges; when there are no chapters
(no timestamps, chapters blocked, or chapter-list input) sections are R-3c's summary groups.
`tf(t, sec)` = count of content token `t` in section `sec`; `idf(t) = ln(1 + S / df(t))` with `S`
sections and `df(t)` the number of sections containing `t`; `salience(t, sec) = tf × idf`
(floating point, compared after 9-decimal rounding; deterministic per engine — see "Score
comparison"). Used by R-3b and R-3c only; hashtags (R-3d) use their own integer score.

**Filler removal (FR-007a).** The exact removal list is in the plan ("English word lists"):
`um`, `uh`, `uhm`, `erm`, `ah`, `hmm`, `mm`, `mhm` (removed wherever they appear as whole words,
matched by comparison key) and `you know` (removed only when followed by a comma or at the very end
of the unit, so "do you know the answer" is untouched). The list is used only when the Transcript
language is `'en'`; with `'other'` nothing is removed (FR-007b), so German `um` ("um 8 Uhr") and
Portuguese `um` survive. `er` is deliberately **not** on the list, to stay conservative for
mixed-language captions marked English. Removing a filler also removes one comma directly after it, then
spaces are collapsed. Nothing is re-capitalised. The removal list is separate from the
spoken-filler *stopwords* (`like`, `you`, `know`, `yeah`…): those are never removed from text, they
only stop a word from being scored, starting/ending a title, or becoming a hashtag.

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
comes first. A candidate run is consecutive word tokens inside the window that meets **all** of:
- **Length:** 2 to 8 words for punctuated input; 2 to **5** words for unpunctuated input (R-2).
- **One unit:** all its words are in the same R-2 unit (a run never crosses a unit boundary).
- **No punctuation:** the source text between the first and last word contains only whitespace
  (so a run never crosses a comma or sentence end).
- **No cue pause (unpunctuated input):** it never crosses a cue boundary where the next cue starts
  later than this cue ends (gap > 0 ms). Touching or overlapping cues (gap ≤ 0 ms) may be crossed.
- **Edges:** its first and last tokens are not stopwords (any of the three stopword groups).
- **Substance:** it contains at least 2 *distinct* content-token keys (so `code code` or
  `spec the spec` cannot be a title).

Score =
`Σ salience(token) over the run's content tokens / √L` (L = words in run). Highest score wins;
ties → earlier start, then shorter run. If the winner's key sequence equals an earlier chapter's
title, the next candidate is used. The title text is the exact source substring with whitespace
collapsed. If no candidate exists, the window grows to the whole section; if still none, the title
is empty and the chapter is flagged "no title found in this section" (grounding cannot cite an
empty title), so the copy-time rules of FR-024a apply. **Empty titles never pass validation.**
Approving such a chapter, or editing any chapter's title to empty or whitespace only, does not make
it copyable: the validator `chapters.empty-title` fails with `Chapter {i} has no title. Type a
title after the time, or remove the chapter.`, which blocks the chapters and description targets
(blocking-matrix row `chapters.*`). This applies to generated, edited, approved and user-added
chapters alike; an existing-list line always has a title by FR-006c's shape rule.

**R-3c. Summary (2–5 lines).** Number of groups: with chapters, `clamp(chapters, 2, 5)`; if there
are more than 5 chapters they are joined into 5 contiguous groups of near-equal chapter count (the
first groups take the extra chapters). Without chapters, eligible units are split in order into
`clamp(floor(n / 8), 2, 5)` equal groups (earlier groups take the remainder). In each group the
line is the eligible unit (not used by the hook) with the highest
`Σ salience over its distinct content tokens / √(distinct content tokens)`; ties → earlier. Groups
with no eligible unit give no line. If fewer than 2 lines result, the summary is empty with a note
(FR-010). Lines are shown and copied in transcript order.

**R-3d. Hashtags (3 by default) — scored by salience, not `count × sections`.**

*Candidates.* Content-token unigrams and adjacent bigrams (two content tokens with only whitespace
between them, inside one unit, with two different keys — `dash dash` is not a candidate) where
every token matches `^[\p{L}\p{M}\p{N}_]+$`, is not purely digits, is not a number word, and has
≥ 3 graphemes (≥ 2 for Han, Hiragana, Katakana, Hangul and Thai). A candidate must occur ≥ 2 times.
Stopwords (all three groups, including spoken fillers such as `like`, `yeah`, `know`) are never
candidates or bigram halves.

*Salience (frequency vs spread).* For candidate `x` with `n` occurrences spread over `s` sections
(R-3 shared; `1 ≤ s ≤ S`), `salience(x) = n² / s` — frequency times average density per section it
appears in. A word used often *and* concentrated scores higher than one sprinkled thinly across the
whole video; a true video-wide topic still wins because `n` is squared. Comparison is exact integer
cross-multiplication (`a.n² × b.s` vs `b.n² × a.s`), never floating point.

*Compound bigrams beat their own unigrams.* A bigram with count `c` and component counts `a ≥ b` is
a *compound* when `c ≥ 3`, `2c ≥ b` (the rarer word appears in this bigram at least half the time)
and `4c ≥ a` (the bigram is at least a quarter of the commoner word's uses). A compound's rank key
is the highest salience among itself and its two component unigrams; a non-compound bigram's rank
key is its own salience. So `spec kit` (12 uses; `kit` 12, `spec` 39 in `spec-kit-ep03.srt`) ranks
where `spec` would, and wins the tie against it.

*Order and acceptance.* Sort by rank key desc; tie → bigram before unigram, then higher own
salience, then earlier first occurrence. Accept in order, skipping any candidate that shares a key
with an already accepted candidate (so `spec` is skipped once `spec kit` is in, and `spec file`
too), and anything whose key sequence equals a hashtag already in the title. Take
`min(defaultCount, cap, 60 − titleHashtags)`.

*Text and citation.* `#` + each word's most frequent surface form in the transcript (tie → first
seen) with its first character upper-cased and the rest unchanged, joined without spaces
(`#SpecKit`, `#YouTube`). Each hashtag cites the segment(s) of its first occurrence.

*Check on the real fixtures (planning simulation, 6 equal-time sections, not a tuning target).*
`spec-kit-ep01.srt` → `#Code #SpecKit #Stage`; `spec-kit-ep03.srt` → `#SpecKit #Constitution
#Transcript`. Under the old `count × sections` score ep03 gave `#Spec` and never `#SpecKit`.

**Rationale.** Every choice is a pure function of token counts and positions, so output is
reproducible and explainable; all text is copied, so grounding holds by construction and the
grounding check (R-11) is a safety net, not a filter that silently discards output.

**Alternatives considered.** TextRank/LexRank (iterative, harder to explain, little gain on single
videos); title-keyword overlap for the hook (rejected: rewards keyword stuffing and ignores the
creator's actual opening); `√L` vs `L` normalisation for titles (dividing by `L` favours 2-word
runs, no normalisation favours 8-word runs; `√L` sits between). For unpunctuated input `√L` alone
is not enough: with no commas to stop a run, 6–8 word runs are fragments of run-on speech that
run across clause and cue boundaries, so the run rule itself is fixed now — 5-word cap, no
crossing a cue pause or unit boundary, ≥ 2 distinct content tokens — rather than left to be checked
later. `count × sections` for hashtags (rejected: rewards words that are merely everywhere, and a
unigram always outscores the bigram it belongs to, so `#SpecKit` could never appear); TF-IDF for
hashtags (rejected: with sections as documents, idf punishes exactly the video-wide topic a hashtag
should name).

## R-4. Character counting (title ≤ 100, line ≤ 200)

**Decision.** "Characters" means **UTF-16 code units** (JavaScript `string.length`) for both
limits, implemented once as `charCount()` in `src/lib/text/count.ts`. Positions of `<` and `>` are
shown to users as *line L, character C* where C counts **grapheme clusters**
(`Intl.Segmenter` grapheme mode), because that matches what people see; internally offsets stay in
UTF-16 so the one-click fix edits the right place. Bytes are counted as UTF-8 by a hand-written
code-point walk (no allocation) and cross-checked against `TextEncoder` in tests.

**Rationale.** Which unit YouTube counts is not documented, so the plan does not assume one. Code
units are the *largest* of the three counts (graphemes ≤ code points ≤ code units), so whichever
unit YouTube uses, a title we accept cannot be rejected for being too long. The cost — an
emoji-heavy title may be blocked a few characters early — is visible in the shown count. The unit
stays marked `TODO(YOUTUBE_HELP_CHECK)` alongside the title constant until the owner confirms it
against YouTube; `release-check` keeps release blocked until then.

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
- **Checked per item, not on the copy text.** `hashtags.no-spaces` is an *item-level* rule: the
  hashtags copy text joins items with single spaces, so once joined, a space inside an item
  (`#video editing`) cannot be told apart from the separator. `validateHashtagItems` therefore runs
  on the included hashtag items of the draft, and `evaluateCopyTargets` combines its result with
  the text-level validators (lib-api guarantee 3).

**Rationale.** Counting every occurrence is stricter than counting distinct tags, so the app never
lets through a video YouTube might strip. The token rule mirrors how YouTube links hashtags.

**Alternatives considered.** Counting only distinct hashtags (less safe); counting only the hashtag
line (ignores YouTube counting the whole description).

## R-6. Video length for plain text without a duration

**Decision.** The *known length* is the entered duration if there is one; else, for SRT/WebVTT,
the largest cue end time; else (plain text) the **last timestamp in the input**, which is a lower
bound. The 30-second blocked state (Story 1, scenario 5) uses the known length. For plain text
without a duration the message says "the transcript shows at least M:SS; if the video is longer,
enter its duration". The chapter cap (`max(3, floor(length_s / 120))`), the generator's minimum
spacing (R-1 step 9) and its "spacing before the end" check use the same known length; the
*validator* for the last chapter is still skipped with a note (FR-013a), because a lower bound
cannot prove the rule holds.

**Scope: generated chapters only.** The two blocked states `too-short` (known length < 30 s) and
`not-enough-material` (R-1 step 11) apply only when the app *generates* chapters. An existing
chapter list (FR-006c) is never replaced by a blocked state, whatever the video length: it is
always kept exactly as written, shown, and checked by every FR-013 validator, and each failure
(for example `chapters.min-length` on a 20-second video) is reported with its normal message and
blocks the chapters and description targets through the matrix like any other chapter failure.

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
   `^\s*\[?TS\]?\s+(.+)$` and the rest has ≤ 10 word tokens (FR-006c, shape only; word tokens as
   in the shared definitions, independent of the Transcript language).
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
- **Errors (whole input rejected, nothing partly read):** empty or whitespace-only; **UTF-16
  file** — the bytes start with a UTF-16 BOM (`FF FE` or `FE FF`), or, with no BOM, at least 40% of
  the first 512 bytes are `00` → code `utf16`, message `This file is saved as UTF-16 text. Save it
  as UTF-8 and load it again.` (checked on the raw bytes by the pure `checkFileEncoding` before
  decoding, because Windows tools such as Notepad and some caption exporters write SRT as UTF-16,
  and a generic "not a text transcript" message would not tell the creator what to do); contains
  U+0000 or more than 1% U+FFFD (or a file that fails `TextDecoder('utf-8', { fatal: true })`) →
  "not a text transcript"; SRT/VTT timing line with an invalid time → error naming the line number;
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

**Decision.** `checkGrounding(lineText, sources)` returns the content tokens and numbers (digit
numbers *and* English number words such as `twenty`, even though number words are stopwords for
scoring) of the line, by comparison key, that are not in the source key set. Sources:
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
disagree. Item-level validators (`hashtags.no-spaces`, `hashtags.shape`) run on the included items
the copy text was built from; all others run on the copy text itself.

## R-14. Performance approach

**Decision.** Everything runs synchronously on the main thread: parse + generate + check on a
60-minute transcript is a few thousand cues and linear-time passes (TextTiling is O(gaps × W)).
After an edit only `evaluateCopyTargets` and one line's grounding check run. Vitest benchmarks
(`tests/bench/`) assert < 1 s and < 100 ms on the 64-minute derived fixture; the owner runs them on
the reference M1 MacBook Air and records results. **Fallback:** if the full pipeline exceeds 200 ms
on the reference setup, move generation into a module Web Worker (Vite supports this with no
dependency); edits stay on the main thread. Edit checks run on each input event; they are well
under one frame, so typing is never blocked.

**Browser timing assertion (Chromium).** Node benchmarks do not measure React rendering or the
browser's `Intl.Segmenter`, so the e2e test also asserts the budgets in Chromium against the
production build. The UI places `performance.mark()` calls in `src/ui/platform/perf.ts` (standard
User Timing API; no network, no storage, nothing shown to the user): `generate:start` on the
Generate action and `generate:end` in the effect after the five copy states are committed;
`edit:start` on an edit's input event and `edit:end` after its re-check is committed. The test
loads `long-64min.srt`, reads `performance.getEntriesByName(...)` via `page.evaluate`, and asserts
`generate` < 1,000 ms and the median of 10 `edit` measures < 100 ms. The Node benchmark on the
reference M1 MacBook Air remains the constitution's measurement of record; if the CI machine is
slower than the reference setup, a Chromium timing failure is still a failure to investigate, not a
number to relax.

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
in the test at run time, not committed). That gives 12 timestamped fixtures derived from 2 real
transcripts (the 2 real files plus 10 derived ones), which meets SC-002a ("at least 10 fixtures
derived from at least 2 real transcripts").

**Honest state of the fixture set.** Only **2 real transcripts** exist, both English, both by the
creator (`spec-kit-ep01.srt` unpunctuated auto-captions, `spec-kit-ep03.srt` punctuated). There
are **no non-English and no right-to-left fixtures** of any kind. The 10 derived files above are
format variations of those 2 episodes, not new content: they test parsing, not generation quality
across speakers or languages. Under constitution v1.2.0 (pending owner approval) real transcripts
are required for the creator's own language (English: met), and labelled synthetic fixtures are
allowed for non-English and RTL. The plan's Principle V gate is conditional on that approval and on
the blocking requirement below.

**Blocking task-level requirement (must appear in `tasks.md`, before the fixtures-suite and
generator tasks, and gates "feature done").**
1. Add at least one **non-English** fixture written without spaces between words (Japanese or
   Chinese) and at least one **right-to-left** fixture (Arabic or Hebrew), each a timed SRT or
   WebVTT file of ≥ 2 minutes, plus one untimed plain-text version of the RTL one.
2. Real transcripts are preferred (with permission to commit). **Synthetic fixtures are acceptable
   for the non-English/RTL cases** (constitution v1.2.0, Principle V) if they are labelled: the filename contains `synthetic`
   (`tests/fixtures/transcripts/synthetic-ar-01.srt`), the first cue or a `NOTE` block says
   "synthetic fixture, written for tests", and `tests/fixtures/README.md` lists each one with who
   wrote it and how.
3. The fixtures suite must run SC-002a, SC-005 and SC-008 on them, plus: byte counts equal
   `TextEncoder` output, `<`/`>` positions are reported in graphemes, word splitting of the
   no-space language matches a hand-checked expected token list, and `dir="auto"` display is covered
   by the e2e test or the manual smoke check.
4. The task cannot be marked done, and the feature cannot be declared done, until these files are
   committed and green. Small hand-written snippets in `tests/fixtures/edge/` remain for unit-level
   parser cases but do **not** satisfy this requirement.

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
outside `rules.ts` for the distinctive literals `5000`, `5_000` and `1024 * 1024`). Generator tuning values (listed below) live in
`src/lib/generate/params.ts` because they are not rules. Full list of `params.ts` values: W bounds
10/80; smoothing width 5 × 2 passes; spacing divisor `2 × cap` with 10 s floor; 700 ms pause;
15-word phrase cap; short-cue attachment ≤ 2 words at gap ≤ 0 ms; 1 terminator per 50 words;
title window 40 words / 5 segments; title run 2–8 words (2–5 unpunctuated); ≥ 2 distinct content
tokens per title; compound-bigram ratios `2c ≥ b`, `4c ≥ a`, `c ≥ 3`; hook opening region 60 s;
eligible unit ≥ 4 words / ≥ 3 content tokens. (There is no language-detection threshold: the creator
chooses the language, FR-007b.)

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
