# Feature Specification: YouTube Description & Chapters Generator

**Feature Branch**: `001-description-chapters-generator`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Build a YouTube description and chapters generator. A creator pastes a transcript (SRT, VTT or plain text with timestamps) and the video title, and gets a ready-to-paste description with a short hook, a summary, a chapters list and a few hashtags. They can edit everything and copy it."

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
3. **Given** plain text with lines such as `0:00 Intro`, `4:15 Setup`, `1:02:03 Wrap up`,
   **When** it is pasted, **Then** each timestamp is recognised and chapter times are written as
   `M:SS` below one hour and `H:MM:SS` from one hour on.
4. **Given** a generated chapters list, **When** the creator presses the copy button (or its
   keyboard shortcut), **Then** the chapters are copied as plain text, one per line, and the app
   confirms the copy in text that a screen reader announces.
5. **Given** a transcript shorter than 30 seconds, **When** it is loaded, **Then** the chapters
   area shows a blocked state that explains the 3 × 10-second rule and the measured length, and
   no chapters can be copied.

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
4. **Given** a title that already contains 59 hashtags, **When** the app adds 3 hashtags, **Then**
   it reports the total of 62, explains that YouTube ignores all hashtags above 60, and blocks
   copying until the total is 60 or fewer.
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
   the app reports that hashtags cannot contain spaces and blocks copying the hashtags.

---

### Edge Cases

- **No timestamps at all**: chapters are not made; the app says why and never invents times
  (Story 2, scenario 5).
- **Video shorter than 30 seconds**, or too little material for 3 chapters of at least 10 seconds:
  chapters show a blocked state with the rule and the measured length.
- **Video duration entered by the creator**: the end of the video is the entered duration;
  otherwise it is the end time of the last transcript cue. The last chapter must start at least
  10 seconds before that end.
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
- **More than 60 hashtags** in title plus output: copying hashtags and the full description is
  blocked with the count shown.
- **Creator raises the hashtag limit**: allowed up to the point where title plus output reaches
  60, never past it.

## Requirements *(mandatory)*

### Functional Requirements

**Input**

- **FR-001**: Users MUST be able to paste a transcript or load one from a local file, and enter a
  video title. An optional video duration field MUST be available.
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
- **FR-007**: The system MUST generate a hook of at most 2 sentences, a summary of 2 to 5 lines,
  and hashtags (3 by default, at most 15 unless the user raises the limit).
- **FR-008**: Every chapter title, hook sentence, summary line and hashtag MUST be built only from
  words and numbers found in the transcript section it cites, or in text the user typed. The
  generator MUST NOT add words that are not in its source.
- **FR-009**: Every hook sentence, summary line and chapter MUST keep a visible reference to the
  transcript section it came from, and the user MUST be able to jump to that section.
- **FR-010**: When there is not enough material for a section, the system MUST leave that section
  empty and say why, rather than fill it.
- **FR-011**: The system MUST assemble a full description in this order, separated by blank
  lines: hook, summary, chapters, hashtags.
- **FR-012**: Timestamps in the output MUST be written as `M:SS` below one hour and `H:MM:SS` from
  one hour on.

**Checking**

- **FR-013**: The system MUST check the chapters against these rules and report each failure:
  first chapter at `0:00`; at least 3 chapters; each chapter at least 10 seconds long; start times
  strictly ascending with no duplicates; last chapter starting at least 10 seconds before the end
  of the video.
- **FR-014**: The system MUST check that the full description is 5,000 bytes or fewer in UTF-8,
  and MUST show the current byte count.
- **FR-015**: The system MUST report each `<` or `>` in the description with its position, MAY
  offer a one-click fix, and MUST NOT change the text without the user choosing that fix.
- **FR-016**: The system MUST count hashtags in the output plus any in the title, block copying
  when the total is over 60, and reject hashtags that contain spaces.
- **FR-017**: Every failure message MUST say which rule failed, where (chapter number, byte count
  or position), and how to fix it, in plain language.
- **FR-018**: The system MUST check every generated or edited line against its cited source and
  label any line containing words or numbers not found there, naming those words or numbers.
- **FR-019**: Output that fails any rule in FR-013 to FR-016 MUST NOT be shown as ready to copy.

**Editing and copying**

- **FR-020**: Users MUST be able to edit every chapter time and title, the hook, each summary
  line and each hashtag, and add or remove chapters, summary lines and hashtags.
- **FR-021**: The system MUST re-run all checks after every edit.
- **FR-022**: Users MUST be able to approve a flagged line. An edited or approved line counts as
  the user's own text and is no longer flagged.
- **FR-023**: Users MUST be able to copy the chapters, the hashtags, the description, or
  everything at once, each with one click or one key press.
- **FR-024**: Copying MUST leave out flagged lines, confirm that the copy worked, and say how many
  flagged lines were left out.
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
- **Video details**: title and optional duration entered by the creator; the title's hashtags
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
- **SC-002**: 100% of chapters lists that the app marks ready to copy are accepted by YouTube as
  chapters, tested against a set of at least 10 real transcripts of different formats and lengths.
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
- **SC-008**: In usability testing, at least 8 of 10 creators say the draft needed only minor
  edits before they would publish it.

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
- Chapter titles are short phrases (about 2 to 8 words) taken from the section's own words, not
  full sentences.
- If no video duration is entered, the end of the video is taken as the end time of the last
  transcript cue.
- The description template has no links, calls to action, or social handles; the creator adds
  those by editing.
- Transcripts may be in any language; the generated text stays in the transcript's language.
- YouTube's chapter, description and hashtag rules are as recorded in the project constitution;
  the YouTube Help pages must be re-checked by the owner before release (constitution TODO).
