# Validation record

Checks that only the project owner can run (tasks.md [OWNER] tasks). Nothing below has been run:
implementation never records a result, date or "pass" for a check it did not run.

## T116a — Reference-machine benchmark (Apple M1 MacBook Air, 8 GB)

*Not yet run — owner.* Run `npm run bench` and the e2e timing check on the reference machine and
record the printed numbers and the date here. (Numbers from the implementing machine are in the
implementation report, labelled with that machine; they are not the measurement of record.)

## T117 — Keyboard + VoiceOver smoke check and network/offline check (SC-006, SC-007)

*Not yet run — owner.* quickstart.md "Manual checks" 1–3: VoiceOver flow (load → generate → edit →
approve → regenerate → copy), DevTools network log for a full session, offline reload, and the
Story 1 scenario 3 and 6 chapter lists. Record date and results here.

## FX-1 Japanese token spot-check (5 cues)

*Not yet run — owner.* Check the token lists of cues 1–5 in
`tests/fixtures/transcripts/synthetic-ja-01.tokens.json` and record the result and date in
`tests/fixtures/README.md`.

## T119 — Release gate

*Not yet run — owner.* Re-check each YouTube Help source in `src/lib/rules.ts`, set `lastChecked`,
confirm the R-4 character unit, run `npm run release-check` (exit 0), and do SC-002b on YouTube (SRT,
WebVTT and plain-text fixtures, one over an hour). Record results and date here.
