<!--
Sync Impact Report (v1.2.0)
===========================
STATUS: PENDING OWNER APPROVAL. Governance requires the project owner to approve this amendment
before it is committed. Not committed.

Version change: 1.1.0 → 1.2.0
Bump rationale: MINOR. Principle V gains one bullet that expands guidance on fixtures in a
meaningful way. No principle is removed or redefined incompatibly: real transcripts are still
required for every language the creator publishes in.
Reason: the creator publishes in English only and has no real non-English or right-to-left
transcripts with permission to commit. /speckit-analyze (spec 001) found that the plan's labelled
synthetic fixtures broke Principle V as written (finding C3). The project owner chose to amend the
principle instead of blocking the feature.

Modified principles:
  - V. Test What Matters: new bullet. Real transcripts are required for every language the creator
    publishes in. For other languages and scripts (non-English, right-to-left, no spaces between
    words), synthetic fixtures are allowed only if labelled in three places (filename contains
    `synthetic`, a note inside the file, an entry in tests/fixtures/README.md), and they are
    replaced by real ones when available. Format variants derived from real transcripts count as
    real only if their source and transformation are recorded.
Constants changed: none
Added sections: none
Removed sections: none

Dependent artifacts (not modified by this command):
  - specs/001-description-chapters-generator/plan.md — Complexity Tracking #1 and the Principle V
    gate row can move from "Conditional" to pass once this amendment is approved
  - specs/001-description-chapters-generator/tasks.md — T118 checks the labelling rule

Deferred TODOs: unchanged from v1.1.0 (TODO(YOUTUBE_HELP_CHECK), below).

Previous report (v1.1.0)
------------------------
Version change: 1.0.0 → 1.1.0
Bump rationale: MINOR. Rules from /speckit-clarify (spec 001, session 2026-11-29) and from an
independent review of the draft amendment are written into existing principles, and one
YouTube-rule constant is added (video title). Each of these is a MINOR change under Governance.
No principle is removed or redefined incompatibly: flagged generated lines are still left out of
copies, and edited lines still stay in copies as before.

Modified principles:
  - I. YouTube Rules Are Requirements:
    - New bullet: every rule is checked on the exact text that will be copied, after flagged lines
      are left out; a failing copy is blocked with a message naming the cause (for example, the
      flagged chapter whose removal breaks a chapter rule).
    - New YouTube rule and constant: the video title is at most 100 characters and contains no
      `<` or `>`.
    - Last-chapter policy: plain-text input has no end times, so the end of the video is known only
      if the user enters a duration. Without one, that single check is skipped with a visible note.
  - II. Grounded in the Transcript: edited lines are still checked against the transcript and the
    user's typed fields; words or numbers not found give an informational note only, and the line
    stays in the copy. Approved, unedited lines are not re-checked (as before). "Usable" now
    applies the grounding condition only to generated lines not yet edited or approved. New
    bullet: an input that is already a chapter list (recognised by its shape only, never by whether
    it passes the rules) is the creator's own text, used exactly as written and only validated; a
    list that breaks a rule is reported, never regenerated.
Constants changed: one added (Video title: at most 100 characters, no `<` or `>`).
Added sections: none (Input & Output Handling gains one bullet: existing chapter lists)
Removed sections: none

Dependent templates: not modified (they read this file at runtime, per command scope).
  - .specify/templates/plan-template.md — Constitution Check reads Principles I–VII ⚠ the plan
    for spec 001 must gate on copy-time validation, the edited-line note, the title rule and the
    skipped last-chapter check
  - .specify/templates/spec-template.md — no change required
  - .specify/templates/tasks-template.md — no change required; task lists must add tests for the
    new rules (Principle V)
  - specs/001-description-chapters-generator/spec.md — ✅ updated in the same change: shape-only
    chapter-list detection (FR-006c), format exemption for existing lists (FR-012, Story 1
    scenario 3), duration for plain text (FR-013a), title characters (FR-016a), copy-blocking
    table, Story 2 scenario 4, SC-002 split, and "Open questions for planning"

Deferred TODOs (carried over from 1.0.0, extended):
  - TODO(YOUTUBE_HELP_CHECK): the YouTube Help pages for chapters, hashtags and description
    could not be read on 2026-11-29 (requests were redirected to a Google block page). Their
    "checked" dates are left open. The project owner must read them by hand and fill in the date
    before the first release. Only the YouTube Data API reference was read (2026-11-29). The new
    video-title row has not yet been checked against any source; the owner must confirm it in the
    API reference (`snippet.title`) and fill in its date as well.
-->

# YouTube Description & Chapters Generator Constitution

## Core Principles

### I. YouTube Rules Are Requirements (NON-NEGOTIABLE)

YouTube's published rules for chapters, descriptions, hashtags and titles are hard requirements. Output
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
  time of the final transcript cue. Plain-text input has no end times, so for plain text the
  user MUST enter the duration for this check to run. Without a duration, this one check is
  skipped, and the app MUST show a visible note saying it was skipped and how to enable it. A
  skipped check does not block copying.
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
- **YouTube rule:** a video title MUST be at most 100 characters and MUST NOT contain `<` or `>`.
  The app does not write the title, but it MUST check the title the user enters against this
  rule.
- Every rule above MUST be checked on the exact text that will be copied, built after flagged
  lines (Principle II) are left out. Checking the on-screen draft alone is not enough. If any rule
  fails on that text, the copy MUST be blocked, with a message that names the cause. When the
  cause is a left-out flagged line (for example, leaving out a flagged chapter leaves fewer than 3
  chapters), the message MUST name that line and say to edit or approve it.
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
| Video title | at most 100 characters, no `<` or `>` | YouTube Data API reference, "Videos" resource, `snippet.title` (as above) | TODO(YOUTUBE_HELP_CHECK) |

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
  (Principle I) and every generated line that has not been edited or approved passes the
  grounding check.
- Every chapter title MUST map to a timestamp in the transcript. Every summary line MUST keep a
  reference to the segment or segments it cites. That reference MUST be visible to the user (for
  example, by jumping to the source segment).
- A generated line that fails the grounding check MUST be flagged with a visible label that says
  which words or numbers were not found. It MUST be left out of every copied output until the
  creator edits it or approves it. An edited or approved line counts as the creator's own text.
- An edited line MUST still be checked against the transcript plus the fields the user typed,
  again after every edit. Words or numbers that are not found MUST be named in an informational
  note. The note MUST NOT leave the line out of copies and MUST NOT change whether the output is
  ready to copy. An approved line that has not been edited is not checked again.
- If the creator's input is already a chapter list, those lines are the creator's own text. They
  MUST be used as the chapters exactly as written, with times and titles unchanged, and MUST NOT
  be regenerated, reworded, re-timed or flagged. They are only validated against the rules in
  Principle I. A chapter list MUST be recognised by its shape only (lines that start with a
  timestamp followed by text), never by whether it passes those rules. A list that breaks a rule
  is still the creator's list: the failures are reported and copying is blocked as for any
  chapters, but the app MUST NOT regenerate or fix it.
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
- Real transcripts MUST be used for every language the creator publishes in. For languages and
  scripts the creator does not publish in (for example, non-English languages, right-to-left
  scripts, and scripts written without spaces), synthetic fixtures are acceptable only if each one
  is clearly labelled: the word `synthetic` in its filename, a "synthetic fixture" note inside the
  file, and an entry in `tests/fixtures/README.md` saying who wrote it and how. A synthetic fixture
  MUST be replaced by a real transcript when one with permission to commit becomes available.
  Format variants derived from real transcripts (for example, the same cues re-saved as WebVTT or
  with CRLF line endings) count as real only if `tests/fixtures/README.md` records their source and
  transformation.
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
- **Existing chapter lists:** when plain-text input has the shape of a chapter list (Principle
  II), the app MUST tell the user it was read that way and use the lines exactly as written, even
  if they break a rule; rule failures are reported, not fixed. The output timestamp format below
  applies only to chapters the app generates; times in an existing list keep their written form.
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

**Version**: 1.2.0 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
