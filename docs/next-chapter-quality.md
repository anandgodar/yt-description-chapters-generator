# Next: chapter quality (proposed criteria — not yet in the spec)

`/speckit-converge` (29 Nov 2026) found **no gaps**: on real transcripts the generator does exactly what spec 001 says. The spec simply never defines what a *good* chapter title or boundary is. Example output on `tests/fixtures/transcripts/spec-kit-ep03.srt`:

```
0:00 asked Spec Kit to spec      8:40 YouTube rule
1:20 episode starts a brand new project   10:57 generated line
2:59 run specify                  14:26 choice question
4:14 slash skills                 16:40 minor bump
6:53 fast software                18:01 chapter list
                                  19:40 guessing Spec Kit marked those limits
```

Proposed additions (thresholds to be confirmed by the owner), from an independent review:

- **SC-009 (boundary):** on `spec-kit-ep03.srt`, ≥ 90% of generated chapter starts are within ±2 s of a hand-labelled spoken header, and none starts later than its header.
- **SC-010 (unit start):** 100% of chapter starts are the first cue of an R-2 unit; every title's first word is in the section's first unit.
- **FR-006d (header preference):** when a section's first unit is 1–6 words or matches `Step|Part|Chapter N`, that unit is the title verbatim (stated exception to FR-006b).
- **SC-011 (titles):** ≥ 80% of labelled headers appear as the title of the nearest chapter.
- **FR-004a (notice):** unpunctuated transcripts show a visible note that hook and summary lines may be fragments.

Needs a hand-labelled header file per real fixture.
