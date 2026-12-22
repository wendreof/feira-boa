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
| Continuous evals | `evals/` and `.github/workflows/agent-evals.yml` | Yes, offline. Zero cases until a real bugfix SHA. No API key and no Claude Code |
| PR review | `REVIEW.md` plus human review. CI already runs typecheck, build, coverage | No claude-code-action |
| Hooks as gates | Rule `no-agent-commits`. CI required check is a user GitHub setting, not a file | No bash hook on Windows |
| CI/CD agent deploy | Cloudflare Pages builds from git. Agents do not hold deploy tokens | Do not add deploy MCP |
| Metrics loop | Humans own `check-site-health` and offer monitor workflows | No `bands.yaml` |

## Rule of thumb from the skills lesson

A skill is advisory. A check that must always fail the build or the PR stays in CI or in a build script. A one-line convention stays in `CLAUDE.md`. Cursor always-apply policy stays in `.cursor/rules`.
