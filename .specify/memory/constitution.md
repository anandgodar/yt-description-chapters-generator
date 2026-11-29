<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.0.0 (revised in place before ratification)
Bump rationale: 1.0.0 has not been committed and nothing has been built. The owner asked for the
first version to be fixed in place after an independent review, so no bump is applied. Any change
after this file is committed follows the Governance versioning rules.

Modified principles:
  - I. YouTube Rules Are Requirements: 5,000 UTF-8 bytes (not characters); `<` and `>` banned;
    hashtag rule reworded (all ignored above 60, title hashtags count, no spaces); default cap and
    last-chapter check labelled as app policy; constants table with sources and check dates.
  - II. Grounded in the Transcript: operational definition of "grounded"; extractive rule-based
    generator; definition of "usable"; ungrounded lines flagged and excluded from copy.
  - III. Local-First and Private: AI step may use the user's own key or a localhost endpoint;
    keys kept for the session only by default; no third-party requests, including fonts; drafts
    do not persist by default.
  - VI. Simple and Fast: named reference setup; < 1 s for 60 minutes; < 100 ms re-validation.
Added sections:
  - Input & Output Handling (required behaviour for edge cases)
Removed sections: none

Dependent templates: not modified (they read this file at runtime, per command scope).
  - .specify/templates/plan-template.md — Constitution Check reads Principles I–VII ⚠ review at /speckit-plan
  - .specify/templates/spec-template.md — no change required
  - .specify/templates/tasks-template.md — Principle V requires parser/validator test tasks first

Deferred TODOs:
  - TODO(YOUTUBE_HELP_CHECK): the YouTube Help pages for chapters, hashtags and description
    could not be read on 2026-11-29 (requests were redirected to a Google block page). Their
    "checked" dates are left open. The project owner must read them by hand and fill in the date
    before the first release. Only the YouTube Data API reference was read (2026-11-29).

Judgment calls for review:
  - Output timestamp format is chosen per timestamp: M:SS below 1:00:00, H:MM:SS from 1:00:00 on.
  - Reference setup is an Apple M1 MacBook Air (8 GB RAM) with the current stable Chrome.
  - Maximum input size is 5 MB (app policy).
  - Hashtag words count as grounded when they appear in the cited segment, joined without spaces.
-->

# YouTube Description & Chapters Generator Constitution

## Core Principles

### I. YouTube Rules Are Requirements (NON-NEGOTIABLE)

YouTube's published rules for chapters, descriptions and hashtags are hard requirements. Output
that breaks any of them MUST NOT be presented as ready to copy. Every rule below is marked either
**YouTube rule** (published by YouTube) or **App policy** (this project's choice, stricter than
YouTube or filling a gap YouTube leaves open).

- **YouTube rule:** the first chapter MUST start at `0:00`.
- **YouTube rule:** there MUST be at least 3 chapters.
- **YouTube rule:** every chapter MUST be at least 10 seconds long.
- **YouTube rule:** chapter timestamps MUST be in ascending order.
- **App policy:** timestamps MUST be strictly ascending, with no duplicates.
- **App policy:** the last chapter MUST start at least 10 seconds before the end of the video.
  YouTube does not publish this as a rule; it is how this app applies the 10-second minimum to
  the last chapter. The end is the video duration if the user gives one. Otherwise it is the end
  time of the final transcript cue.
- **YouTube rule:** the full description, chapters and hashtags included, MUST be 5,000 bytes or
  fewer when encoded as UTF-8. The app MUST count bytes, not characters. (A character outside
  ASCII takes 2 to 4 bytes.)
- **YouTube rule:** the description MUST NOT contain the characters `<` or `>`. The validator MUST
  report the position of each one. The app MAY offer a one-click fix but MUST NOT change the text
  silently.
- **YouTube rule:** if a video has more than 60 hashtags in total, YouTube ignores all of them.
  Hashtags in the title count toward the 60. The app MUST count the hashtags in its output plus any
  in a title the user enters, and MUST block copying when the total is over 60.
- **YouTube rule:** a hashtag MUST NOT contain spaces.
- **App policy:** the app MUST suggest at most 15 hashtags by default. The user MAY raise this, but
  never past the 60 total above.
- Every rule MUST be a named, pure validator function in code. Each failure MUST return a
  plain-language message that says which rule failed, where (chapter number, byte count, or
  position), and how to fix it. That message MUST be shown to the user.
- All rule constants MUST live in one module. Each constant MUST record its source URL, whether it
  is a YouTube rule or app policy, and the date it was last checked.

Sources for the constants:

| Constant | Value | Source | Last checked |
|---|---|---|---|
| First chapter start | `0:00` | YouTube Help, "Video chapters", support.google.com/youtube/answer/9884579 | TODO(YOUTUBE_HELP_CHECK) |
| Minimum chapters | 3 | YouTube Help, "Video chapters" (as above) | TODO(YOUTUBE_HELP_CHECK) |
| Minimum chapter length | 10 s | YouTube Help, "Video chapters" (as above) | TODO(YOUTUBE_HELP_CHECK) |
| Last chapter start before end | 10 s | App policy | n/a |
| Description length | 5,000 bytes (UTF-8) | YouTube Data API reference, "Videos" resource, `snippet.description`, developers.google.com/youtube/v3/docs/videos; YouTube Help, "Add video details", support.google.com/youtube/answer/57404 | API reference: 2026-11-29; Help: TODO(YOUTUBE_HELP_CHECK) |
| Banned description characters | `<` `>` | YouTube Data API reference (as above) | 2026-11-29 |
| Hashtags before all are ignored | more than 60, title included | YouTube Help, "Use hashtags for YouTube search", support.google.com/youtube/answer/6390658 | TODO(YOUTUBE_HELP_CHECK) |
| No spaces in a hashtag | — | YouTube Help, hashtags page (as above) | TODO(YOUTUBE_HELP_CHECK) |
| Default hashtag cap | 15 | App policy | n/a |

Rationale: if YouTube silently drops the chapters or hashtags, the tool has failed the creator,
however good the text is.

### II. Grounded in the Transcript (NON-NEGOTIABLE)

The transcript, plus any fields the user types in, is the only source of truth.

- **Definition of grounded:** a generated chapter title or summary line is grounded only if every
  content word and every number in it appears in the transcript segment (or segments) that it
  cites. A content word is any word not in the stopword list for the transcript's language. If no
  stopword list exists for that language, every word is a content word. Words are compared after
  Unicode NFC normalization and case folding.
- Exempt from the check: timestamps, and the casing of hashtags. A hashtag is grounded if its
  words appear in the cited segment; the hashtag joins them without spaces (`#VideoEditing` from
  "video editing").
- Text the user typed into a field counts as a source, the same as the transcript.
- The rule-based generator is therefore **extractive**: it MUST build titles and summary lines only
  from words and numbers in the cited segment. It MUST NOT paraphrase with new words.
- **Definition of usable:** output is usable only if it passes every YouTube-rule validator
  (Principle I) and every line passes the grounding check.
- Every chapter title MUST map to a timestamp in the transcript. Every summary line MUST keep a
  reference to the segment or segments it cites. That reference MUST be visible to the user (for
  example, by jumping to the source segment).
- A line that fails the grounding check MUST be flagged with a visible label that says which
  words or numbers were not found. It MUST be left out of every copied output until the creator
  edits it or approves it. An edited or approved line counts as the creator's own text.
- If there is not enough material for a section, the app MUST leave it empty or ask the user. It
  MUST NOT fill the gap with made-up content.
- Output from the optional AI step (Principle III) MUST pass the same grounding check under the
  same rules.

Rationale: a creator publishes this description under their own name. Made-up claims or links
damage their trust with viewers and can break YouTube policy. A check anyone can run beats a
promise.

### III. Local-First and Private

- The app MUST work fully offline after it first loads: no account, no sign-in, no API key, and no
  server-side processing.
- The app MUST NOT make any network request to a third party, at any time, unless the user has
  turned on the optional AI step and the request goes to the endpoint they chose. This includes
  fonts, analytics, telemetry, error reporting, CDNs, and remote scripts or styles. All assets MUST
  be served from the app's own origin, or system fonts MUST be used.
- An optional AI step MAY exist only if all of these hold:
  - it is off by default and the user turns it on explicitly;
  - it uses either an API key the user provides, or a local endpoint on `localhost`, `127.0.0.1`
    or `::1`;
  - the UI states clearly what will be sent and to which endpoint, before anything is sent;
  - by default, the key is kept in memory for the current session only and is gone when the tab
    closes. Saving it on the user's machine MUST be a separate, explicit choice, and the user MUST
    be able to clear it.
- Drafts (transcripts, generated text and edits) MUST NOT be saved in the browser or on disk by
  default. Any local saving MUST be an explicit opt-in that the user can clear.
- The default rule-based generator MUST give usable output (Principle II) by itself.

Rationale: transcripts are often unreleased and private. Privacy has to be the default, not an
opt-in.

### IV. The Creator Stays in Control

- Every generated line (chapter titles, timestamps, summary lines, hashtags) MUST be editable before
  copying. The validators and the grounding check MUST run again on every edit.
- The app MUST NOT post, upload, or publish anything to YouTube or any other service.
- Copying each output (chapters, description, hashtags, or everything at once) MUST take one click
  or one key press. It MUST give clear feedback that the copy worked, and MUST say how many flagged
  lines were left out.
- An edit the user makes MUST NOT be overwritten without warning when the output is generated again.

Rationale: the tool writes the first draft. The creator has the final say.

### V. Test What Matters

- The transcript parsers (SRT, WebVTT, and plain timestamped text such as `0:00`, `00:00`,
  `1:02:03`), every YouTube-rule validator, and the grounding check MUST have unit tests before
  any UI polish work starts.
- Tests MUST use real transcript fixtures stored in the repository, including messy real-world
  cases: BOM, CRLF line endings, missing cue numbers, overlapping cues, VTT styling and positioning
  tags, SRT comma and VTT dot separators, hourless VTT timestamps, timestamps over an hour, text
  with no timestamps, non-English and right-to-left text, input over the size limit, and empty or
  malformed input.
- Every validator MUST have at least one passing case and one case for each way it can fail. The
  tests MUST check the failure message the user sees. The byte-limit tests MUST include
  multi-byte text where the character count is under 5,000 but the byte count is over.
- A bug found in a parser or validator MUST get a failing fixture or test before it is fixed.
- Tests for the generation pipeline MUST check that every output line passes the grounding check
  against the segment it cites, and that flagged lines are left out of the copied output.

Rationale: parsing and rule checking are where silent errors hurt creators. UI polish counts for
nothing if the timestamps are wrong.

### VI. Simple and Fast

- The product MUST be a single-page app that ships as static files and needs no backend.
- Every runtime dependency MUST be justified in the plan. If a few lines of plain code or a browser
  API does the job, use that instead.
- **Reference setup:** an Apple M1 MacBook Air with 8 GB RAM, running the current stable Chrome,
  on mains power, with no other heavy apps open.
- On the reference setup, for a 60-minute transcript fixture:
  - parsing, generation (without the optional AI step), validation and the grounding check
    together MUST finish in under 1 second;
  - re-running validation and the grounding check after a single edit MUST finish in under
    100 ms.
- Both numbers MUST be measured by an automated benchmark with the fixture. Heavy work MUST NOT
  block typing.

Rationale: creators use this right before they publish. It has to be quick and has to keep
working for years without upkeep.

### VII. Accessible

- Every action (load a transcript, edit, approve a flagged line, regenerate, copy, toggle the AI
  step) MUST work with the keyboard alone, with a visible focus indicator and a logical tab order.
- Text and interactive elements MUST meet WCAG 2.2 AA contrast, in both light and dark themes.
- Status messages (parse results, rule failures, grounding flags, copy confirmations, AI progress)
  MUST be announced to screen readers through ARIA live regions. Errors MUST be linked to the field
  they apply to.
- Information MUST NOT be shown by color alone. Rule failures and grounding flags need text and an
  icon or label.
- Form controls MUST have accessible names. The app MUST be usable at 200% zoom and on narrow
  screens.

Rationale: creators include people who use assistive technology, and clear status messages help
every user.

## Technical Constraints & Performance Standards

- Supported inputs: `.srt`, `.vtt`, and plain text, either pasted or loaded from a local file.
  Files MUST be read in the browser and never uploaded.
- Outputs: a chapters block, a description built from the transcript, and a hashtag line, each
  validated under Principle I and checked under Principle II.
- Architecture: parsers, generators, validators and the grounding check MUST be pure modules with
  no UI or DOM dependency, so they can be tested and benchmarked on their own.
- Performance budget: see Principle VI.
- Network: see Principle III. The default build MUST make no request to any host other than its
  own origin, and none at all after it loads.

## Input & Output Handling

These behaviours are required. Values marked **App policy** are this project's choices.

- **Transcripts without timestamps:** the app MUST say clearly that chapters cannot be made
  without timestamps, and MUST NOT guess or invent timestamps. It MAY still build a description;
  summary lines then cite paragraphs or lines of the input.
- **Video too short for chapters:** if the video (the duration the user gave, or the final cue's
  end time) is shorter than 30 seconds, three 10-second chapters cannot fit. The app MUST show a
  blocked state for chapters that explains this rule and the measured length, and MUST NOT offer
  chapters to copy. The same blocked state applies if there is not enough material for three
  valid chapters.
- **Output timestamp format:** timestamps below one hour MUST be written as `M:SS` (`0:00`,
  `9:05`, `59:59`). Timestamps of one hour or more MUST be written as `H:MM:SS` (`1:00:00`,
  `1:02:03`).
- **Input timestamp formats:** parsers MUST accept SRT timestamps with a comma before the
  milliseconds (`00:01:02,500`), WebVTT timestamps with a dot (`00:01:02.500`), and WebVTT
  timestamps without hours (`01:02.500`). Plain text MUST accept `M:SS`, `MM:SS` and `H:MM:SS`.
- **Maximum input size (App policy):** 5 MB per transcript. Larger input MUST be rejected with a
  message giving the limit and the actual size. The app MUST NOT parse part of it silently.
- **Non-English text:** all text MUST be handled as Unicode. Byte counts MUST use UTF-8 encoding.
  Word splitting for the grounding check MUST work for languages written without spaces (for
  example, with `Intl.Segmenter`). Right-to-left text MUST display correctly. No step may assume
  ASCII or English.
- **Draft persistence:** drafts are not saved by default (Principle III). Closing or reloading the
  tab loses them unless the user has opted in to local saving.

## Development Workflow & Quality Gates

- Every feature plan MUST include a Constitution Check against Principles I–VII and the Input &
  Output Handling section. Any deviation MUST be recorded in the plan's Complexity Tracking table
  with a reason.
- Task order MUST put parser, validator and grounding tests and fixtures before UI polish tasks
  (Principle V).
- A change MUST NOT merge unless:
  1. all unit tests pass, including parser fixtures, validator failure messages and grounding
     checks;
  2. both performance benchmarks pass (Principle VI);
  3. there are no new third-party network requests (Principle III);
  4. a keyboard-only and screen-reader smoke check has been done for any UI change;
  5. any new runtime dependency is justified in the plan.
- A release MUST NOT ship until every YouTube-rule constant has been re-checked against its
  YouTube Help source and the "last checked" date in the rules module has been updated.

## Governance

- This constitution overrides any other practice or guidance in this repository. Where they
  conflict, this document wins.
- Amendments are made through `/speckit-constitution`. They MUST state the change, the reason, and
  the version bump, and MUST include a Sync Impact Report for review. The project owner MUST
  approve every amendment before it is committed.
- Versioning follows semantic versioning:
  - MAJOR: a principle is removed or redefined in a way that breaks compatibility.
  - MINOR: a new principle or section is added, guidance is expanded in a meaningful way, or any
    YouTube-rule constant changes (value, source or YouTube-rule/app-policy label).
  - PATCH: clarifications, wording, or typo fixes that do not change meaning, including updating a
    "last checked" date when the value is unchanged.
- Compliance: every plan (`/speckit-plan`), task list (`/speckit-tasks`), and review MUST check
  alignment with this constitution. `/speckit-analyze` findings that conflict with a principle
  are CRITICAL.

**Version**: 1.0.0 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
