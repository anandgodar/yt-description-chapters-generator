# Feature Specification: YouTube Description & Chapters Generator

**Feature Branch**: `001-yt-description-chapters`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Build a YouTube description and chapters generator. A creator pastes a transcript (SRT, VTT or plain text with timestamps) and the video title, and gets a ready-to-paste description with a short hook, a summary, a chapters list and a few hashtags. They can edit everything and copy it."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Generate a full description from a transcript (Priority: P1)

A creator has finished a video and has its transcript. They paste the transcript (SRT, VTT, or plain text with timestamps) and the video title, then ask for a description. They get back one ready-to-paste description made of four parts in this order: a short hook, a summary, a chapters list, and a few hashtags. They copy it all in one action and paste it into YouTube Studio.

**Why this priority**: This is the whole point of the tool. Without it nothing else has value; with it alone the creator already saves the time of writing a description and chapters by hand.

**Independent Test**: Paste a sample 15-minute SRT transcript and a title, generate, press copy, and paste into a plain text field. The pasted text contains a hook, a summary, a chapters list that starts at `0:00`, and hashtags, in that order.

**Acceptance Scenarios**:

1. **Given** a valid SRT transcript and a title, **When** the creator generates, **Then** a description appears with a hook, a summary, a chapters list and 3–5 hashtags, in that order.
2. **Given** a valid VTT transcript and a title, **When** the creator generates, **Then** the same four parts are produced.
3. **Given** plain text where lines start with timestamps (e.g. `0:00`, `01:23`, `1:02:45`, `[00:01:23]`), **When** the creator generates, **Then** the same four parts are produced.
4. **Given** a generated description, **When** the creator presses copy, **Then** the full description is placed on the clipboard as plain text and a confirmation is shown.
5. **Given** a generated chapters list, **When** it is pasted into YouTube, **Then** it meets YouTube's chapter rules: first chapter at `0:00`, at least 3 chapters, timestamps in ascending order, each chapter at least 10 seconds long, and every timestamp within the video's length.

---

### User Story 2 - Edit any part before copying (Priority: P2)

The creator reads the result and wants to change things: reword the hook, shorten the summary, rename a chapter, move a chapter timestamp, add or remove a chapter, or change hashtags. They edit each part in place, and the copied text reflects their edits exactly.

**Why this priority**: Generated text is rarely perfect, and creators care about their voice. Editing turns a draft into something they will actually publish. It depends on Story 1 existing.

**Independent Test**: Generate a description, change the hook text, rename one chapter, delete one hashtag, then copy. The pasted text contains exactly the edited content.

**Acceptance Scenarios**:

1. **Given** a generated description, **When** the creator edits the hook, summary, any chapter title or timestamp, or any hashtag, **Then** the change is shown immediately and included in the next copy.
2. **Given** the chapters list, **When** the creator adds or deletes a chapter, **Then** the list stays sorted by timestamp.
3. **Given** an edit that breaks a YouTube chapter rule (e.g. first chapter not at `0:00`, fewer than 3 chapters, a chapter shorter than 10 seconds, a timestamp past the video's end, a malformed timestamp), **When** the edit is made, **Then** the creator sees a specific warning naming the rule and the chapter, and can still copy.
4. **Given** the creator types a hashtag without `#` or with spaces, **When** the edit is saved, **Then** it is normalized to a single `#word` form.
5. **Given** the combined description is longer than 5,000 characters, **When** shown, **Then** the creator sees the current character count and a warning that YouTube will reject it.

---

### User Story 3 - Copy individual sections and regenerate (Priority: P3)

Sometimes a creator only wants the chapters (to paste into a pinned comment) or wants a different hook. They can copy one section on its own, and regenerate one section without losing edits made to the others.

**Why this priority**: Useful convenience for repeat users, but the core value is already delivered by Stories 1 and 2.

**Independent Test**: Generate, edit the summary, regenerate only the hook, then copy only the chapters. The summary edit survives, the hook changes, and the clipboard holds only the chapters list.

**Acceptance Scenarios**:

1. **Given** a generated description, **When** the creator copies a single section, **Then** only that section's text is placed on the clipboard.
2. **Given** edits in several sections, **When** the creator regenerates one section, **Then** only that section is replaced and all other sections keep their edits.
3. **Given** the creator has made edits, **When** they choose to regenerate everything, **Then** they are asked to confirm before their edits are discarded.

---

### Edge Cases

- **No timestamps found**: Plain text with no recognizable timestamps cannot produce chapters. The creator is told that chapters need timestamps; the hook, summary and hashtags are still generated and the chapters section is left empty with that message.
- **Unsupported or malformed file content**: Text that is neither SRT, VTT nor timestamped plain text gets a clear message listing the accepted formats with a short example of each.
- **Very short video** (under 30 seconds of transcript): YouTube requires at least 3 chapters of 10+ seconds, so chapters are not produced; the creator is told why. Other sections are still produced.
- **Very long transcript** (up to 4 hours of video): Still processed; chapter count is capped so the list stays readable (see FR-009).
- **Empty title or empty transcript**: Generation is blocked with a message naming which field is missing.
- **Transcript with speaker labels, styling tags, or VTT cue settings** (e.g. `<v Alice>`, `<i>`, `align:start`): These are stripped from the text and do not appear in the output.
- **Out-of-order or overlapping cues**: Cues are sorted by start time before chapters are built.
- **Hours vs. minutes formatting**: Videos under one hour use `M:SS`/`MM:SS`; videos one hour or longer use `H:MM:SS` for every chapter, as YouTube expects.
- **Non-English transcript**: Output is written in the transcript's language.
- **Clipboard unavailable or blocked**: The creator is told copy failed and the text is shown selected so they can copy it manually.

## Requirements *(mandatory)*

### Functional Requirements

**Input**

- **FR-001**: System MUST accept a video title (1–100 characters, matching YouTube's title limit) and a transcript pasted as text.
- **FR-002**: System MUST detect the transcript format automatically as SRT, VTT, or plain text with timestamps, without the creator choosing.
- **FR-003**: System MUST accept plain-text timestamps in the forms `M:SS`, `MM:SS`, `H:MM:SS`, `HH:MM:SS`, optionally wrapped in `[]` or `()`, at the start of a line.
- **FR-004**: System MUST accept transcripts up to 4 hours of video duration.
- **FR-005**: System MUST remove formatting noise (cue numbers, styling tags, cue settings, speaker tags) from transcript text before generating.

**Output**

- **FR-006**: System MUST produce a description with four sections in this order: hook, summary, chapters list, hashtags.
- **FR-007**: The hook MUST be 1–2 sentences and at most 150 characters, so it fits in the part of the description YouTube shows before "...more".
- **FR-008**: The summary MUST be 1–3 short paragraphs totaling 50–200 words, describing what the video covers based only on the transcript content.
- **FR-009**: The chapters list MUST follow YouTube's rules: first chapter at `0:00`, at least 3 chapters, ascending timestamps, each chapter at least 10 seconds long. It MUST contain no more than one chapter per 2 minutes of video on average and no more than 30 chapters total.
- **FR-010**: Each chapter title MUST be at most 60 characters and describe the topic that starts at that timestamp.
- **FR-011**: Chapter timestamps MUST come from actual transcript timestamps (no invented times) and MUST NOT exceed the last timestamp in the transcript.
- **FR-012**: System MUST produce 3–5 hashtags, each a single `#word` with no spaces, relevant to the title and transcript.
- **FR-013**: The generated content MUST NOT state facts, names, links or claims that do not appear in the title or transcript.

**Editing & copying**

- **FR-014**: Users MUST be able to edit the hook, summary, each chapter (title and timestamp), and each hashtag, and add or remove chapters and hashtags.
- **FR-015**: System MUST validate chapters after every edit against the rules in FR-009 and show a specific warning for each broken rule, without blocking copy.
- **FR-016**: System MUST show the live character count of the full description and warn when it exceeds 5,000 characters.
- **FR-017**: Users MUST be able to copy the full description as plain text in one action, formatted with one blank line between sections and one chapter per line as `timestamp title`.
- **FR-018**: Users MUST be able to copy any single section on its own.
- **FR-019**: Users MUST be able to regenerate one section without changing the others, and regenerate everything after confirming that edits will be lost.
- **FR-020**: System MUST show a clear, specific message for every failure (missing field, unrecognized format, no timestamps, too short for chapters, copy failed, generation failed) and keep the creator's input so they can retry.
- **FR-021**: System MUST keep the creator's current input and edits if they accidentally reload or close and reopen the tool on the same device.

### Key Entities

- **Transcript**: The pasted source text. Attributes: detected format, list of cues, total duration.
- **Cue**: One timed piece of transcript. Attributes: start time, end time (if known), spoken text.
- **Generated Description**: The editable result. Attributes: hook, summary, chapters, hashtags, character count, validation warnings.
- **Chapter**: One entry in the chapters list. Attributes: timestamp, title.
- **Hashtag**: One `#word` tag.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a transcript of up to 60 minutes of video, the full description appears within 15 seconds of pressing generate in 95% of attempts; for up to 4 hours, within 45 seconds.
- **SC-002**: Format detection and parsing of a 4-hour transcript completes, with any format error shown, within 1 second.
- **SC-003**: Edits, chapter validation warnings and character count update within 100 milliseconds of each keystroke.
- **SC-004**: Copy places text on the clipboard and shows confirmation within 500 milliseconds.
- **SC-005**: 100% of generated chapter lists (before user edits) pass YouTube's chapter rules on a test set of at least 20 real transcripts across all three formats, and render as chapters when pasted into a YouTube video.
- **SC-006**: A creator goes from pasting a transcript to having a copied, publishable description in under 3 minutes, compared with a typical 15–30 minutes by hand.
- **SC-007**: In testing with creators, at least 80% rate the generated description as "usable with minor edits or none" on first generation.
- **SC-008**: 0 hallucinated facts (names, numbers, links, claims not in the transcript or title) in a review of the 20-transcript test set.

## Assumptions

- Users are individual YouTube creators working alone; no accounts, sign-in, teams or sharing are needed for v1.
- Input is pasted text. Uploading a file and fetching a transcript from a YouTube URL are out of scope for v1.
- Generation of the hook, summary, chapter titles and hashtags uses an automated language-understanding service; transcript text may be sent to that service for processing. Transcripts are not stored after the session beyond the local draft in FR-021.
- Video length is taken from the last timestamp in the transcript; the creator does not enter it separately.
- "A few hashtags" means 3–5; YouTube shows up to the first three above the title.
- Output uses YouTube's conventions: plain text, no markdown, 5,000-character description limit.
- Publishing directly to YouTube, saving a history of past descriptions, templates, and links/calls-to-action blocks (e.g. social links) are out of scope for v1.
- The tool is used mainly on a desktop or laptop; phone-sized screens should work but are not a primary target.
- The output language matches the transcript language.
