# Implementation Plan: YouTube Description & Chapters Generator

**Branch**: `001-description-chapters-generator` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-description-chapters-generator/spec.md`

## Summary

A creator pastes or loads a transcript (SRT, WebVTT or plain text) and a title, and gets a hook,
summary, chapters and hashtags that obey YouTube's rules and reuse only words from the transcript,
can edit everything, and copies any of five targets. It is built as a static Vite + React +
TypeScript single-page app with no backend. All logic is pure TypeScript under `src/lib`: format
detection and parsers, chapter-list detection, a TextTiling-style topic segmenter, extractive
selection of hook/summary/title runs/hashtags, a grounding check, named YouTube-rule validators and
copy-target assembly that checks the exact clipboard text. The UI in `src/ui` is a thin React layer
over `src/lib`. Every open planning question is answered with a fixed, deterministic rule in
[research.md](research.md); the optional AI step is out of scope.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict`), built to ES2022; Node.js 24 LTS for tooling

**Primary Dependencies**: Runtime: `react`, `react-dom` (only). Dev-only: `vite`,
`@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test`, `@axe-core/playwright`,
`@types/react`, `@types/react-dom`. Exact versions pinned at scaffold time (R-8).

**Storage**: None. No `localStorage`/`sessionStorage`/IndexedDB/cookies; state is in-memory React
state only (FR-028). Service worker caches only the app's own static files (R-10).

**Testing**: Vitest (unit, fixture suites, benchmarks) on `src/lib`; one Playwright end-to-end test
(Chromium) against the production build, with axe and a third-party-request guard.

**Target Platform**: Current and previous major of desktop Chrome, Edge, Firefox, Safari (all
support `Intl.Segmenter`); usable on mobile browsers for reading/light editing. Static hosting or
`vite preview`.

**Project Type**: Single-project static web app (SPA), no backend.

**Performance Goals**: 60-minute transcript: parse + generate + check < 1 s; re-check after one edit
< 100 ms, on the reference M1 MacBook Air (constitution VI); measured by `npm run bench` (R-14).

**Constraints**: No network requests except loading the app from its own origin (CSP
`connect-src 'none'`); offline after first load; input ≤ 5 MB; deterministic output; WCAG 2.2 AA;
keyboard-only operable; all YouTube constants in `src/lib/rules.ts` with source and check date.

**Scale/Scope**: One creator, one video at a time; transcripts up to ~2 hours / 5 MB; ~16 lib modules,
~12 UI components, one page.

No `NEEDS CLARIFICATION` remains: the six open questions from the spec are resolved in
[research.md](research.md) R-1 to R-6.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against constitution v1.1.0, Principles I–VII and Input & Output Handling.

| Principle / section | Requirement | How this plan meets it | Status |
|---|---|---|---|
| I. YouTube rules | Every rule a named pure validator with where/how-to-fix message | `src/lib/validate/*`, catalogue in [contracts/check-catalogue.md](contracts/check-catalogue.md) | ✅ |
| I | Checked on the exact copied text after flagged lines are left out; blocked copy names cause (incl. flagged chapter) | `evaluateCopyTargets` builds clipboard text then validates it; attribution rule (R-13) | ✅ |
| I | Title ≤ 100, no `<`/`>` checked; blocks all targets | `validateTitle`; matrix row 1; char unit chosen conservatively (R-4) | ✅ |
| I | Last-chapter check skipped with visible note for plain text without duration; doesn't block | `chapters.last-before-end` `skipped` status, note severity (R-6) | ✅ |
| I | Bytes not characters; `<`/`>` positions; fix never silent | `utf8ByteLength`, `validateBannedChars` with fix applied only via `applyFix` | ✅ |
| I | Hashtags: > 60 incl. title blocks; no spaces; default cap 15 | R-5 token rule; `validateHashtagTotal`, `validateHashtagItems` | ✅ |
| I | All constants in one module with source, kind, last-checked | `src/lib/rules.ts` (R-16) + shape test + `release-check` | ✅ |
| II. Grounded | Extractive generator; content words & numbers must appear in cited segment; NFC + case fold | R-1 shared definitions, R-3, R-11; guarantee 2 in [contracts/lib-api.md](contracts/lib-api.md) | ✅ |
| II | Flagged lines labelled and left out until edited/approved; edited lines re-checked with note only; approved not re-checked | `ItemStatus` state machine in [data-model.md](data-model.md) | ✅ |
| II | Existing chapter list recognised by shape only, used verbatim, never regenerated or flagged | R-7 detection step 3; `origin: 'existing-list'`, no regenerate | ✅ |
| II | Not enough material → empty with note | `sectionNotes`, blocked chapter states | ✅ |
| III. Local-first | No third-party requests ever; offline after load; no API key; no persistence | CSP, system fonts, service worker, purity/storage scans, e2e request guard (R-10) | ✅ |
| III | Optional AI step | Out of scope for this feature; nothing built | ✅ (n/a) |
| IV. Creator control | Edit everything; re-check every edit; no posting; one-click/one-key copy with omitted count; regenerate warns | Edit reducers, copy shortcuts (R-17), `<dialog>` confirm | ✅ |
| V. Test what matters | Parser/validator/grounding unit tests before UI polish; real messy fixtures; message assertions; multi-byte byte test | Task order will follow; fixtures R-15; catalogue tests assert messages | ⚠️ see note |
| VI. Simple & fast | Static SPA; every runtime dep justified; benchmarks < 1 s / < 100 ms | React only (justified below); `npm run bench` | ✅ |
| VII. Accessible | Keyboard, live regions, not colour alone, AA contrast, 200% zoom | [contracts/ui.md](contracts/ui.md); axe in e2e + manual smoke check | ✅ |
| Input & Output Handling | No timestamps; < 30 s; existing lists; `M:SS`/`H:MM:SS`; input forms; 5 MB; Unicode/`Intl.Segmenter`/RTL; no drafts saved | R-6, R-7, R-9, R-12; `dir="auto"` | ✅ |

**Runtime dependency justification (constitution VI)**: `react` + `react-dom` — the user chose React
for the UI; editable lists with live re-validation across five targets are where a declarative
renderer saves real code. Nothing else ships: tokenising uses `Intl.Segmenter`, clipboard uses
`navigator.clipboard`, dialogs use `<dialog>`, byte counting is hand-written.

**Note on Principle V (not a violation, an open owner action)**: the constitution requires *real*
non-English and right-to-left fixtures. The repo has two real English episodes. Derived fixtures
(R-15) cover every messy-format case from real content; non-English/RTL are covered only by small
synthetic snippets until the owner adds real ones. This must be closed before the feature is
declared done and is listed as a task prerequisite.

**Gate result (pre-research)**: PASS. **Gate result (post-design)**: PASS — the Phase 1 design
(data model, contracts) introduced no new dependency, storage, network path or rule outside the
constitution; the blocking matrix is copied row-for-row from FR-019a.

## Project Structure

### Documentation (this feature)

```text
specs/001-description-chapters-generator/
├── plan.md              # This file
├── research.md          # Phase 0: R-1…R-17 (open questions answered)
├── data-model.md        # Phase 1: entities, item state machine
├── quickstart.md        # Phase 1: how to validate
├── contracts/
│   ├── lib-api.md        # src/lib public API + guarantees
│   ├── input-formats.md  # accepted grammars, parse messages
│   ├── output-format.md  # exact clipboard text per target
│   ├── check-catalogue.md# rule ids, messages, blocking matrix
│   └── ui.md             # controls, keyboard, announcements
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
index.html
vite.config.ts            # react plugin; build-only CSP + service-worker plugins (R-10)
tsconfig.json
package.json              # scripts: dev, build, preview, typecheck, test, test:fixtures, bench, e2e, fixtures, release-check
playwright.config.ts
scripts/
├── derive-fixtures.ts    # R-15, deterministic
└── release-check.ts      # fails while TODO(YOUTUBE_HELP_CHECK) remains
src/
├── lib/                  # pure TS — no DOM, no network, no storage
│   ├── index.ts          # public API (contracts/lib-api.md)
│   ├── types.ts
│   ├── rules.ts          # every YouTube rule + app policy, with source/kind/lastChecked
│   ├── text/             # normalize.ts, tokenize.ts, count.ts (bytes/chars/graphemes), lang/en.ts
│   ├── parse/            # detect.ts, srt.ts, vtt.ts, plain.ts, chapterList.ts, timestamp.ts, index.ts
│   ├── generate/         # params.ts, units.ts (R-2), fillers.ts, salience.ts, topics.ts (R-1),
│   │                     # chapters.ts, titles.ts, hook.ts, summary.ts, hashtags.ts, index.ts
│   ├── ground/           # grounding.ts (R-11)
│   ├── validate/         # title.ts, chapters.ts, description.ts, hashtags.ts, messages.ts
│   ├── copy/             # assemble.ts, evaluate.ts, blockingMatrix.ts (R-13)
│   └── edit/             # reducers.ts (edit/approve/add/remove/applyFix)
├── ui/
│   ├── App.tsx, main.tsx, styles.css
│   ├── components/       # InputPanel, ParseSummary, HookEditor, SummaryEditor, ChaptersEditor,
│   │                     # HashtagEditor, SourceLink, SourceViewer, DescriptionPreview, CopyBar,
│   │                     # StatusList, LiveRegions, ConfirmDialog
│   ├── useDraft.ts       # useReducer over src/lib/edit + evaluateCopyTargets
│   └── platform/         # clipboard.ts, file.ts, shortcuts.ts, registerSw.ts (only DOM-API code)
└── sw/sw.template.js     # service worker template filled at build
tests/
├── fixtures/
│   ├── transcripts/      # 2 real episodes (unchanged) + derived/ (R-15)
│   └── edge/             # hand-written edge cases; synthetic non-English/RTL snippets (labelled)
├── unit/                 # mirrors src/lib; purity.test.ts; rules.test.ts; blockingMatrix.test.ts
├── fixtures-suite/       # SC-002a, SC-005, SC-008 over every fixture
├── bench/                # pipeline.bench.ts (R-14)
└── e2e/flow.spec.ts      # the single Playwright test
```

**Structure Decision**: single project. `src/lib` is the tested core and imports nothing from
`src/ui`; `src/ui/platform` is the only place that touches browser APIs (file, clipboard,
keyboard, service worker). Vitest's config includes only `tests/unit`, `tests/fixtures-suite` and
`tests/bench`; Playwright only `tests/e2e`.

## Implementation order (input to /speckit-tasks)

1. Scaffold, `rules.ts`, text utilities, purity/rules tests.
2. Fixtures (`derive-fixtures`, edge cases) and parser tests → parsers (Story 1 foundation).
3. Validators + catalogue message tests + blocking-matrix test → validators, `evaluateCopyTargets`.
4. Grounding tests → grounding check.
5. Generator tests (determinism, extractive guarantee, R-1 to R-3 rules on fixtures) → generator.
   **Stories 1→2→3 are then wired in the UI in priority order.**
6. UI components, keyboard, live regions; e2e test; benchmarks; then UI polish (constitution V:
   polish only after 1–5 are green).

## Risks

| Risk | Mitigation |
|---|---|
| ICU version differences between Node and browsers change word splits for CJK/Thai | Determinism guaranteed per engine; fixture tests run in Node; e2e spot-checks in Chromium. |
| Shape-only chapter-list rule misreads a short-line timestamped transcript | Spec-mandated; parse summary always says how input was read. |
| Unpunctuated captions give run-on hook/summary lines | Accepted (R-2); creator edits; grounded by construction. |
| Tuning values (W, `√L`, thresholds) give weak chapters on some videos | Values fixed in `params.ts`; changes are reviewed against all fixtures, never per fixture. |
| No real non-English/RTL fixtures yet | Owner action (Principle V note above). |
| YouTube Help pages not yet re-checked | `release-check` blocks release (constitution). |

## Complexity Tracking

No constitution violations. Nothing to justify.
