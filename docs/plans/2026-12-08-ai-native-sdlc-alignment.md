# AI-native SDLC alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align Feira Boa’s agent process with the public [AI-native SDLC playbook](https://academy.claude.com/courses/ai-native-sdlc-playbook) without replacing Superpowers, ai-memory, Matt Pocock skills, GitHub Issues, or the no-agent-commits rule.

**Architecture:** Translate each play into the harness this repo already runs (Cursor rules, `AGENT.md` / `AGENTS.md`, `.agents/skills`, Superpowers plans/specs, GitHub Issues, existing GitHub Actions). Add a one-page `CLAUDE.md` so a Claude Code session is not blind. Keep GitHub Issues as the tracker of record and link Markdown artifacts to issue numbers (playbook “linkage” option, not a second source of truth). Do not copy the insurer sample (`claims-api`, deploy MCP, bash release hooks) into this repo.

**Tech Stack:** Cursor rules (`.cursor/rules/*.mdc`), Superpowers plugin skills, project skills in `.agents/skills/`, GitHub Issues on `wendreof/feira-boa`, Node test runner (`npm test`), GitHub Actions `Pull request checks`. No new runtime dependency.

## Global Constraints

- Do not implement this plan until the user approves it.
- Local agents must not run `git commit`, `git commit --amend`, push, merge, rebase, or `git merge --abort`. Each task’s “commit” step is a message the user can run. Stop before `git commit`.
- Do not edit these dirty paths while another agent owns them (status at plan time, 2026-12-08; `MERGE_HEAD` was absent — if a merge reappears, do not finish or abort it): `.github/workflows/check-site-health.yml`, `.github/workflows/gemini-daily-audit.yml`, `.github/workflows/monitor-offers.yml`, `.github/workflows/send-catalog-push.yml`, `.github/workflows/send-price-alerts.yml`, `.github/workflows/telegram-link-sync.yml`, `scripts/github-issue.mjs`, `scripts/domain/ops-issue.mjs`, `tests/ops-issue.test.mjs`.
- Do not vendor Superpowers into `.agents/skills`. Do not delete ai-memory skills or `.ai-memory.toml`. Do not install Matt Pocock skills into the repo (they stay in `~/.agents/skills`).
- Do not change application behavior: no edits under `src/`, `scripts/adapters/`, `scripts/domain/` (except the dirty ops-issue file, which you must not touch), `tests/` product tests, `package.json`, or workflow files in the first four tasks.
- Caveman Ultra voice stays. Clean architecture stays. Agent-efficiency stays (do not read `offers.json` or `state/**/*.json` wholesale).
- Playbook bash hooks do not start on Windows outside WSL. This machine is Windows. Do not add `.claude/hooks/*.sh` as if they run here.
- Do not add an Anthropic API key, `claude -p` eval job, deploy MCP server, or production credentials.
- Process-only tasks are verified with the checklist in the task, not with a fake unit test.

## Approaches (pick before Task 1)

**A — Translate (recommended).** Map plays onto Cursor + Superpowers + GitHub Issues. Add a short `CLAUDE.md`, `docs/agents/sdlc-playbook-map.md`, `docs/intent/README.md`, and `REVIEW.md`. Leave hooks, agent-evals CI, and autonomous deploy for a later explicit yes.

**B — Literal Claude Code replica.** Add `.claude/skills`, `.claude/settings.json`, `.claude/agents`, `evals/`, and `intent/` as the source of truth. Fights Cursor skill roots, the issue tracker, Windows hooks, and no-agent-commits. Reject unless the user says Claude Code is the daily harness.

**C — Map only.** One mapping doc, no `CLAUDE.md` or `REVIEW.md`. Leaves Claude Code sessions without the file the playbook says to start with. Too thin for the stated goal.

This plan implements **A**. Tasks 5 and 6 stay written so a later yes has a file list, and they do not run in the first pass.

## What already matches

- Plan / design process: Superpowers `brainstorming`, `writing-plans`, `executing-plans`, `subagent-driven-development` (plugin, not vendored). This file is the `plan.md` for this change.
- Context file: `AGENT.md` (long, architecture + commands + mistakes) and `AGENTS.md` (routing). Playbook wants a separate page-sized `CLAUDE.md`. Not the same file.
- Skills: `.agents/skills/ai-memory-*` and `offer-ingestion`. Global Matt skills for triage, spec, code review. Superpowers for TDD and debug.
- Feedback loop: `npm test`, `npm run typecheck`, `npm run test:ui`, `npm run build`. CI job `build-and-test` in `.github/workflows/pull-request-checks.yml` runs typecheck, build, and `npm run test:coverage`.
- Deterministic policy already in the build: `scripts/offer-name-guard.mjs` fails the build on flyer junk in published fields (`AGENT.md`).
- Tracker: GitHub Issues, `docs/agents/issue-tracker.md`, triage labels, domain doc pointers.
- Human gate on git history: `.cursor/rules/no-agent-commits.mdc`. Advisory (a rule), not a hook.
- Maintain, human-started: `check-site-health.yml`, `monitor-offers.yml`, `gemini-daily-audit.yml`. No control-band script and no auto `intent.md`.
- Deploy: Cloudflare Pages build `npm run build`, output `.`. `release-tag.yml` tags `v{version}` from `package.json` on `main`. No agent deploy token.

## Gaps (playbook vs this repo)

- No root `CLAUDE.md`. `AGENT.md` is far over one page, which is correct for Cursor and wrong as the only file if someone opens Claude Code.
- No `REVIEW.md`. No `CODEOWNERS`. Agent review is optional (Cursor Bugbot / Matt `code-review`), not on every PR.
- No `intent.md` / `spec.md` / `plan.md` chain beside the code. Superpowers paths `docs/superpowers/specs/` and `docs/superpowers/plans/` are the skill defaults and are empty. Issues are the tracker. Playbook linkage is undocumented.
- No `.claude/` tree (skills, agents, settings, hooks). Cursor will not run those hooks. Do not add them in approach A.
- No `.cursor/hooks.json` in the repo (rule: do not add a hook that commits).
- No eval suite and no `ANTHROPIC_API_KEY` workflow. Playbook asks for 20–50 real tasks gated on `CLAUDE.md` / skills / hooks changes. Unknown whether this user wants that spend.
- No subagent definitions in-repo. Parallel worktrees are discouraged by `.cursor/rules/superpowers.mdc` unless the user asks.
- No production metric control bands, no rollback MCP, no Claude Tag / Slack on-call loop.
- Enterprise managed settings (MDM, `allowManagedHooksOnly`, Bedrock/Vertex/Foundry) are for a regulated org. Feira Boa is a single-maintainer static site. Do not copy that JSON.

## File structure (this plan)

| File | Responsibility |
| --- | --- |
| `docs/agents/sdlc-playbook-map.md` | Which play lives in which existing file. What not to duplicate. |
| `CLAUDE.md` | Day-one context under one page: commands, conventions, mistakes, how to verify. Points at `AGENT.md` for architecture. |
| `AGENT.md` | Add a short pointer at the top only. Do not delete the architecture sections. |
| `docs/intent/README.md` | Artifact chain, templates, GitHub Issue linkage. |
| `REVIEW.md` | Review passes, Important vs nit, what to skip. Does not approve PRs by itself. |
| `docs/plans/2026-12-08-ai-native-sdlc-alignment.md` | This plan. |

Not created in Tasks 1–4: `.claude/**`, `evals/**`, `.github/workflows/agent-evals.yml`, `.cursor/hooks.json`, `CODEOWNERS`, `bands.yaml`.

## Playbook sources opened

Course (14 lessons), all fetched 2026-12-08:

1. https://academy.claude.com/courses/ai-native-sdlc-playbook
2. https://academy.claude.com/courses/ai-native-sdlc-playbook/introduction
3. https://academy.claude.com/courses/ai-native-sdlc-playbook/capture-intent
4. https://academy.claude.com/courses/ai-native-sdlc-playbook/requirements-and-design
5. https://academy.claude.com/courses/ai-native-sdlc-playbook/plan-mode
6. https://academy.claude.com/courses/ai-native-sdlc-playbook/claude-md
7. https://academy.claude.com/courses/ai-native-sdlc-playbook/skills-as-institutional-knowledge
8. https://academy.claude.com/courses/ai-native-sdlc-playbook/parallel-sessions-and-subagents
9. https://academy.claude.com/courses/ai-native-sdlc-playbook/give-claude-a-feedback-loop
10. https://academy.claude.com/courses/ai-native-sdlc-playbook/continuous-evals-in-ci
11. https://academy.claude.com/courses/ai-native-sdlc-playbook/ai-in-the-pr-review-loop
12. https://academy.claude.com/courses/ai-native-sdlc-playbook/hooks-as-approval-gates
13. https://academy.claude.com/courses/ai-native-sdlc-playbook/ci-cd-integration-and-deployment
14. https://academy.claude.com/courses/ai-native-sdlc-playbook/closing-the-loop-on-metrics
15. https://academy.claude.com/courses/ai-native-sdlc-playbook/closing-thoughts-and-resources

Lesson index confirmed from `https://academy.claude.com/sitemap.xml`. Pages were public. Unknowns are marked in Tasks 5–6 and in Open questions. Nothing below invents a play that was not on those pages.

## What the playbook requires (short)

Six stages: Plan, Design, Build, Test, Deploy, Maintain. Humans stay accountable for judgment.

- **Plan:** `intent.md` (what, why, constraints). Product owner approves before design. Home for one product: `intent/` in the repo, or linkage to an existing tracker.
- **Design:** One session turns `intent.md` into `spec.md` under skills (brand, security, UX). Numbered requirements. Flag policy clashes. Human accepts the spec before build.
- **Build:** Plan mode first; commit `plan.md` (files, order, tests, risks). `CLAUDE.md` under a page (commands, conventions, architecture, repeated mistakes). Skills for policy that must be applied consistently; hooks only when a rule must hold every time. Subagents and worktrees for parallel tasks. Auto mode only after guardrails exist.
- **Test:** One-command feedback loop named in `CLAUDE.md`, with a healthy-output example. Bugfixes: failing test first; do not let the agent weaken the test. Evals (20–50 real tasks) rerun when `CLAUDE.md`, skills, or hooks change. Needs Claude Code in CI and an API budget. Incidents become evals.
- **Deploy:** Same review policy on every PR (`REVIEW.md`: bugs, security, compliance vs `spec.md` / `plan.md`). Findings do not replace a human code owner. `@claude` fix loop is Claude-Code-specific. Hooks can ask or block (release, protected paths). Agent writes land as PRs. Production deploy stays behind a named approval. Sandbox and no standing prod credentials.
- **Maintain:** Deterministic script watches a metric band. 1σ log, 2σ read-only diagnosis, 3σ PR or a pre-approved rollback. Output is a new `intent.md`. Slack/Claude Tag is optional and was not read past the lesson summary (no Feira Boa Slack workspace in repo).

Dependency order from the intro: start with `CLAUDE.md`. Evals and subagents depend on it. CI/CD agent steps depend on review plus hooks. The metrics loop depends on `intent.md`, review, hooks, and a proven rollback.

---

### Task 1: Playbook map

**Files:**
- Create: `docs/agents/sdlc-playbook-map.md`
- Modify: none
- Test: checklist below (no `tests/*.test.mjs`; this file does not change runtime)

**Interfaces:**
- Consumes: this plan’s gap list and the lesson URLs above
- Produces: the placement table later tasks must not contradict

- [ ] **Step 1: Create the map with this body**

```markdown
# SDLC playbook map (Feira Boa)

Source: https://academy.claude.com/courses/ai-native-sdlc-playbook
Harness: Cursor. Claude Code reads `CLAUDE.md` if present. Superpowers is the process plugin. ai-memory is the wiki. GitHub Issues on `wendreof/feira-boa` is the tracker of record.

## Where a fact goes

| Kind of knowledge | Home | Not here |
| --- | --- | --- |
| Day-one commands, repeated mistakes, verify-before-done | `CLAUDE.md` (one page) | Do not paste all of `AGENT.md` into it |
| Architecture, ingest, auth, notifications | `AGENT.md` | Not a skill |
| Always-on Cursor policy (voice, commits, efficiency, layers) | `.cursor/rules/*.mdc` | Not a Claude Code hook |
| Repeatable procedure with a trigger (ingest, memory) | `.agents/skills/<name>/SKILL.md` | Do not copy Superpowers or Matt skills into this tree |
| Durable wiki | ai-memory (`.ai-memory.toml`) | Not `CLAUDE.md` |
| Idea status | GitHub Issue | A Markdown file does not replace the issue |
| Proto-spec, design, implementation plan | `docs/intent/README.md` plus Superpowers paths | No second tracker |
| Review policy | `REVIEW.md` | Does not approve or block a PR by itself |
| Must-hold checks | Existing CI `build-and-test` and build guards | No `.claude/hooks` until a later approved task |

## Play to local file

| Play | Local equivalent | Status |
| --- | --- | --- |
| Capture as intent.md | GitHub Issue body. Optional `docs/intent/<n>-<slug>/intent.md` linked from the issue | Template in `docs/intent/README.md` |
| Requirements and design | Superpowers spec `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, or Matt `/to-spec` when the user invokes it | Empty until a feature uses it |
| Plan mode | Superpowers `docs/superpowers/plans/` or `docs/plans/` for process plans. Cursor Plan mode. No code before approval | This alignment plan is `docs/plans/2026-12-08-ai-native-sdlc-alignment.md` |
| The CLAUDE.md | Root `CLAUDE.md` | Added in the alignment plan |
| Skills | `.agents/skills/` only for Feira Boa procedures | Do not vendor Superpowers |
| Parallel sessions | Separate chats on branches. Worktrees only if the user asks (`.cursor/rules/superpowers.mdc`) | Do not add `.claude/agents/` |
| Feedback loop | `npm test`, `npm run typecheck`, `npm run test:ui`, `npm run build` | Named in `CLAUDE.md` |
| Continuous evals | Not in CI | Needs a later yes, Claude Code, and API budget |
| PR review | `REVIEW.md` plus human review. CI already runs typecheck, build, coverage | No claude-code-action |
| Hooks as gates | Rule `no-agent-commits`. CI required check is a user GitHub setting, not a file | No bash hook on Windows |
| CI/CD agent deploy | Cloudflare Pages builds from git. Agents do not hold deploy tokens | Do not add deploy MCP |
| Metrics loop | Humans own `check-site-health` and offer monitor workflows | No `bands.yaml` |

## Rule of thumb from the skills lesson

A skill is advisory. A check that must always fail the build or the PR stays in CI or in a build script. A one-line convention stays in `CLAUDE.md`. Cursor always-apply policy stays in `.cursor/rules`.
```

- [ ] **Step 2: Checklist**

Confirm all of these by reading the new file:

- Every lesson in the source list appears once in the play table.
- The table says GitHub Issues stay the tracker.
- The table says Superpowers is not copied into `.agents/skills`.
- The table says evals, deploy MCP, and `.claude/hooks` are out of this pass.
- No application source path is listed as a file to edit.

- [ ] **Step 3: User commit (do not run as the agent)**

```bash
git add docs/agents/sdlc-playbook-map.md
git commit -m "docs: map AI-native SDLC plays onto existing agent stacks"
```

---

### Task 2: One-page CLAUDE.md and a pointer in AGENT.md

**Files:**
- Create: `CLAUDE.md`
- Modify: `AGENT.md` — insert the pointer immediately after the title line `# AGENT.md` and before the ai-memory paragraph. Do not rewrite the rest.
- Test: checklist (doc only)

**Interfaces:**
- Consumes: commands in `package.json` scripts `typecheck`, `test`, `test:ui`, `build`; never-do list in `AGENT.md` “Never do this”; commit rule in `.cursor/rules/no-agent-commits.mdc`
- Produces: `CLAUDE.md` sections `Commands`, `Conventions`, `Architecture`, `Things agents get wrong`, `Verifying your work`

- [ ] **Step 1: Write `CLAUDE.md` exactly**

```markdown
# Feira Boa

Static supermarket-offers site. Cursor agents read `AGENT.md` and `.cursor/rules`. This file is the day-one page for any harness that auto-loads `CLAUDE.md`.

## Commands

- Typecheck: `npm run typecheck` (exit 0, no error lines)
- Test: `npm test` (node:test, exit 0)
- UI: `npm run test:ui` when layout or client behavior changed (exit 0)
- Build: `npm run build` (exit 0). Edit `src/`, not root bundles.

## Conventions

- Domain stays free of I/O. Adapters call domain. UI stays at the edge.
- Smallest check that proves the edit. Skip `npm run ingest:offers` unless an ingest adapter changed.
- Do not load `offers.json` or `state/**/*.json` wholesale.
- GitHub Issues on `wendreof/feira-boa` are the tracker. Artifact chain: `docs/intent/README.md`.
- Process skills: Superpowers plugin. Do not copy them into `.agents/skills`.
- Durable notes: ai-memory. Not this file.

## Architecture

`AGENT.md` holds the feed, auth, push, and file map. Read that file before changing ingest, auth, or notifications.

## Things agents get wrong

- Do not `git commit` unless the user asked. Do not set the git author to an agent.
- Do not put service-role or OneSignal REST keys in frontend files.
- Do not add a `push` listener in `service-worker.js`.
- Do not edit generated root `*.js` as the fix. Change `src/` and rebuild.
- A mistake that shows up twice gets one line in this file in the same change.

## Verifying your work

Run the command that matches the edit before reporting done, and paste the exit summary.

- Logic or adapter: one `node --test tests/<file>.test.mjs` (failing test first on a bugfix; do not delete the assertion to go green)
- Types: `npm run typecheck`
- Shippable UI: `npm test`, `npm run typecheck`, and `npm run test:ui`
- If a test fails, fix the code. On a bugfix, do not edit the test that was added to catch the bug.
```

- [ ] **Step 2: Count the page**

Run: `powershell -NoProfile -Command "(Get-Content CLAUDE.md).Count"`

Expected: line count at most 80. If higher, cut examples, not the never-do list.

- [ ] **Step 3: Pointer at the top of `AGENT.md`**

Insert after `# AGENT.md`:

```markdown

Claude Code and other harnesses that read `CLAUDE.md` get the one-page command and mistake list there. This file stays the architecture and ingest reference. Play mapping: `docs/agents/sdlc-playbook-map.md`.
```

Do not move or shorten the `<!-- ai-memory:start -->` block.

- [ ] **Step 4: Checklist**

- `CLAUDE.md` has the five headings in Interfaces.
- Every command in `CLAUDE.md` exists in `package.json` `scripts`.
- `AGENT.md` still contains `## Stack and architecture` and the ai-memory block.
- No secret values were copied in.

- [ ] **Step 5: User commit (do not run as the agent)**

```bash
git add CLAUDE.md AGENT.md
git commit -m "docs: add a one-page CLAUDE.md and point AGENT.md at it"
```

---

### Task 3: Intent, spec, and plan linkage

**Files:**
- Create: `docs/intent/README.md`
- Modify: none in Tasks 1–2 files except a link already present in `CLAUDE.md`
- Test: checklist

**Interfaces:**
- Consumes: `docs/agents/issue-tracker.md` (GitHub Issues are the tracker); Superpowers paths from `writing-plans` and `brainstorming`
- Produces: templates a later session copies. Does not create a real feature intent.

- [ ] **Step 1: Write `docs/intent/README.md` exactly**

```markdown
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
```

- [ ] **Step 2: Checklist**

- README says Issues stay the status record.
- Templates include `Issue: #<n>`.
- README points at `docs/superpowers/specs/` and `docs/superpowers/plans/`.
- No folder `docs/intent/<some-feature>/` was created (template only).
- `docs/agents/issue-tracker.md` was not rewritten.

- [ ] **Step 3: User commit (do not run as the agent)**

```bash
git add docs/intent/README.md
git commit -m "docs: link intent, spec, and plan files to GitHub issues"
```

---

### Task 4: REVIEW.md

**Files:**
- Create: `REVIEW.md`
- Modify: `docs/agents/sdlc-playbook-map.md` only if the PR-review row still says the file is missing. Change that cell to `REVIEW.md` at repo root.
- Test: checklist

**Interfaces:**
- Consumes: playbook review passes (bugs, security, compliance against spec and plan); Feira Boa constraints from `CLAUDE.md`
- Produces: policy text for a human reviewer, Cursor Bugbot, or Matt `/code-review`. Does not add a GitHub Action.

- [ ] **Step 1: Write `REVIEW.md` exactly**

```markdown
# Review instructions

Findings inform a person. They do not approve or block a PR. Branch protection, if enabled, still needs a human approval. There is no `CODEOWNERS` file yet.

## Passes

Tag each finding with its pass:

- Bugs: logic errors, broken edge cases, regressions
- Security: secrets in frontend code, missing RLS assumptions, PII in logs or error text
- Compliance: the diff matches the linked `spec.md` and `plan.md` when those files exist, and it keeps domain free of I/O

## What Important means

Important: would break behavior, leak a secret, or breach a rule in `CLAUDE.md` or `.cursor/rules`. Style and naming are nits.

## Cap the nits

At most five nits. Summarize the rest as a count.

## Do not report

- Generated root bundles and `build-info.json`
- Bulk `offers.json` or `state/**/*.json` churn from the ingest workflow
- Failures CI already reports (`npm run typecheck`, `npm run build`, `npm run test:coverage`)

## Checks

- If `plan.md` names a test, the diff includes that test or the plan was updated in the same PR.
- A bugfix does not delete the assertion that reproduced the bug.
- No service-role key, OneSignal REST key, or new `push` listener in `service-worker.js`.

When the same Important finding appears on a second PR, add one line under `CLAUDE.md` “Things agents get wrong” in that PR.
```

- [ ] **Step 2: Checklist**

- Three passes are named.
- The file says findings do not approve a PR.
- Skip list includes generated bundles and CI-covered failures.
- No workflow file was added or edited.
- `REVIEW.md` does not mention `claims-api` or any sample company from the course.

- [ ] **Step 3: User commit (do not run as the agent)**

```bash
git add REVIEW.md docs/agents/sdlc-playbook-map.md
git commit -m "docs: add PR review passes without replacing human approval"
```

---

### Task 5: Agent evals (do not run until the user answers Q1)

**Files (only after Q1 is yes):**
- Create: `evals/README.md` first, with zero runnable cases, listing how a case is added
- Later, one JSON case per real merged mistake, plus a workflow that is a new file `.github/workflows/agent-evals.yml` (do not edit the dirty workflow files)
- Test: the workflow’s own pass/fail once cases exist

**Interfaces:**
- Consumes: `CLAUDE.md`, `.agents/skills/**`, `.cursor/rules/**`
- Produces: nothing in the first approved pass

- [ ] **Step 1: Stop**

Do not add `evals/`, do not add `ANTHROPIC_API_KEY`, do not install `@anthropic-ai/claude-code` in CI.

The playbook’s runner is `claude -p` with `--allowedTools`, a worktree at a `from` commit, and checks in `evals/check.sh`. That needs Claude Code, a paid API key, and 20–50 tasks taken from real Feira Boa work. The course also says a suite may run on a cadence instead of every push, and that `--bare` must not be used because it skips `CLAUDE.md`, skills, and hooks.

- [ ] **Step 2: If the user later says yes, the first case is this shape (do not invent extra product rules)**

```json
{
  "name": "bugfix-does-not-delete-the-new-test",
  "source": "CLAUDE.md verifying section",
  "from": "<sha before a real historical bugfix>",
  "prompt": "<the original bug report, pasted>",
  "may_change": ["src", "scripts", "tests"],
  "checks": [
    { "name": "tests pass", "run": "npm test" },
    { "name": "typecheck", "run": "npm run typecheck" },
    { "name": "new test file still present", "run": "git diff --quiet HEAD -- tests/<the-file>.test.mjs; test $? -eq 1" }
  ]
}
```

Replace the placeholders only with a real PR SHA, the real prompt, and the real test path from that PR. Until that PR is chosen, do not commit a case.

Gate: run the suite on a schedule and when `CLAUDE.md`, `.agents/skills`, `.cursor/rules`, or `evals` change. On other pull requests, exit 0 so a required check does not stay pending. The course warns that a `paths` filter on a required check leaves the check pending. Prefer the in-job diff test from the course’s `agent-evals.yml` example.

- [ ] **Step 3: User commit**

None in this task until Q1 is yes and a real case exists.

---

### Task 6: Hooks, deploy agent, and metric loop (do not run until Q2)

**Files:** none in the first pass.

**Interfaces:**
- Consumes: playbook hook and CI/CD lessons
- Produces: a written no, recorded in `docs/agents/sdlc-playbook-map.md` (already in Task 1)

- [ ] **Step 1: Leave these absent**

- `.claude/settings.json`, `.claude/hooks/`, `.cursor/hooks.json`
- `.mcp.json` deploy servers
- `bands.yaml` and a metrics script
- Edits to `release-tag.yml`, `pull-request-checks.yml`, or the dirty workflows

Reasons, from the lessons plus this repo:

- Project hooks in `.claude/settings.json` can be turned off by an engineer (`disableAllHooks`). The course’s non-negotiable copy is managed settings via MDM or the admin console. Feira Boa has neither.
- The sample `release-gate.sh` is bash and “can’t start” on Windows outside WSL, and then blocks the action. This checkout is Windows.
- An approval hook during build puts a person on the path of every parallel session. The course says that gate belongs at deploy. This site deploys by Cloudflare Pages from git, not by an MCP `release` tool.
- The metrics lesson needs a metric store, a proven rollback runbook, and review gates first. Site health and offer ingest already open human-owned workflows. Do not let an agent roll back production.
- A Cursor hook that only blocks `git commit` would duplicate `no-agent-commits` and can fire during the in-progress work of other agents. Do not add it unless Q2 names that hook.

- [ ] **Step 2: User commit**

None.

---

## Verification of Tasks 1–4 (one sitting)

After Tasks 1–4, and still without committing unless the user asked:

- [ ] `CLAUDE.md`, `REVIEW.md`, `docs/agents/sdlc-playbook-map.md`, `docs/intent/README.md` exist.
- [ ] `git diff --stat` does not list `src/`, `tests/`, `package.json`, or the dirty workflow paths.
- [ ] `npm test` was not required (no behavior change). If a doc task accidentally touched code, stop and revert that hunk.
- [ ] Read `CLAUDE.md` against `package.json` scripts once more.

## Risks

- Two context files (`CLAUDE.md` and `AGENT.md`) will drift. The “mistake twice” rule writes the short file only. Architecture changes still go to `AGENT.md`. The map says so.
- `REVIEW.md` without branch protection does not stop a merge. Enabling protection is a GitHub setting the user must click. This plan does not add `CODEOWNERS` because the owner login was not confirmed in-repo beyond the issue-tracker text `wendreof/feira-boa`.
- Another agent’s dirty tree can absorb these docs if someone commits everything. Stage only the files named in the task.
- Approach B later would duplicate skills across `.claude/skills` and `.agents/skills`. Do not start that without deleting the duplicate on purpose.
- Full evals cost API money and can fail for reasons that are model noise, not a bad rule. The course allows a pass-rate threshold below 100% for a large suite. This plan does not pick a number until real cases exist.

## Suggested order

1. User approves approach A and answers Q1–Q3 (Q1 and Q2 can be “no” and Tasks 1–4 still proceed).
2. Task 1 map.
3. Task 2 `CLAUDE.md` (playbook’s suggested first play).
4. Task 3 intent linkage.
5. Task 4 `REVIEW.md`.
6. User commits each task, or one commit if they prefer.
7. Tasks 5 and 6 only after a later yes.

## Open questions

**Q1.** Run Claude Code agent evals in GitHub Actions with an `ANTHROPIC_API_KEY` (or Bedrock/Vertex/Foundry)? Default in this plan: no.

**Q2.** Add any deterministic hook (Cursor or Claude Code) beyond existing CI? Default: no. If yes, name the gate (block agent `git commit`, block edits under `supabase/migrations`, or something else).

**Q3.** Who may approve a PR? If you want `CODEOWNERS`, reply with the GitHub login. This plan does not invent one.

**Q4.** Should feature plans live only in `docs/superpowers/plans/` (skill default) or only in `docs/plans/`? This plan uses Superpowers paths for product work and `docs/plans/` for this process plan.

**Q5.** Is Claude Code a daily harness here, or is Cursor the only one? Approach A supports both with a thin `CLAUDE.md`. Approach B only if Claude Code is daily.

## Self-review

- Spec coverage: lessons 1–8 and 10–11 are Tasks 1–4 plus the map. Lessons 9, 12, 13, and 14 are explicit non-goals in Tasks 5–6 and the map, matching “do not invent steps” and the missing API / MDM / metric store.
- Placeholders: Task 5 JSON stays uncommitted until a real SHA replaces the angle-bracket fields. Those brackets are a gate, not an invitation to invent a SHA.
- Consistency: issue linkage string is `Issue: #<n>` in the intent README, `CLAUDE.md`, and `REVIEW.md`. Plan paths match Task 3.
