# Contract: accepted input formats

Detection order and parsing rules are in [../research.md](../research.md) R-7. This file is the
grammar the parser tests are written against.

## Pre-processing (all formats)

1. Size: > 5 MB (5,242,880 bytes, UTF-8) → error `too-large` ("This transcript is 6.2 MB; the
   limit is 5 MB. Nothing was read."). Checked before decoding.
2. Files only: UTF-16 check on the raw bytes (`checkFileEncoding`): bytes start with `FF FE` or
   `FE FF`, or ≥ 40% of the first 512 bytes are `00` → error `utf16` ("This file is saved as
   UTF-16 text. Save it as UTF-8 and load it again. Nothing was read."). Checked before decoding.
3. Decode UTF-8 (fatal); strip one leading U+FEFF; `\r\n`/`\r` → `\n`; NFC.
4. Empty after trimming → `empty`. Contains U+0000 or > 1% U+FFFD → `not-text`.

No language detection is done. Any language is read; the creator's Transcript language choice
(English / Other, FR-007b) only decides which word lists apply after parsing.

## Timestamps

| Context | Form | Example | Regex (anchored) |
|---|---|---|---|
| SRT | `HH:MM:SS,mmm` (dot tolerated) | `00:01:02,500` | `(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})` |
| WebVTT | `HH:MM:SS.mmm` or `MM:SS.mmm` | `00:01:02.500`, `01:02.500` | `(?:(\d{1,2}):)?(\d{2}):(\d{2})\.(\d{3})` |
| Plain text / duration field | `M:SS`, `MM:SS`, `H:MM:SS`, `HH:MM:SS`, optional `[ ]` | `4:15`, `00:00`, `1:02:03`, `[12:30]` | `\[?(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)\]?` |

Minutes and seconds 00–59 (SRT/VTT minutes/seconds > 59 → `bad-timing` with line number).

## SRT

```text
[cue number line]          optional
START --> END [settings]   required; settings ignored
text line(s)               tags <i> <b> <u> <font…> {\anN} stripped
(blank line)
```
Cues sorted by start (stable). Overlaps kept. Zero cues → `no-cues`.

## WebVTT

```text
WEBVTT[ header text]
(blank)
NOTE … / STYLE … / REGION …   blocks skipped
[cue id]
START --> END [settings]
text with <c.x> <v Name> <i> <00:00:01.000> tags stripped; &amp; &lt; &gt; &nbsp; &lrm; &rlm; decoded
```
Rolling duplicate first line removed (R-7).

## Plain text

- **Chapter list** (FR-006c): every non-empty line is `TS` + whitespace + 1–10 words, counted as
  word tokens (`Intl.Segmenter` `isWordLike`, research shared definitions — so a short Japanese
  title counts its segmented words, not characters). Kept verbatim.
  Examples that MUST be read as chapter lists: Story 1 scenarios 3 and 6.
- **Timed**: any line starts with `TS`. `TS text` on one line, or `TS` alone followed by text
  lines. Lines before the first `TS` = untimed preamble.
- **Untimed**: paragraphs (blank-line separated), or lines if only one paragraph.

## Parse summary messages (FR-004)

- `Read as SRT: 330 cues, 21:10 long.` Every summary ends with the language in use:
  ` Transcript language: English.` or ` Transcript language: Other (no word lists).`
- `Read as WebVTT: 412 cues, 22:00 long.`
- `Read as plain text with timestamps: 180 lines, at least 21:05 long (enter the duration for the exact length).`
- `Read as an existing chapter list: 3 chapters. They are used exactly as written and only checked.`
- `Read as plain text without timestamps: 14 paragraphs. Chapters need timestamps, so none were made.`
- `Could not read the transcript: this file is saved as UTF-16 text. Save it as UTF-8 and load it again.`
- Errors: `Could not read the transcript: line 57 has the time "00:01:6,000", which is not a valid SRT time (expected HH:MM:SS,mmm).`
