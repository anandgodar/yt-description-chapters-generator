# Contract: user interface

Single page, one column on narrow screens, two columns (input/source | output) from 960 px. All
DOM access lives in `src/ui/`; logic comes from `src/lib` only. Stable `data-testid`s listed here
are what the end-to-end test uses.

## Regions and controls (in tab order)

| # | Control | Accessible name | testid | Behaviour |
|---|---|---|---|---|
| 1 | File input (`.srt,.vtt,.txt,text/plain`) | "Load transcript file" | `file-input` | Size checked before reading (R-9). |
| 2 | Textarea, `dir="auto"` | "Transcript" | `transcript` | Paste or type. |
| 3 | Text input, `dir="auto"` | "Video title (required, up to 100 characters)" | `title` | Live count `42 / 100`; errors via `aria-describedby`. |
| 4 | Text input | "Video duration (optional, like 12:30)" | `duration` | |
| 4a | Select: English / Other | "Transcript language" | `language` | Default English. Hint: "Choose Other if the transcript is not in English. Other uses no word lists." Changing it after a draft exists shows the note "Regenerate to use the new language." and does not change the draft (FR-007b). |
| 5 | Button | "Generate" / "Regenerate" | `generate` | Parses, shows parse summary, generates. Regenerate with edits opens confirm `<dialog>` (FR-025). Hidden for chapter-list input. |
| 6 | Parse summary (`role="status"`) | — | `parse-summary` | Messages from input-formats.md. |
| 7 | Hook editor: one input per line (edit only; no add/remove, FR-020) | "Hook sentence {n}" | `hook-{n}` | |
| 8 | Summary editor | "Summary line {n}" | `summary-{n}` | |
| 9 | Chapters editor: time + title per row, plus add/remove | "Chapter {n} time", "Chapter {n} title" | `chapter-{n}-time`, `chapter-{n}-title` | Blocked states replace the list. Each generated chapter has a source link (row 11). |
| 10 | Hashtag editor | "Hashtag {n}" | `hashtag-{n}` | Shows total `3 of 60 (0 in title)`. |
| 11 | Per item with citations (every generated chapter, hook sentence, summary line, hashtag): "Source: 4:15–4:32" link-button | "Show source for {item}" | `source-{id}` | Scrolls to and focuses the cited segment in the source viewer (FR-009). |
| 12 | Per flagged item: "Approve" button | "Approve {item}" | `approve-{id}` | |
| 13 | Per `<`/`>` failure: "Fix" button | "Replace < with ‹ in {item}" | `fix-{id}` | Never auto-applied. |
| 14 | Description preview (read-only) with byte meter `2,431 / 5,000 bytes` | "Full description preview" | `description-preview` | Shows exactly the copy text. |
| 15 | Five copy buttons | "Copy hook" … "Copy full description" | `copy-hook`, `copy-summary`, `copy-chapters`, `copy-hashtags`, `copy-description` | `aria-disabled="true"` + reason when blocked/empty; clicking a blocked one copies nothing and announces why. |
| 16 | Source viewer: list of segments, each `tabindex="-1"` | "Transcript sources" | `segment-{index}` | Cited segment highlighted with outline **and** the text label "Cited". |

## Keyboard

- Everything reachable with Tab/Shift+Tab; visible focus ring (≥ 3:1 contrast).
- Copy shortcuts (also shown next to each button): `Alt+Shift+H` hook, `Alt+Shift+S` summary,
  `Alt+Shift+C` chapters, `Alt+Shift+T` hashtags, `Alt+Shift+D` full description; matched on
  `event.code`, `preventDefault()` so no character is typed.
- Dialog: Enter confirms only when the confirm button is focused; Escape cancels.

## Status and announcements

- `role="status"` (polite): parse summary, copy confirmations, "checks updated" is **not**
  announced on every keystroke (only changes in readiness: "Chapters are ready to copy." /
  "Chapters can't be copied: 1 problem.").
- `role="alert"`: parse errors and the message shown when a blocked copy is attempted.
- Each status row: icon (✓ / ✕ / ⓘ) + text word ("Ready", "Blocked", "Note") — never colour alone.
- Errors are linked to their field (constitution VII): every item input (`chapter-{n}-time`,
  `chapter-{n}-title`, `hook-{n}`, `summary-{n}`, `hashtag-{n}`) and the title/duration fields have
  `aria-describedby` pointing at the ids of their own status rows and notes, and
  `aria-invalid="true"` while a blocking check fails on that item. Text-level failures with an
  item location (`CheckResult.location` via `ItemSpan`) are attached to that item's input.

## Themes and layout

- `prefers-color-scheme` light/dark; colour tokens defined on `:root`; all text ≥ 4.5:1, large text
  and UI borders ≥ 3:1 (WCAG 2.2 AA), checked by axe in the e2e test.
- Works at 200% zoom and 320 px width with no horizontal scroll.
- System font stack; no external assets (CSP in R-10).

## Performance marks (for the e2e timing assertion, R-14)

`src/ui/platform/perf.ts` sets User Timing marks only (`performance.mark`/`measure`; nothing shown,
sent or stored): `generate:start` → `generate:end` (Generate action until the five copy states are
committed) and `edit:start` → `edit:end` (one edit's input event until its re-check is committed).
The e2e test asserts `generate` < 1,000 ms and median `edit` < 100 ms in Chromium on
`long-64min.srt`.
