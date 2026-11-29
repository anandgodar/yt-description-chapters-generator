# Contract: clipboard text for the five copy targets

All targets use `\n` line endings, no trailing newline, no trailing spaces. Flagged generated items
are left out (FR-024); everything else is included exactly as stored.

| Target | Text |
|---|---|
| `hook` | Included hook lines joined with a single space. |
| `summary` | Included summary lines, one per line. |
| `chapters` | One chapter per line: generated/edited → `timeText + " " + title`; unedited existing-list chapter → `raw`. An included chapter whose title is empty or whitespace-only is written as `timeText` alone (no trailing space) and fails `chapters.empty-title`, so the target is blocked. |
| `hashtags` | Included hashtag items joined with a single space, on one line. |
| `description` | The non-empty blocks above in the order hook, summary, chapters, hashtags, joined by one blank line (`\n\n`) (FR-011). Empty blocks are skipped, so there are never two blank lines in a row. |

The video title is never part of any clipboard text (spec Assumptions) but is checked for every
target (FR-016a).

## Example (shape only; hook line from `spec-kit-ep03.srt`, times and hashtags illustrative)

```text
I asked Spec Kit to spec the same YouTube description tool twice with the exact same feature request.

<summary line 1>
<summary line 2>
<summary line 3>

0:00 <title from chapter 1>
3:41 <title from chapter 2>
9:12 <title from chapter 3>

#SpecKit #Constitution #YouTube
```
(Angle-bracket placeholders above are documentation only; real output can never contain `<` or `>`
and still be ready to copy.)

## Copy confirmation (announced via `role="status"`)

Built by the pure `copyConfirmation(evaluation)` (lib-api). Every successful copy ends with the
**flagged clause** (constitution IV, FR-024), with `k = CopyEvaluation.omittedFlagged`. Any left-out
item counts as a "flagged line", whatever its kind (chapter, hook sentence, summary line, hashtag):

| `k` | Flagged clause |
|---|---|
| 0 | `No flagged lines were left out.` |
| 1 | `1 flagged line was left out.` |
| ≥ 2 | `{k} flagged lines were left out.` |

| Target | Confirmation (`{n}` = included items; singular when `n = 1`) |
|---|---|
| `hook` | `Copied the hook ({n} sentence/sentences). {flagged clause}` |
| `summary` | `Copied the summary ({n} line/lines). {flagged clause}` |
| `chapters` | `Copied {n} chapter/chapters. {flagged clause}` |
| `hashtags` | `Copied {n} hashtag/hashtags. {flagged clause}` |
| `description` | `Copied the full description ({bytes} bytes). {flagged clause}` (bytes with thousands separators) |

Examples: `Copied the hook (1 sentence). No flagged lines were left out.` ·
`Copied 5 chapters. 1 flagged line was left out.` ·
`Copied the full description (2,431 bytes). 2 flagged lines were left out.`

Blocked (announced via `role="alert"`; nothing is copied):
`Nothing was copied: the {target name} can't be copied — see the messages above.` with
`{target name}` = `hook`, `summary`, `chapters`, `hashtags`, `full description`; when
`CheckResult.causedBy` is set, the FR-024a attribution suffix from check-catalogue.md is appended.
