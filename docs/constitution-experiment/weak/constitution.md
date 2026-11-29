<!--
Sync Impact Report
- Version change: (unversioned template) → 1.0.0
- Modified principles:
  - [PRINCIPLE_1_NAME] → I. Good: Correct Behavior
  - [PRINCIPLE_2_NAME] → II. Clean: Readable, Simple Code
  - [PRINCIPLE_3_NAME] → III. Fast: Measured Performance
  - [PRINCIPLE_4_NAME] → removed (user input defines three principles)
  - [PRINCIPLE_5_NAME] → removed (user input defines three principles)
- Added sections: Quality Gates, Development Workflow, Governance
- Removed sections: none (unused principle slots 4–5 dropped)
- Follow-up TODOs:
  - Project name inferred from directory name ("weak-constitution"); confirm or rename.
  - No technology stack or numeric thresholds were supplied; per-feature specs/plans
    MUST supply them (see Principle III and Quality Gates).
-->

# Weak Constitution Project Constitution

## Core Principles

### I. Good: Correct Behavior

- Every feature MUST have acceptance criteria in its spec that describe observable behavior.
- Every acceptance criterion MUST be covered by at least one automated test.
- All automated tests MUST pass before a change is merged.
- Known defects MUST be recorded as tasks or issues; they MUST NOT be silently shipped.

Rationale: "Good" software is software that does what its spec says. Tests tied to acceptance
criteria make that claim checkable.

### II. Clean: Readable, Simple Code

- Code MUST pass the project's configured formatter and linter with zero errors.
- New code MUST NOT introduce dead code, commented-out code, or unused dependencies.
- Abstractions (new layers, patterns, frameworks) MUST be justified in the plan by a current
  requirement; speculative generality is not a justification (YAGNI).
- Names of public functions, types, and modules MUST describe their purpose without requiring
  a comment to explain them.

Rationale: Clean code is cheaper to change. Tooling enforces the mechanical parts; the plan
review enforces the judgment parts.

### III. Fast: Measured Performance

- Every feature spec MUST state at least one measurable performance target (e.g., latency,
  throughput, startup time, memory) with a numeric threshold.
- Every plan MUST describe how each target is measured.
- A feature MUST NOT be marked complete until its performance targets are measured and met,
  or the shortfall is documented and accepted in review.
- Optimizations that reduce clarity (Principle II) MUST be backed by a measurement showing
  the target is otherwise missed.

Rationale: "Fast" only means something against a number. Measuring first prevents both slow
software and premature optimization.

## Quality Gates

A change is mergeable only when all of the following hold:

1. Automated tests pass (Principle I).
2. Formatter and linter report zero errors (Principle II).
3. Performance targets for affected features are measured and met, or a documented
   exception is approved (Principle III).

## Development Workflow

- Work follows the Spec Kit flow: specify → plan → tasks → implement.
- The plan's Constitution Check MUST evaluate Principles I–III explicitly and record any
  violation with its justification.
- Every change MUST be reviewed against the Quality Gates before merge.

## Governance

- This constitution supersedes other development practices for this project.
- Amendments are made via `/speckit-constitution`, MUST include a Sync Impact Report, and
  MUST be committed as a separate change.
- Versioning follows semantic versioning: MAJOR for removing or redefining a principle,
  MINOR for adding a principle or materially expanding guidance, PATCH for clarifications.
- Compliance is checked at every plan (Constitution Check) and every code review; unresolved
  violations block merge.

**Version**: 1.0.0 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
