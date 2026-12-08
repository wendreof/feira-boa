# Intent, spec, and plan

GitHub Issues are the status record (`docs/agents/issue-tracker.md`). Markdown files are working copies linked both ways (playbook linkage). Do not open a second backlog.

## When to write files

- Small fix: issue body is enough. No `intent.md`.
- Feature or behavior change: after the user agrees, add a folder `docs/intent/<issue>-<slug>/` with the three files below. `<issue>` is the GitHub issue number.
- Design doc path used by Superpowers: `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`. Put the same issue number in its first line and link it from `spec.md`.
- Implementation plan path: `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`, unless the user asked for `docs/plans/`. First line cites the issue. Link it from `plan.md`.

## intent.md

```
# Intent: <title>
Author: <name>. Status: draft.
Issue: #<n>
## Problem
## Proposed outcome
## Affected users and systems
## Constraints
## Open questions
```

The user corrects the draft before it is committed. Status moves to `accepted` only when the issue is accepted for design.

## spec.md

```
# Spec: <title>
From: intent.md. Issue: #<n>. Status: ready for review.
## Requirements
- R1. <testable statement>
## Design
- <files or modules, named>
## Constraints met
| Constraint | Met by |
| --- | --- |
## Open questions
## Areas of concern
1. <clash or risk>. Owner: <person or role>.
```

A human accepts the spec before implementation. Numbered requirements are what `plan.md` and `REVIEW.md` cite.

## plan.md

```
# Plan: <title>
From: intent.md and spec.md. Issue: #<n>
## Files that change
## Order of work
1. <step> (R1)
## Risks
## Proof
- <exact test command and what it asserts>
```

If implementation leaves the plan, update `plan.md` in the same user commit as the code. Agents do not commit that themselves unless asked.

## After the user commits

Comment on issue `#<n>` with the commit SHA and the paths. That is the link from the tracker back to Git.
