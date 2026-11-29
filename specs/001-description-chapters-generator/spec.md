# Feature Specification: YouTube Description & Chapters Generator

**Feature Branch**: `001-description-chapters-generator`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Build a YouTube description and chapters generator. A creator pastes a transcript (SRT, VTT or plain text with timestamps) and the video title, and gets a ready-to-paste description with a short hook, a summary, a chapters list and a few hashtags. They can edit everything and copy it."

## Clarifications

### Session 2026-11-29

- Q: How should the app choose where chapters start and what each chapter is called? → A: Chapter starts go where the vocabulary changes most between neighbouring stretches of transcript, snapped to cue start times within the 10-second minimum and the chapter cap. Each title is a 2–8 word run of consecutive words copied exactly from the section's opening segments, with no leading or trailing stopword. A plain-text input that is already a chapter list is used as the chapters exactly as written.
- Q: Should each hook sentence and summary line be a whole sentence copied word for word from the transcript, and what measurable target should replace SC-008? → A: Yes. Each is one whole transcript sentence, copied exactly except that words on a fixed per-language filler list are removed (nothing is removed for a language with no list). SC-008 becomes: on the fixture set, 100% of hook and summary lines equal a cited sentence with only filler-list words removed, and every generated line is at most 200 characters.
- Q: When the creator edits a line, should the app still check the edited line against the transcript? → A: Yes, but it doesn't block. Edited lines are re-checked after every edit against the transcript plus the fields the user typed. Words or numbers not found get an informational note naming them. The line stays included in copies, and the note doesn't change whether the output is ready to copy.
- Q: If leaving out a flagged chapter at copy time would break YouTube's chapter rules, what should the copy button do? → A: Every copy target builds its final text (flagged lines left out) and runs all checks on that exact text. If any rule fails, the copy is blocked, and the message names the flagged chapter(s) causing it and says to edit or approve them.
- Q: Should the video title be required and limited to 100 characters, and which copy buttons should the app offer? → A: The title is required and at most 100 characters; copying is blocked with a message until it is. There are five copy targets: hook, summary, chapters, hashtags and full description. "Everything at once" means the full description.

### Session 2026-11-29 (from /speckit-analyze)

- Q: v1 has word lists for English only and no language detection. How should a non-English transcript be handled so that no list is applied to a language it was not written for? → A: Add a "Transcript language" field with two choices, English and Other, defaulting to English. English uses the English stopword, number-word, filler and abbreviation lists. Other uses no lists: every word is a content word and no filler is removed.
- Q: Only 2 real transcripts exist. What should SC-002a require? → A: At least 10 fixtures derived from at least 2 real transcripts, of different formats and lengths.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get valid chapters from a timestamped transcript (Priority: P1)

A creator is about to publish a video. They paste a transcript (SRT, WebVTT, or plain text with
timestamps) or load it from a file on their computer, and enter the video title. The app reads
the transcript, splits it into sections, and shows a chapters list: each chapter has a start time
and a short title taken from what is said in that section. The app checks the list against
YouTube's chapter rules and shows whether it is ready to copy. The creator copies the chapters
with one click and pastes them into YouTube.

**Why this priority**: Chapters are the part creators find most tedious to write by hand and the
part YouTube silently drops if a single rule is broken. A valid chapters list alone is a useful
product.

**Independent Test**: Load a 20-minute SRT fixture, enter a title, and copy the chapters. Paste
the result into a plain text field and confirm it starts at `0:00`, has at least 3 chapters, all
timestamps ascend, every chapter is at least 10 seconds long, and every chapter title uses only
words from its section of the transcript.

**Acceptance Scenarios**:

1. **Given** a valid SRT transcript of a 12-minute video, **When** the creator pastes it and
   enters a title, **Then** the app shows between 3 and 6 chapters (at most one per 2 minutes of
   video), the first at `0:00`, each with a title built from words in its section, and a "ready to copy" status.
2. **Given** a WebVTT transcript with styling tags, positioning settings and timestamps without
   hours, **When** it is loaded, **Then** the tags and settings are ignored, the text is read
   correctly, and the chapter times match the cue times.
3. **Given** plain text with the lines `00:00 Intro`, `04:15 Setup`, `1:02:03 Wrap up`, **When**
   it is pasted, **Then** the app says it was read as an existing chapter list, and the chapters
   are exactly those lines as written: times stay `00:00`, `04:15` and `1:02:03` (not rewritten to
   `M:SS`), and titles stay `Intro`, `Setup` and `Wrap up`.
4. **Given** a generated chapters list, **When** the creator presses the copy button (or its
   keyboard shortcut), **Then** the chapters are copied as plain text, one per line, and the app
   confirms the copy in text that a screen reader announces.
5. **Given** a transcript shorter than 30 seconds, **When** it is loaded, **Then** the chapters
   area shows a blocked state that explains the 3 × 10-second rule and the measured length, and
   no chapters can be copied.
6. **Given** pasted plain text with the lines `0:00 Intro`, `0:05 Setup`, `3:00 Demo`, **When** it
   is read, **Then** the app says it was read as an existing chapter list, keeps all three lines
   unchanged, reports that chapter 1 is shorter than 10 seconds, blocks copying the chapters and
   the full description, and does not regenerate or adjust the list.
7. **Given** a pasted plain-text transcript or chapter list and no video duration entered,
   **When** the chapters are checked, **Then** the "last chapter at least 10 seconds before the
   end" check is skipped, a visible note says it was skipped because plain text has no end time
   and that entering the duration turns it on, and the skipped check does not block copying.
   **When** the creator then enters a duration, **Then** the check runs.

---

### User Story 2 - Get a full ready-to-paste description (Priority: P2)

From the same transcript and title, the app also builds a short hook (one or two sentences meant
to make a viewer keep reading), a summary of what the video covers, and a few hashtags. It joins
them with the chapters into one description in a fixed order: hook, summary, chapters, hashtags.
Every hook and summary line points to the part of the transcript it came from, and the creator
can jump to that part to check it. The app shows the description's size against YouTube's limit
and copies the whole description with one click.

**Why this priority**: This completes the request (a full description, not only chapters), but
it builds on the transcript reading and rule checks from Story 1.

**Independent Test**: Load a 60-minute transcript fixture, generate, and copy the full
description. Confirm it contains a hook, a summary, the chapters and the hashtags in that order;
that it is 5,000 bytes or fewer in UTF-8 with no `<` or `>`; and that every word and number in the
hook and summary lines appears in the transcript section each one cites.

**Acceptance Scenarios**:

1. **Given** a parsed transcript and a title, **When** the creator generates, **Then** the app
   shows a hook of at most 2 sentences, a summary of 2 to 5 lines, the chapters, and 3 hashtags by
   default, each line showing which part of the transcript it came from.
2. **Given** a generated summary line, **When** the creator selects its source reference,
   **Then** the app shows the cited transcript section.
3. **Given** a description that is under 5,000 characters but over 5,000 bytes because of
   non-ASCII text, **When** it is checked, **Then** the app reports the byte count, says the
   description is over the limit by a stated number of bytes, and does not mark it ready to copy.
4. **Given** a title with no hashtags and a hashtag line the creator has edited to hold 61
   hashtags, **When** it is checked, **Then** the app reports the total of 61, explains that when a
   video has more than 60 hashtags in total YouTube ignores all of them, and blocks copying the
   hashtags and the full description until the total is 60 or fewer. The same happens for a title
   with 5 hashtags plus 56 in the description (total 61), which shows that title hashtags are
   counted. (A 100-character title can hold only about 33 hashtags, so the limit is tested with
   hashtags in the description.)
5. **Given** a transcript with no timestamps, **When** it is loaded, **Then** the app says
   chapters cannot be made without timestamps, makes no chapters, and still builds a hook, summary
   and hashtags that cite paragraphs or lines of the input.

---

### User Story 3 - Edit everything and copy the final version (Priority: P3)

The creator reads the draft and changes what they want: chapter titles, chapter times, the hook,
summary lines and hashtags. They can add or remove chapters, summary lines and hashtags. Each
edit is checked again straight away, so they always see whether the result is still valid. Lines
the app could not trace to the transcript are labelled; the creator edits or approves them before
they are included. The creator copies each part on its own or everything at once.

**Why this priority**: Editing turns a draft into something the creator is willing to publish
under their name. It needs Stories 1 and 2 to have something to edit.

**Independent Test**: Generate output, change a chapter time so two chapters are 5 seconds apart,
confirm the app reports which chapter breaks the 10-second rule and blocks copying; fix it,
confirm the block clears; type a `<` in the hook and confirm its position is reported.

**Acceptance Scenarios**:

1. **Given** generated chapters, **When** the creator edits chapter 4's time so it is earlier than
   chapter 3's, **Then** the app reports that chapter 4 is out of order, says how to fix it, and
   blocks copying the chapters and the full description.
2. **Given** a hook, **When** the creator types `<` into it, **Then** the app reports the
   character and its position, offers a one-click fix, and does not change the text unless the
   creator chooses the fix.
3. **Given** a line flagged as not found in the transcript, **When** the creator copies the full
   description, **Then** that line is left out and the copy confirmation says how many flagged
   lines were left out.
4. **Given** a flagged line, **When** the creator approves it or edits it, **Then** the flag is
   removed and the line is included in the next copy.
5. **Given** edited output, **When** the creator regenerates, **Then** the app warns that edits
   will be replaced and only regenerates after the creator confirms.
6. **Given** a hashtag with a space in it typed by the creator, **When** it is checked, **Then**
   the app reports that hashtags cannot contain spaces and blocks copying the hashtags and the
   full description.
7. **Given** a summary line, **When** the creator edits it to add the number `40` that is not in
   the transcript, **Then** the app shows an informational note naming `40`, the line stays
   included in the next copy, and the ready-to-copy status does not change.

---

### Edge Cases

- **No timestamps at all**: chapters are not made; the app says why and never invents times
  (Story 2, scenario 5).
- **Video shorter than 30 seconds**, or too little material for 3 chapters of at least 10 seconds:
  chapters show a blocked state with the rule and the measured length.
- **Video duration entered by the creator**: the end of the video is the entered duration;
  otherwise it is the end time of the last SRT or WebVTT cue. The last chapter must start at least
  10 seconds before that end.
- **Plain text with no duration entered**: plain text has no end times, so the end of the video is
  unknown. The last-chapter check is skipped with a visible note; every other check still runs
  (Story 1, scenario 7).
- **Existing chapter list that breaks a rule** (for example, not starting at `0:00`, or two lines
  less than 10 seconds apart): still read as a chapter list, kept as written, and the failures are
  reported and copying is blocked; it is never regenerated (Story 1, scenario 6).
- **Transcript over 5 MB**: rejected with a message giving the 5 MB limit and the actual size;
  nothing is partly read.
- **Empty or malformed input** (for example, a file that is not a transcript): the app says it
  could not read the transcript and why, with the line number where reading failed when there is
  one.
- **Messy files**: byte-order mark, Windows line endings, missing cue numbers, overlapping cues,
  SRT comma and WebVTT dot millisecond separators, and timestamps over one hour are all read
  correctly.
- **Non-English and right-to-left text**: read, displayed and counted correctly; languages written
  without spaces between words are split into words correctly for the source check.
- **Duplicate timestamps** in a plain-text transcript: chapters are never given the same start
  time.
- **Too little material for a section** (for example, a 40-second video with nothing to
  summarise): the section is left empty with a note, never filled with made-up text.
- **Description over 5,000 bytes after editing**: the byte count and the overrun are shown, and
  copying the full description is blocked until it fits.
- **Leaving out a flagged chapter breaks the chapter rules** (for example, 3 chapters with one
  flagged): the copy is blocked, and the message names the flagged chapter and says to edit or
  approve it (FR-024a).
- **Missing, long or invalid title**: with no title, a title over 100 characters, or a title
  containing `<` or `>`, every copy target is blocked, with a message giving the rule and the
  current character count or the position of the character.
- **More than 60 hashtags** in title plus output: copying hashtags and the full description is
  blocked with the count shown.
- **Creator raises the hashtag limit**: allowed up to the point where title plus output reaches
  60, never past it.

## Requirements *(mandatory)*

### Functional Requirements

**Input**

- **FR-001**: Users MUST be able to paste a transcript or load one from a local file, and enter a
  video title. The title is required, MUST be at most 100 characters and MUST NOT contain `<` or
  `>`. A video duration field MUST be available. It is optional, but for plain-text input it is
  needed for the last-chapter check (FR-013a). A "Transcript language" field MUST be available
  with the choices English and Other, defaulting to English (FR-007b).
- **FR-002**: The system MUST read SRT, WebVTT and plain text with timestamps, and detect which
  one it was given without the user choosing. It MUST accept the timestamp forms `00:01:02,500`
  (SRT), `00:01:02.500` and `01:02.500` (WebVTT), and `M:SS`, `MM:SS`, `H:MM:SS` (plain text).
- **FR-003**: The system MUST reject transcripts over 5 MB with a message giving the limit and
  the actual size, and MUST NOT read part of such a transcript.
- **FR-004**: The system MUST tell the user what it read (format, number of cues or lines,
  detected length of the video) or, if it could not read the input, why not.
- **FR-005**: Transcript files MUST be read on the user's device and never sent anywhere.

**Generation**

- **FR-006**: The system MUST generate a chapters list from a timestamped transcript. Each chapter
  MUST start at a time that appears in the transcript, except the first, which starts at `0:00`.
  It MUST generate at least 3 chapters when the rules allow, and by default no more than one
  chapter per 2 full minutes of video (and never fewer than 3).
- **FR-006a**: Chapter starts MUST be placed at the points where the words used change most
  between neighbouring stretches of the transcript, each snapped to a cue start time, choosing
  the strongest points that keep every chapter at least 10 seconds long and stay within the
  chapter cap. The same input MUST always give the same chapters.
- **FR-006b**: Each generated chapter title MUST be a run of 2 to 8 consecutive words copied
  exactly from the opening segments of its section, and MUST NOT start or end with a stopword.
- **FR-006c**: The system MUST recognise a plain-text input as an existing chapter list by its
  shape only: every non-empty line starts with a timestamp followed by text (at most 10 words).
  It MUST NOT use whether the lines pass the chapter rules (start at `0:00`, ascending, 10 seconds
  apart, at least 3 lines) to decide. When the input has this shape, the system MUST use those
  lines as the chapters, with times and titles exactly as written, apply no chapter cap, tell the
  user it was read as a chapter list, and run every check in FR-013. A list that fails a check
  MUST be reported and blocked like any other chapters, and MUST NOT be regenerated, re-timed or
  fixed.
- **FR-007**: The system MUST generate a hook of at most 2 sentences, a summary of 2 to 5 lines,
  and hashtags (3 by default, at most 15 unless the user raises the limit).
- **FR-007a**: Each generated hook sentence and summary line MUST be one whole sentence from its
  cited segment(s), copied exactly. The only changes allowed are joining caption line breaks and
  extra spaces into single spaces, and removing words on a fixed filler-word list for the
  transcript's language (for English, for example "um", "uh", "you know"). If no filler list
  exists for the language, nothing is removed. Sentences longer than 200 characters after filler
  removal MUST NOT be chosen.
- **FR-007b**: The system MUST apply the English word lists (stopwords, number words, fillers,
  abbreviations) only when the Transcript language is English. When it is Other, the system MUST
  use no word list: every word is a content word for scoring, titles, hashtags and the source
  check, only digit numbers count as numbers, and no filler is removed. Changing the language
  after a draft exists MUST NOT change that draft; the user regenerates (FR-025) to apply it.
- **FR-008**: Every chapter title, hook sentence, summary line and hashtag MUST be built only from
  words and numbers found in the transcript section it cites, or in text the user typed. The
  generator MUST NOT add words that are not in its source.
- **FR-009**: Every hook sentence, summary line and chapter MUST keep a visible reference to the
  transcript section it came from, and the user MUST be able to jump to that section.
- **FR-010**: When there is not enough material for a section, the system MUST leave that section
  empty and say why, rather than fill it.
- **FR-011**: The system MUST assemble a full description in this order, separated by blank
  lines: hook, summary, chapters, hashtags.
- **FR-012**: Timestamps the system generates MUST be written as `M:SS` below one hour and
  `H:MM:SS` from one hour on. Timestamps from an existing chapter list (FR-006c) are exempt: they
  MUST be copied exactly as the creator wrote them (for example, `00:00` stays `00:00`).

**Checking**

- **FR-013**: The system MUST check the chapters against these rules and report each failure:
  first chapter at `0:00`; at least 3 chapters; each chapter at least 10 seconds long; start times
  strictly ascending with no duplicates; last chapter starting at least 10 seconds before the end
  of the video.
- **FR-013a**: The end of the video is the duration the user entered; otherwise, for SRT and
  WebVTT, the end time of the last cue. Plain text has no end times: if no duration is entered,
  the system MUST skip only the last-chapter check, show a visible note saying it was skipped and
  that entering the duration turns it on, and MUST NOT treat the skipped check as a failure.
- **FR-014**: The system MUST check that the full description is 5,000 bytes or fewer in UTF-8,
  and MUST show the current byte count.
- **FR-015**: The system MUST report each `<` or `>` in the description with its position, MAY
  offer a one-click fix, and MUST NOT change the text without the user choosing that fix.
- **FR-016**: The system MUST count hashtags in the output plus any in the title, block copying
  when the total is over 60, and reject hashtags that contain spaces.
- **FR-016a**: The system MUST check that a title has been entered, is 100 characters or fewer,
  and contains no `<` or `>`; show the current character count and the position of any `<` or
  `>`; and block every copy target until all three hold.
- **FR-017**: Every failure message MUST say which rule failed, where (chapter number, byte count
  or position), and how to fix it, in plain language.
- **FR-018**: The system MUST check every generated line against its cited source and flag any
  line containing words or numbers not found there, naming those words or numbers.
- **FR-018a**: The system MUST also re-check every edited line after each edit, against the
  transcript plus the fields the user typed. Words or numbers not found MUST be shown in an
  informational note that names them. The note MUST NOT leave the line out of copies and MUST NOT
  change whether the output is ready to copy.
- **FR-019**: Output that fails any rule in FR-013 to FR-016a MUST NOT be shown as ready to copy.
  The checks for "ready to copy" MUST run on the exact text each copy target would put on the
  clipboard, after flagged lines are left out, not on the on-screen draft.
- **FR-019a**: Each check MUST block exactly the copy targets marked in this table, and no others.
  "Blocks" means the target is not shown as ready to copy and the copy button copies nothing
  (FR-024a).

  | Check | Hook | Summary | Chapters | Hashtags | Full description |
  |---|---|---|---|---|---|
  | Title missing, over 100 characters, or contains `<`/`>` (FR-016a) | Blocks | Blocks | Blocks | Blocks | Blocks |
  | Any chapter rule in FR-013 fails | — | — | Blocks | — | Blocks |
  | Last-chapter check skipped, no duration (FR-013a) | — | — | — (note only) | — | — (note only) |
  | Full description over 5,000 bytes (FR-014) | — | — | — | — | Blocks |
  | `<` or `>` in the hook | Blocks | — | — | — | Blocks |
  | `<` or `>` in a summary line | — | Blocks | — | — | Blocks |
  | `<` or `>` in a chapter title | — | — | Blocks | — | Blocks |
  | `<` or `>` in a hashtag | — | — | — | Blocks | Blocks |
  | More than 60 hashtags, title included (FR-016) | — | — | — | Blocks | Blocks |
  | A hashtag contains a space (FR-016) | — | — | — | Blocks | Blocks |
  | Flagged line not found in its source (FR-018) | — | — | — | — | — (line left out; see FR-024a) |
  | Edited line with words not found (FR-018a) | — | — | — | — | — (note only) |

  A flagged line never blocks a copy by itself; it is left out. If leaving it out makes a check
  in this table fail on the text to be copied, that check's row applies (FR-024a).

**Editing and copying**

- **FR-020**: Users MUST be able to edit every chapter time and title, the hook, each summary
  line and each hashtag, and add or remove chapters, summary lines and hashtags.
- **FR-021**: The system MUST re-run all checks after every edit.
- **FR-022**: Users MUST be able to approve a flagged line. An edited or approved line counts as
  the user's own text: it is no longer flagged or left out of copies, though an edited line still
  gets the informational note in FR-018a.
- **FR-023**: Users MUST be able to copy each of five targets, each with one click or one key
  press: the hook, the summary, the chapters, the hashtags, and the full description (which is
  "everything at once").
- **FR-024**: Copying MUST leave out flagged lines, confirm that the copy worked, and say how many
  flagged lines were left out.
- **FR-024a**: Before copying, the system MUST run every check in FR-013 to FR-016a on the exact
  text to be copied. If any check fails (for example, leaving out a flagged chapter leaves fewer
  than 3 chapters or no chapter at `0:00`), the system MUST NOT copy anything, and MUST say which
  rule fails, which flagged chapter(s) cause it, and that editing or approving them fixes it.
- **FR-025**: Regenerating MUST warn the user before replacing any edits and only proceed after
  they confirm.
- **FR-026**: The system MUST NOT post, upload or publish anything to YouTube or any other
  service.

**Privacy, speed and access**

- **FR-027**: The tool MUST work fully offline after first load, with no account and no sign-in,
  and MUST make no request to any other site.
- **FR-028**: Drafts (transcripts, generated text and edits) MUST NOT be kept after the tab is
  closed or reloaded, unless a later feature adds an explicit opt-in.
- **FR-029**: Every action (load, edit, approve, regenerate, copy) MUST work with the keyboard
  alone. Status messages, rule failures, source flags and copy confirmations MUST be announced to
  screen readers and MUST NOT rely on color alone.
- **FR-030**: The tool MUST be usable at 200% zoom, on narrow screens, and in both light and dark
  themes with WCAG 2.2 AA contrast.

### Key Entities

- **Transcript**: the text the creator provides. Attributes: detected format, size, language
  direction, ordered list of segments, end time (if timestamped).
- **Segment**: one cue or line of the transcript. Attributes: start time and end time (when
  present), text, position in the transcript.
- **Video details**: title (required, at most 100 characters), optional duration, and transcript
  language (English or Other, default English), all entered by the creator; the title's hashtags
  count toward the hashtag total.
- **Chapter**: start time, title, the segments it covers, and whether it has been edited.
- **Description line**: a hook sentence or summary line, with the segments it cites, its source
  check result, and whether it has been edited or approved.
- **Hashtag**: the tag text, the segment it came from, and whether it has been edited.
- **Check result**: the rule, pass or fail, where it failed, and the message shown to the user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A creator can go from pasting a transcript to copying a complete description in
  under 2 minutes when they accept the draft with no edits.
- **SC-002a** (automated): on a fixture set of at least 10 fixtures derived from at least 2 real
  transcripts, of different formats and lengths, 100% of chapters lists the app marks ready to copy pass every chapter validator
  (FR-013) when run on the exact copied text, in the automated test suite.
- **SC-002b** (manual, before each release): the project owner pastes the copied chapters for at
  least 3 fixtures (covering SRT, WebVTT and plain text, one of them over an hour long) into the
  description of a private or unlisted test video on YouTube, and confirms YouTube shows them as
  chapters. The result and date are recorded with the release.
- **SC-003**: 100% of lines in copied output either trace to their cited transcript section or
  were edited or approved by the creator.
- **SC-004**: For a 60-minute transcript on the reference setup, the draft appears in under 1
  second, and the checks after a single edit finish in under 0.1 seconds.
- **SC-005**: All transcript fixtures in the test set (including byte-order mark, Windows line
  endings, missing cue numbers, overlapping cues, hourless WebVTT times, times over an hour,
  non-English and right-to-left text) are read with cue times matching the source exactly.
- **SC-006**: A keyboard-only user can complete the whole flow (load, generate, edit, approve,
  copy) without a mouse, and a screen-reader user hears every status and failure message.
- **SC-007**: Using the tool sends no data to any other site, confirmed by observing network
  traffic during a full session.
- **SC-008**: On the fixture set (at least 10 transcripts), 100% of generated hook and summary
  lines equal a sentence from their cited segment(s) with only filler-list words removed and
  whitespace joined, and every generated hook and summary line is 200 characters or fewer.

## Assumptions

- Users are YouTube creators preparing a single video at a time, on a desktop or laptop browser;
  phones are supported for reading and light editing but are not the main target.
- The optional AI step allowed by the constitution is out of scope for this feature. All output
  comes from a built-in, rule-based generator that only reuses words from the transcript.
- The video title is not placed in the description (YouTube has a separate title field). It is
  used to count hashtags toward the 60 limit and its words may be used as a source.
- "A few hashtags" means 3 by default, matching the number YouTube shows above a video title. The
  creator can add more, up to 15 by default.
- The default maximum number of generated chapters is one per 2 full minutes of video (minimum 3),
  so a 12-minute video gets at most 6; the creator can add or remove chapters freely.
- Generated chapter titles are 2 to 8 consecutive words copied from the start of the section
  (FR-006b), not full sentences; titles from an existing chapter list are kept as written.
- If no video duration is entered, the end of the video is taken as the end time of the last
  SRT or WebVTT cue. For plain text there is no end time, so without a duration the last-chapter
  check is skipped with a note (FR-013a).
- The description template has no links, calls to action, or social handles; the creator adds
  those by editing.
- Transcripts may be in any language; the generated text stays in the transcript's language.
  v1 has word lists for English only and does not detect the language: the creator chooses
  English or Other (FR-007b).
- YouTube's chapter, description and hashtag rules are as recorded in the project constitution;
  the YouTube Help pages must be re-checked by the owner before release (constitution TODO).
  The title rule (at most 100 characters, no `<` or `>`) is in the constitution's constants table;
  its source still needs a check date (constitution TODO).

## Open questions for planning

These are deliberately left open by the spec. `/speckit-plan` must answer each one, with a
reason, before tasks are written.

1. **Topic-change algorithm (FR-006a)**: the exact method used to measure how much the words
   change between neighbouring stretches of transcript; the size of each stretch (window) and
   how far it moves; how text is split into words (tokenisation, including stopwords, case and
   languages written without spaces); and the tie-break when two candidate points score the same.
2. **Fallback unit without sentence punctuation**: what counts as a "sentence" for the hook and
   summary (FR-007a) when captions have no sentence-ending punctuation, as is common in
   auto-generated captions.
3. **Run selection**: how the hook sentences, summary lines, hashtag words and chapter-title runs
   (FR-006b) are chosen from the candidates, including ordering and tie-breaks, so that the same
   input always gives the same output.
4. **Character counting**: how "characters" are counted for the 100-character title limit and the
   200-character line limit (for example, Unicode code points, grapheme clusters or UTF-16 code
   units).
5. **Hashtag token rule**: what text counts as one hashtag when counting toward 60 and when
   checking for spaces (allowed characters, where a hashtag ends, and whether hashtags typed in
   the hook or summary are counted).
6. **Video length for plain text without a duration**: which length the "shorter than 30 seconds"
   blocked state (Story 1, scenario 5) uses when the input is plain text and no duration is
   entered.
