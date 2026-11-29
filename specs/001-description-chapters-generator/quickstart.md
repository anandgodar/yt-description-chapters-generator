# Quickstart & Validation Guide

**Feature**: `001-description-chapters-generator` | **Plan**: [plan.md](plan.md)

How to prove the feature works. Behaviour details live in [contracts/](contracts/) and
[data-model.md](data-model.md); this file only says what to run and what you should see.

## Prerequisites

- Node.js 24 LTS and npm.
- Playwright's Chromium: `npx playwright install chromium` (one-time).
- For the performance gate: the reference setup (Apple M1 MacBook Air, 8 GB, current Chrome,
  on mains power, no heavy apps).

## Setup

```bash
npm ci
npm run fixtures      # regenerates tests/fixtures/transcripts/derived/ from the two real episodes;
                      # must produce no git diff (the derived files are committed)
```

## Automated validation

| Command | Proves | Expected |
|---|---|---|
| `npm run typecheck` | Strict TypeScript across `src/` and `tests/` | No errors. |
| `npm test` | Parsers, validators (pass + every fail message), grounding, generator determinism, blocking matrix, purity/no-network/no-storage scans, rules-module shape | All pass. |
| `npm run test:fixtures` | SC-002a, SC-005, SC-008 over all fixtures | For every timestamped fixture: cue times match the source exactly; every *ready* chapters copy passes all FR-013 validators; 100% of hook/summary lines equal a cited unit with only fillers removed and are ≤ 200 chars. |
| `npm run bench` | Principle VI | `long-64min.srt`: parse + generate + check < 1,000 ms; one edit re-check < 100 ms (median of 20 runs). Record the numbers printed on the reference setup. |
| `npm run e2e` | One end-to-end flow (below) | Passes; zero requests to any origin other than the app's; Chromium timing budgets met. |
| `npm run build && npm run preview` | Static build, CSP, service worker | Opens on `http://localhost:4173`. |
| `npm run release-check` | Constitution release gate | Fails (exit 1) while any `TODO(YOUTUBE_HELP_CHECK)` remains in `src/lib/rules.ts`. |

## The end-to-end scenario (`tests/e2e/flow.spec.ts`)

Against the production build, keyboard only:

1. Load `tests/fixtures/transcripts/spec-kit-ep03.srt` with the file input; type a title.
2. Press Generate → parse summary announces "Read as SRT: 388 cues…"; hook, 2–5 summary lines,
   ≥ 3 chapters starting `0:00`, 3 hashtags appear; all five targets show "Ready".
3. Change chapter 2's time to 5 s after chapter 1 → chapters and description show "Blocked" with
   the `chapters.min-length` message; fix it → "Ready" again.
4. Type `<` in the hook → message with position; the text is unchanged until you press "Fix", which replaces it with `‹`; hook "Ready".
5. Press `Alt+Shift+D` → clipboard equals the description preview text; status announces the copy.
6. Throughout: no request to another origin; axe reports no WCAG 2.2 AA violations in light and
   dark colour schemes.
7. **Chromium timing assertion** (R-14): load `tests/fixtures/transcripts/derived/long-64min.srt`,
   press Generate, then make 10 single-character edits; read the `generate` and `edit` User Timing
   measures via `page.evaluate` and assert `generate` < 1,000 ms and median `edit` < 100 ms.

## Manual checks (before each release / any UI change)

1. **Keyboard + screen reader smoke check** (constitution gate 4): with VoiceOver, complete load →
   generate → edit → approve → regenerate (confirm dialog) → copy; every status and failure is
   spoken.
2. **Network** (SC-007): DevTools → Network, "Preserve log", full session → only same-origin
   requests during load, none after; then go offline and reload → app still opens.
3. **Story 1 scenario 3 & 6**: paste each chapter list from `tests/fixtures/edge/` → "Read as an
   existing chapter list", lines unchanged; scenario 6 shows the chapter 1 length failure and
   blocks chapters + description.
4. **SC-002b on YouTube**: paste the copied chapters for an SRT, a WebVTT and a plain-text fixture
   (one > 1 hour: `long-64min.srt`) into a private/unlisted test video; confirm chapters show.
   Record date and result in the release notes.
5. **Rules re-check**: read each YouTube Help page listed in `src/lib/rules.ts`, update
   `lastChecked`, and run `npm run release-check` → exit 0.
