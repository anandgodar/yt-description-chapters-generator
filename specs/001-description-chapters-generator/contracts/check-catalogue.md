# Contract: checks, messages and the blocking matrix

Every rule is a named pure validator (constitution I). Constants come from `src/lib/rules.ts`.
Every failure message says **which rule**, **where**, and **how to fix** (FR-017); tests assert
the exact message text. `{…}` are placeholders.

## Rule catalogue

| Rule id | Kind | Validator | Fails when | Message (template) |
|---|---|---|---|---|
| `title.required` | YouTube | `validateTitle` | title empty after trim | `Enter the video title. It's needed to count hashtags and is required before anything can be copied.` |
| `title.max-length` | YouTube | `validateTitle` | > 100 chars (R-4) | `The title is {n} characters; YouTube allows 100. Remove {n-100} characters.` |
| `title.banned-chars` | YouTube | `validateTitle` | contains `<`/`>` | `The title has "{c}" at character {pos}. YouTube does not allow < or > in titles. Remove it.` |
| `chapters.first-at-zero` | YouTube | `validateChapters` | first time ≠ 0 | `Chapter 1 starts at {t}. YouTube needs the first chapter at 0:00. Change chapter 1's time to 0:00.` |
| `chapters.min-count` | YouTube | `validateChapters` | < 3 lines | `There are {n} chapters. YouTube needs at least 3. Add {3-n} more.` |
| `chapters.min-length` | YouTube | `validateChapters` | next − this < 10 s | `Chapter {i} is {s} seconds long. Each chapter must be at least 10 seconds. Move chapter {i+1} to {t} or later, or remove one of them.` |
| `chapters.ascending` | YouTube + App policy | `validateChapters` | time ≤ previous | `Chapter {i} ({t}) is not after chapter {i-1} ({t0}). Times must go up with no repeats. Change chapter {i}'s time or move it.` |
| `chapters.bad-time` | YouTube | `validateChapters` | line has no valid leading timestamp | `Chapter {i} does not start with a time like 4:15. Type the start time before the title.` |
| `chapters.empty-title` | App policy | `validateChapters` | included chapter line has a time but no title text (empty or whitespace only) — whether generated-then-approved, edited or user-added | `Chapter {i} ({t}) has no title. Type a title after the time, or remove the chapter.` |
| `chapters.last-before-end` | App policy | `validateChapters` | end − last < 10 s | `Chapter {i} starts at {t}, {s} seconds before the end ({end}). The last chapter must start at least 10 seconds before the end.` |
| `chapters.last-before-end` (skipped) | App policy | `validateChapters` | `end` is null | *Note:* `The last-chapter check was skipped: plain text has no end time. Enter the video duration to turn it on.` |
| `description.max-bytes` | YouTube | `validateDescriptionBytes` | > 5,000 UTF-8 bytes | `The description is {b} bytes; YouTube allows 5,000. It is {b-5000} bytes over. Characters outside basic English take 2–4 bytes each.` |
| `text.banned-chars` | YouTube | `validateBannedChars` | `<`/`>` in a block | `The {block} has "{c}" at line {l}, character {pos}. YouTube does not allow < or > in descriptions. Remove it or use the fix.` (fix: replace with `‹`/`›`) |
| `hashtags.max-total` | YouTube | `validateHashtagTotal` | title + description > 60 (R-5) | `There are {n} hashtags ({t} in the title, {d} in the description). When a video has more than 60, YouTube ignores all of them. Remove {n-60}.` |
| `hashtags.no-spaces` | YouTube | `validateHashtagItems` (**per item**) | an included item has whitespace after trimming its ends | `Hashtag {i} ("{text}") has a space. Hashtags can't contain spaces. Join the words, like #VideoEditing.` |
| `hashtags.shape` | note | `validateHashtagItems` (**per item**) | no `#`, or other char ends it | *Note:* `YouTube will read hashtag {i} as "{read}".` |
| `grounding.flagged` | Constitution II | `checkGrounding` | generated line has missing words | *Label:* `Not found in the cited transcript: {words}. This line is left out of copies until you edit or approve it.` |
| `grounding.edited-note` | Constitution II | `checkGrounding` | edited line has missing words | *Note:* `Not found in the transcript or your fields: {words}.` |
| `duration.invalid` | field | `parseDuration` | bad duration text | `Enter the duration like 12:30 or 1:02:03.` |
| `duration.short` | note | — | duration < last cue end | *Note:* `The duration ({d}) is shorter than the transcript's last cue ({c}). The duration you entered is used.` |

Chapter-list attribution (FR-024a): when a chapter rule fails on the copy text and passes with left-out
flagged chapters restored, the message gets the suffix
`This happens because chapter {k} ("{title}") is flagged and left out. Edit or approve chapter {k} to include it.`

Item-level rules (`hashtags.no-spaces`, `hashtags.shape`) run on the included hashtag items, not on
the joined copy text (lib-api guarantee 3); every other rule runs on the exact copy text.

Blocked chapter states (not copyable, shown instead of the list). **`too-short` and
`not-enough-material` apply only to generated chapters.** An existing chapter list (FR-006c) is never
replaced by a blocked state: it is always kept as written, and its rule failures are reported with
the normal `chapters.*` messages above and block through the matrix. The states:
- `no-timestamps`: `Chapters can't be made without timestamps. This transcript has none, so no chapters were made.`
- `too-short`: `Chapters need at least 3 sections of 10 seconds, so the video must be at least 30 seconds. This one is {len}.` (plain text without duration: `…the transcript shows at least {len}; if the video is longer, enter its duration.`)
- `not-enough-material`: `There isn't enough spoken material to place 3 chapters at least 10 seconds apart.`

## Blocking matrix (FR-019a, encoded in `src/lib/copy/blockingMatrix.ts`)

| Rule id | hook | summary | chapters | hashtags | description |
|---|---|---|---|---|---|
| `title.*` | ✕ | ✕ | ✕ | ✕ | ✕ |
| `chapters.*` (fail) | | | ✕ | | ✕ |
| `chapters.last-before-end` (skipped) | | | note | | note |
| `description.max-bytes` | | | | | ✕ |
| `text.banned-chars` in hook | ✕ | | | | ✕ |
| `text.banned-chars` in summary | | ✕ | | | ✕ |
| `text.banned-chars` in chapter title | | | ✕ | | ✕ |
| `text.banned-chars` in hashtag | | | | ✕ | ✕ |
| `hashtags.max-total` | | | | ✕ | ✕ |
| `hashtags.no-spaces` | | | | ✕ | ✕ |
| `grounding.flagged` | | | | | (line left out) |
| `grounding.edited-note`, `hashtags.shape`, `duration.short` | | | | | note |

A unit test iterates this table and asserts, for each row, that exactly the marked targets are
blocked and no others.
