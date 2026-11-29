# Weak vs strong constitution — same feature prompt, different specs

Two identical Spec Kit projects, one feature description (see below), different constitutions:

- **Weak:** `/speckit-constitution Make good, clean, fast software.` → [`weak/constitution.md`](weak/constitution.md) → [`weak/spec.md`](weak/spec.md)
- **Strong:** seven principles (YouTube rules, grounded in the transcript, local-first, creator in control, tests, speed, accessibility) → [`../../.specify/memory/constitution.md`](../../.specify/memory/constitution.md) → [`../../specs/001-description-chapters-generator/spec.md`](../../specs/001-description-chapters-generator/spec.md)

Feature prompt used for both:

> Build a YouTube description and chapters generator. A creator pastes a transcript (SRT, VTT or plain text with timestamps) and the video title, and gets a ready-to-paste description with a short hook, a summary, a chapters list and a few hashtags. They can edit everything and copy it.

## What changed (independent review by a second model)

| Decision | Weak spec | Strong spec |
|---|---|---|
| Where the transcript goes | assumes it may be sent to an outside text-generation service | never leaves the machine |
| Invented content | forbidden, checked only by manual review | every line cites its transcript segment; ungrounded lines are flagged and left out of copies |
| Broken YouTube rule | warns, still lets you copy | blocks copying, names the rule |
| Description limit | 5,000 characters | 5,000 bytes (UTF-8), no `<` `>` |
| Hashtags | 3–5, no total-count rule | 3 by default; > 60 in total → YouTube ignores all of them |
| Speed (60-min transcript) | 15 seconds | under 1 second |
| Drafts | kept on reload | not stored by default |
| Accessibility | not mentioned | keyboard, screen reader, contrast criteria |

The weak spec did add two good ideas the strong one lacked (per-section regenerate, a clipboard fallback) — a constitution shapes priorities, it doesn't replace thinking.
