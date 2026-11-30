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
(Chromium) against the production build, with axe, a third-party-request guard and a Chromium
timing assertion (generate < 1 s, edit re-check < 100 ms on `long-64min.srt`; R-14).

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

**Language scope (v1)**: English word lists only, with **no language detection**. The creator picks
the **Transcript language** (English / Other, default English; FR-007b). English applies the lists
below; Other applies no list, so every word is a content word, only digit numbers are numbers, and
no filler is removed (constitution II). Any-language transcripts are read, displayed, byte-counted
and word-split with `Intl.Segmenter` either way (research, shared definitions).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against the **approved constitution v1.1.0** (`.specify/memory/constitution.md`) and,
where noted, the **proposed v1.2.0** amendment to Principle V
(`.specify/memory/constitution-v1.2.0-proposed.md`, **pending owner approval**), Principles I–VII
and Input & Output Handling. Every row except the second Principle V row holds under v1.1.0 as
approved; that row passes only if v1.2.0 is approved. Implementation never edits either
constitution file; approving the amendment is the owner's action.

**Update 2026-11-30 (T118):** the owner approved v1.2.0 (commit d695dbe); `.specify/memory/constitution.md`
now reads Version 1.2.0. The second Principle V row passes, and the gate below is a full PASS.

| Principle / section | Requirement | How this plan meets it | Status |
|---|---|---|---|
| I. YouTube rules | Every rule a named pure validator with where/how-to-fix message | `src/lib/validate/*`, catalogue in [contracts/check-catalogue.md](contracts/check-catalogue.md) | ✅ |
| I | Checked on the exact copied text after flagged lines are left out; blocked copy names cause (incl. flagged chapter) | `evaluateCopyTargets` builds clipboard text then validates it; attribution rule (R-13) | ✅ |
| I | Title ≤ 100, no `<`/`>` checked; blocks all targets | `validateTitle`; matrix row 1; char unit chosen conservatively (R-4) | ✅ |
| I | Last-chapter check skipped with visible note for plain text without duration; doesn't block | `chapters.last-before-end` `skipped` status, note severity (R-6) | ✅ |
| I | Bytes not characters; `<`/`>` positions; fix never silent | `utf8ByteLength`, `validateBannedChars` with fix applied only via `applyFix` | ✅ |
| I | Hashtags: > 60 incl. title blocks; no spaces; default cap 15 | R-5 token rule; `validateHashtagTotal`, `validateHashtagItems` | ✅ |
| I | All constants in one module with source, kind, last-checked | `src/lib/rules.ts` (R-16) + shape test + `release-check` | ✅ |
| II. Grounded | Extractive generator; content words & numbers must appear in cited segment; NFC + case-insensitive compare | R-1 shared definitions (NFC, `’`→`'`, simple `toLowerCase`, documented limits), R-3, R-11; guarantee 2 in [contracts/lib-api.md](contracts/lib-api.md) | ✅ |
| II | Content word = not in the stopword list *for the transcript's language*; no list → every word is content | `VideoDetails.language`: English → English lists; Other → no lists, every word content, no filler removed (FR-007b) | ✅ |
| II | Flagged lines labelled and left out until edited/approved; edited lines re-checked with note only; approved not re-checked | `ItemStatus` state machine in [data-model.md](data-model.md) | ✅ |
| II | Existing chapter list recognised by shape only, used verbatim, never regenerated or flagged | R-7 detection step 3; `origin: 'existing-list'`, no regenerate | ✅ |
| II | Not enough material → empty with note | `sectionNotes`; blocked chapter states for *generated* chapters only — existing lists are always kept and reported (R-6) | ✅ |
| III. Local-first | No third-party requests ever; offline after load; no API key; no persistence | CSP, system fonts, service worker, purity/storage scans, e2e request guard (R-10) | ✅ |
| III | Optional AI step | Out of scope for this feature; nothing built | ✅ (n/a) |
| IV. Creator control | Edit everything; re-check every edit; no posting; one-click/one-key copy with omitted count; regenerate warns | Edit reducers, copy shortcuts (R-17), `<dialog>` confirm | ✅ |
| V. Test what matters | Parser/validator/grounding unit tests before UI polish; message assertions; multi-byte byte test | Task order will follow; catalogue tests assert messages | ✅ |
| V | v1.1.0 (approved): real fixtures, including non-English and RTL. Proposed v1.2.0: real fixtures for the creator's language; labelled synthetic allowed for languages/scripts the creator does not publish in | 2 real English transcripts (the creator's language) + 10 derived variants with recorded provenance; non-English and RTL covered by labelled synthetic fixtures (FX-1) | ✅ v1.2.0 approved (d695dbe); FX-1 committed and green (T118, 2026-11-30). Complexity Tracking #1 resolved |
| VI. Simple & fast | Static SPA; every runtime dep justified; benchmarks < 1 s / < 100 ms | React only (justified below); `npm run bench` (reference M1) + Chromium timing assertion in the e2e test (R-14) | ✅ |
| VII. Accessible | Keyboard, live regions, not colour alone, AA contrast, 200% zoom | [contracts/ui.md](contracts/ui.md); axe in e2e + manual smoke check | ✅ |
| Input & Output Handling | No timestamps; < 30 s; existing lists; `M:SS`/`H:MM:SS`; input forms; 5 MB; Unicode/`Intl.Segmenter`/RTL; no drafts saved | R-6, R-7 (incl. UTF-16 "save as UTF-8" message), R-9, R-12; `dir="auto"` | ✅ (RTL untested until FX-1) |

**Runtime dependency justification (constitution VI)**: `react` + `react-dom` — the user chose React
for the UI; editable lists with live re-validation across five targets are where a declarative
renderer saves real code. Nothing else ships: tokenising uses `Intl.Segmenter`, clipboard uses
`navigator.clipboard`, dialogs use `<dialog>`, byte counting is hand-written.

**Blocking task-level requirement FX-1 (Principle V; must be a task in `tasks.md` before the
fixtures-suite and generator tasks).** Add at least one non-English fixture written without spaces
(Japanese or Chinese) and at least one right-to-left fixture (Arabic or Hebrew), timed, ≥ 2 minutes
each, plus an untimed version of the RTL one. Real transcripts are preferred; **synthetic ones are
acceptable for these non-English/RTL cases only if labelled** (constitution v1.2.0, Principle V, approved by the owner 2026-11-29, commit d695dbe) (`synthetic` in the filename, a
"synthetic fixture" note inside the file, and an entry in `tests/fixtures/README.md`). The fixtures
suite runs SC-002a/SC-005/SC-008 and the byte, grapheme-position and word-split checks on them
(research R-15). Neither FX-1 nor the feature may be marked done until they are committed and green.

**Gate result (post-analysis)**: **CONDITIONAL.** Against approved v1.1.0: PASS with one recorded
deviation (Principle V, Complexity Tracking #1), so the feature can be built but not declared done.
It becomes a full PASS only when (1) the project owner approves the v1.2.0 amendment to Principle V
(an owner action; no task edits the constitution) and (2) blocking task FX-1 is committed and
green. If v1.2.0 is not approved, T118 stays unchecked and is reported. **Both conditions met
2026-11-30 (T118): gate is PASS.** The Phase 1
design introduced no new dependency, storage, network path or rule outside the constitution, and
the blocking matrix is copied row-for-row from FR-019a. The former deviation on Principle II (English
lists applied to every transcript) is removed by the Transcript language field.

## English word lists (`src/lib/text/lang/en.ts`)

Committed here verbatim so they are reviewed with the plan; `en.ts` must match exactly (a unit test
compares the exported arrays with this section's lists, sorted). All entries are comparison keys
(NFC, `’`/`‘` → `'`, lower case; research shared definitions). Lists are applied **only when the
Transcript language is English** (FR-007b); with Other, no list below is used.

**Stopwords, group A — function words (250):**

```text
a about above after again against all almost also although always am among an and another any
anyone anything are aren't around as at away back be because been before being below between both
but by can can't cannot could couldn't did didn't do does doesn't doing don't done down during each
either else enough even ever every everything few for from further had hadn't has hasn't have
haven't having he he'd he'll he's her here here's hers herself him himself his how how's however i
i'd i'll i'm i've if in into is isn't it it'd it'll it's its itself just least less let's many may
me might mine more most much must mustn't my myself neither never no nor not nothing now of off
often on once only onto or other others otherwise our ours ourselves out over own per perhaps quite
rather same shall shan't she she'd she'll she's should shouldn't since so some someone something
sometimes somewhat still such than that that'd that'll that's the their theirs them themselves then
there there'd there'll there's these they they'd they'll they're they've this those though through
thus till to together too toward towards under unless until up upon us very via was wasn't we we'd
we'll we're we've were weren't what what'll what's whatever when when's where where's whether which
while who who'd who'll who's whoever whole whom whose why why's will with within without won't
would wouldn't yet you you'd you'll you're you've your yours yourself yourselves
```

**Stopwords, group B — spoken fillers and discourse words (never removed from text; only excluded
from scoring, title edges and hashtags):**

```text
actually ah alright anyway anyways basically bit come comes coming came dunno eh er erm get gets
getting go goes going gone gonna got gotta gotten guess guys hey hi hello hmm honestly kind kinda
know knows knew let lets like literally look looked looking looks lot lots made make makes making
maybe mean means meant mhm mm need needs nope oh ok okay ooh pretty put puts really right said say
says see seen seriously sort sorta stuff sure take takes taking thing things think thinking thinks
thought took totally tried try trying uh uhm um use used uses using wanna want wanted wants way ways
well went yeah yep yes yup
```

(`you` is in group A and `know` in group B, so the phrase `you know` is two stopwords; `like` and
`know` are stopwords but are never removed from the text.)

**Stopwords, group C — number words (stopwords for scoring, title edges and hashtags, but treated
as numbers by the grounding check, R-11):**

```text
zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred
hundreds thousand thousands million millions billion billions first second third fourth fifth
half once twice dozen
```

(`once` appears in both A and C; that is harmless — the union is what matters.)

**Filler-removal words (FR-007a; removed from hook and summary text as whole words):**

```text
um uh uhm erm ah hmm mm mhm
```

**Filler-removal phrases (removed only when followed by a comma or at the end of a unit):**

```text
you know
```

`er` is **not** removed (the list stays conservative: `er` is also a word in other languages, and a
creator who picks English for mixed-language captions should not lose it); `like` is **not**
removed (`I like it`).

**Abbreviations that do not end a sentence (R-2):**

```text
mr mrs ms dr prof sr jr st vs etc e.g i.e
```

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
│   └── platform/         # clipboard.ts, file.ts, shortcuts.ts, registerSw.ts, perf.ts (only DOM-API code)
└── sw/sw.template.js     # service worker template filled at build
tests/
├── fixtures/
│   ├── README.md         # provenance of every fixture; lists each synthetic one (FX-1)
│   ├── transcripts/      # 2 real English episodes (unchanged) + derived/ (R-15)
│   │                     # + FX-1 non-English/RTL fixtures (real, or `synthetic-*` labelled)
│   └── edge/             # hand-written unit-level edge cases (do not satisfy FX-1)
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
2. Fixtures (`derive-fixtures`, edge cases, **FX-1 non-English/RTL fixtures — blocking**) and
   parser tests → parsers (Story 1 foundation).
3. Validators + catalogue message tests + blocking-matrix test → validators, `evaluateCopyTargets`.
4. Grounding tests → grounding check.
5. Generator tests (determinism, extractive guarantee, R-1 to R-3 rules on fixtures) → generator.
   **Stories 1→2→3 are then wired in the UI in priority order.**
6. UI components, keyboard, live regions; e2e test (incl. Chromium timing assertion, R-14);
   benchmarks; then UI polish (constitution V: polish only after 1–5 are green).

## Risks

| Risk | Mitigation |
|---|---|
| ICU version differences between Node and browsers change word splits for CJK/Thai | Determinism guaranteed per engine; fixture tests run in Node; e2e spot-checks in Chromium. |
| `Math.log`/`Math.sqrt` are implementation-approximated, so scores can differ in the last bits between engines | Output is promised *deterministic per engine* only; 9-decimal rounding before comparison; hashtag ranking uses integer comparisons only (R-3d). |
| Creator leaves Transcript language on English for a non-English transcript | The language field sits next to the title with the hint "Choose Other if the transcript is not in English"; the parse summary repeats the choice; generation is extractive so output stays grounded. |
| Shape-only chapter-list rule misreads a short-line timestamped transcript | Spec-mandated; parse summary always says how input was read. |
| Unpunctuated captions give run-on hook/summary lines | Accepted (R-2); creator edits; grounded by construction. |
| Tuning values (W, `√L`, spacing, thresholds) give weak chapters on some videos | Values fixed in `params.ts` (full list in R-16); changes are reviewed against all fixtures, never per fixture. Only 2 real episodes (one speaker) back these values today. |
| No non-English/RTL fixtures yet; 2 real English ones only | Blocking task FX-1 (labelled synthetic, allowed by v1.2.0, approved 2026-11-29); done and green, gate PASS (T118, 2026-11-30). Real transcripts replace them when the owner supplies them. |
| Japanese token expectations come from `Intl.Segmenter` itself, so they prove agreement with ICU, not linguistic correctness | Stated in `tests/fixtures/README.md`; owner (or a Japanese reader) spot-checks 5 cues. |
| Chromium timing assertion flaky on slow CI hardware | Budgets are the constitution's; a failure is investigated, not relaxed (R-14). |
| YouTube Help pages not yet re-checked | `release-check` blocks release (constitution). |

## Complexity Tracking

Against approved **v1.2.0** (owner approval 2026-11-29, commit d695dbe): no deviations. Deviation #1
below existed under v1.1.0 and is resolved.

| # | Former deviation | Resolved by | Status |
|---|---|---|---|
| 1 | Principle V (v1.1.0): tests use *real* fixtures, including non-English and right-to-left text. The repo has only 2 real transcripts, both English. | Constitution v1.2.0: real transcripts stay required for the creator's language (English, met by the 2 real episodes); labelled synthetic fixtures are allowed for non-English and RTL (FX-1). | **Resolved 2026-11-30 (T118).** The owner approved v1.2.0 (commit d695dbe). FX-1 files are committed, labelled `synthetic` in all three places, and `parse.suite`, `chapters.suite`, `description.suite` are green on them. They remain labelled synthetic and are replaced by real transcripts when the owner supplies them. |
| 2 | Principle II: content words and fillers depend on the transcript's language; v1 applied the English lists to every transcript. | Transcript language field (FR-007b): Other uses no lists. | Removed (analysis finding C1). |

Known limitation, not a deviation: generation quality is backed by one speaker's two English
episodes only. Synthetic fixtures are replaced by real ones when the owner supplies them.

Nothing else deviates: no new runtime dependency beyond React (justified above), no storage, no
network path.
