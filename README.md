# YouTube Description & Chapters Generator

A local-first tool for YouTube creators: paste or load a transcript (SRT, WebVTT or plain text, with
or without timestamps) and your video title, and get a ready-to-paste description — hook, summary,
chapters and hashtags — that follows YouTube's rules and never invents anything that isn't in your
transcript. Everything can be edited, every edit is re-checked straight away, and each of the five
parts (hook, summary, chapters, hashtags, full description) copies with one click or one key.

**Status:** implemented (v1). Built with [GitHub Spec Kit](https://github.com/github/spec-kit) and
Claude Code, one stage at a time, as part of a video series. Not released yet: the release gate
(`npm run release-check`) stays red until the YouTube Help pages behind each rule are re-checked.

- Constitution (approved v1.1.0): [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- Feature spec, plan, tasks: [`specs/001-description-chapters-generator/`](specs/001-description-chapters-generator/)
- Experiment — weak vs strong constitution: [`docs/constitution-experiment/`](docs/constitution-experiment/)
- Validation record (owner checks): [`docs/validation.md`](docs/validation.md)

## What it does

- **Reads** SRT, WebVTT and plain text, and says how it read the input (format, cues/lines, length).
  A plain-text list that already looks like chapters (`0:00 Intro`) is used exactly as written and
  only checked.
- **Chapters**: placed where the vocabulary changes most, at cue starts, at most one per 2 minutes,
  each titled with 2–8 words copied from its section. Checked against every YouTube chapter rule
  (first at `0:00`, at least 3, each ≥ 10 s, ascending, last ≥ 10 s before the end).
- **Hook, summary, hashtags**: whole sentences or caption phrases copied from the transcript (only
  filler words such as "um" are removed), and hashtags from repeated words. Every line shows the
  transcript section it came from; anything that cannot be traced is flagged and left out of copies
  until you edit or approve it.
- **Checks run on the exact clipboard text**: description ≤ 5,000 UTF-8 bytes, no `<` or `>` (with
  a one-click fix you choose), hashtags ≤ 60 including the title, no spaces in a hashtag, title
  required and ≤ 100 characters.
- **Keyboard**: everything works with Tab/Enter; copy shortcuts `Alt+Shift+H` (hook), `S` (summary),
  `C` (chapters), `T` (hashtags), `D` (full description).

## Privacy

Your transcript never leaves your computer. The app makes no network requests (the production
build ships a Content-Security-Policy with `connect-src 'none'`), uses no account or API key, stores
nothing (no cookies, localStorage or IndexedDB — closing or reloading the tab clears the draft), and
works offline after the first load (a service worker caches only the app's own files).

## Transcript language

The **Transcript language** field has two choices. **English** (default) applies the English word
lists: stopwords, number words, filler removal and abbreviations. **Other** applies no word list:
every word counts as a content word, only digit numbers are numbers, and nothing is removed. There
is no language detection — choose Other for any transcript that is not in English. Changing the
choice applies on the next Generate/Regenerate.

## Run it

Requires Node.js 24 LTS (or newer) and npm.

```bash
npm ci
npm run dev                         # development server
npm run build && npm run preview    # production build on http://localhost:4173
```

## Tests

```bash
npm run typecheck       # strict TypeScript
npm test                # unit tests: parsers, validators (exact messages), grounding, generator, blocking matrix, purity scans
npm run test:fixtures   # fixture suites: SC-002a, SC-005, SC-008 over every fixture
npm run bench           # performance budgets on the 64-minute fixture
npx playwright install chromium   # once
npm run e2e             # one end-to-end test: production build, keyboard only, axe, RTL, timing, no foreign requests
npm run fixtures        # regenerate derived fixtures (must produce no git diff)
npm run release-check   # fails while any rule still says TODO(YOUTUBE_HELP_CHECK)
```

## Fixtures

Two real English transcripts (the creator's own episodes) plus 10 derived format variants are listed
with their provenance in [`tests/fixtures/README.md`](tests/fixtures/README.md). The Japanese and
Arabic (right-to-left) fixtures are **synthetic**, written for tests: they are a stop-gap that is
allowed only by the proposed constitution v1.2.0 amendment, which is still **pending owner
approval**, and they will be replaced by real transcripts when available.
