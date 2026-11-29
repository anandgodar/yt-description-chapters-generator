# YouTube Description & Chapters Generator

A local-first tool for YouTube creators: paste a transcript (SRT, VTT or plain text with timestamps) and your video title, and get a ready-to-paste description — hook, summary, chapters and hashtags — that follows YouTube's rules and never invents anything that isn't in your transcript.

**Status:** specification stage. Built with [GitHub Spec Kit](https://github.com/github/spec-kit) and Claude Code, one stage at a time, as part of a video series.

- Constitution (v1.1.0): [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
- Feature spec + clarifications: [`specs/001-description-chapters-generator/spec.md`](specs/001-description-chapters-generator/spec.md)
- Experiment — weak vs strong constitution: [`docs/constitution-experiment/`](docs/constitution-experiment/)

Next: `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` and `/speckit-implement` (next episode). The open algorithm questions for the plan are listed at the end of the spec.

Note: the YouTube limits in the constitution are marked `TODO(YOUTUBE_HELP_CHECK)` until they are re-checked against YouTube Help before the first release.
