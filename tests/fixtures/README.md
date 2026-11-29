# Test fixtures — provenance

Every fixture used by the test suites is listed here (constitution Principle V, research R-15).

## Real transcripts (`transcripts/`)

| File | Source | Notes |
|---|---|---|
| `spec-kit-ep01.srt` | The creator's own episode 1, YouTube auto-captions (SRT), committed with the owner's permission | 330 cues, 21:10, unpunctuated (3 punctuation marks in ~3,224 words). Never modified. |
| `spec-kit-ep03.srt` | The creator's own episode 3, edited captions (SRT), committed with the owner's permission | 388 cues, 22:02, punctuated. Never modified. |

## Derived fixtures (`transcripts/derived/`)

Written deterministically by `scripts/derive-fixtures.ts` (`npm run fixtures`); a second run gives no
git diff. `derived/manifest.json` records, per file, the source, the transformation, the expected cue
count and the first/last cue start/end times, computed from the real source times by a small regex
reader inside the script (not by the app's parser). VTT files also name their source and
transformation in a `NOTE` block; SRT and plain text have no comment syntax, so this table and the
manifest are their record.

| File | From | Transformation |
|---|---|---|
| `ep01-hourless.vtt` | ep01 | WebVTT with hourless `MM:SS.mmm` times, dot separator |
| `ep03-styled.vtt` | ep03 | STYLE/REGION/NOTE blocks, cue ids, cue settings, `<v>`/`<c>`/`<i>`/timestamp tags, entities (`&amp;` for "and" in cue 3, `&nbsp;` in every 7th cue, `&lrm;`/`&rlm;` in cue 5, `&lt;3 &gt;` appended to cue 9) |
| `ep03-bom-crlf.srt` | ep03 | UTF-8 BOM + CRLF line endings |
| `ep01-no-numbers.srt` | ep01 | cue number lines removed |
| `ep03-overlap.srt` | ep03 | every 5th cue end extended by 1,500 ms (overlaps the next cue); cues 11 and 12 written in swapped order |
| `ep01-youtube-copy.txt` | ep01 | plain text, YouTube "Show transcript" copy form: `M:SS` on its own line, cue text on the next |
| `ep03-inline.txt` | ep03 | plain text, one `MM:SS text` line per cue |
| `ep03-untimed.txt` | ep03 | no timestamps; cue texts joined into paragraphs of 12 cues |
| `long-64min.srt` | ep01 + ep03 + ep01 | concatenated, each part shifted to start at the previous part's last cue end; renumbered (> 1 hour) |
| `rolling-ep01.vtt` | ep01 | rolling auto-captions: each cue repeats the previous cue's last line as its first line |

## Edge fixtures (`edge/`)

Hand-written by the implementer (Claude, AI assistant) for unit-level parser cases. They do **not**
satisfy FX-1.

| File | Purpose |
|---|---|
| `chapter-list-story1-s3.txt` | Story 1 scenario 3 (`00:00 Intro` / `04:15 Setup` / `1:02:03 Wrap up`) |
| `chapter-list-story1-s6.txt` | Story 1 scenario 6 (`0:00 Intro` / `0:05 Setup` / `3:00 Demo`) |
| `short-20s.srt` | video shorter than 30 s |
| `bad-timing.srt` | invalid SRT time `00:01:6,000` on line 57 |
| `empty.txt` | empty input |
| `binary.bin` | binary (PNG header bytes) |
| `utf16le-bom.srt` | UTF-16 LE with BOM |
| `utf16-nobom.srt` | UTF-16 LE without BOM |
| `duplicate-ts.txt` | plain text with a repeated timestamp (`0:15` twice) |
| `no-terminators.srt` | SRT with no sentence punctuation |
| `abbrev-decimal.txt` | `Dr. Smith paid 3.5 dollars.` (abbreviation and decimal do not end a sentence) |

The > 5 MB input is generated inside `tests/unit/parse/input.test.ts` at run time and never committed.

## FX-1 synthetic fixtures (`transcripts/synthetic-*`) — pending the v1.2.0 amendment

These are **synthetic** — written for tests, not real transcripts. The approved constitution v1.1.0
(Principle V) asks for *real* fixtures including non-English and right-to-left text; the repository
has only English real transcripts. These files are a stop-gap that is acceptable only under the
proposed constitution v1.2.0 amendment, which is **pending owner approval**. Each entry below is
therefore **pending the v1.2.0 amendment**. Replace them with real transcripts when the owner
supplies them.

Labelling (proposed v1.2.0 three-place rule): `synthetic` in the filename, the first cue / first line
says "synthetic fixture, written for tests", and an entry in this table.

| File | Author / method | Content | Status |
|---|---|---|---|
| `synthetic-ja-01.srt` | **synthetic**. Written by Claude (AI assistant) for tests; regenerate with `scripts/fx1/write-fx1.py` | Japanese (no spaces between words), 45 cues × 3 s (2:14.8), punctuated with `。`; first cue is the synthetic label | pending the v1.2.0 amendment |
| `synthetic-ja-01.tokens.json` | **synthetic** expectation. Generated with `Intl.Segmenter('ja', { granularity: 'word' })` (`isWordLike`) by `scripts/fx1/ja-tokens.mjs` on Node v25.2.1 / ICU 78.1 (the implementing machine; Node 24 LTS was not installed there). **Not checked by hand**: the suite only proves the app's tokenizer agrees with `Intl.Segmenter`, not that the splits are linguistically right | expected word tokens for cues 1–5 | pending the v1.2.0 amendment. **[OWNER] spot-check pending: 5 cues** — the owner or a Japanese reader checks the token lists of cues 1, 2, 3, 4 and 5 and records the result and date here: *not yet done* |
| `synthetic-ar-01.srt` | **synthetic**. Written by Claude (AI assistant) for tests; `scripts/fx1/write-fx1.py` | Arabic (RTL), 45 cues × 3 s (2:14.8), punctuated with `؟` and `.`, no `<` or `>`; first cue is the synthetic label (Arabic label first, then the English "synthetic fixture, written for tests", so the first strong character stays right-to-left) | pending the v1.2.0 amendment |
| `synthetic-ar-01-untimed.txt` | **synthetic**. Same Arabic text as paragraphs (6 cues each); `scripts/fx1/write-fx1.py` | untimed Arabic plain text; first line is the synthetic label | pending the v1.2.0 amendment |
