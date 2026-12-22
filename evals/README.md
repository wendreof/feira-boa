# Agent evals

Offline records of real merged bugfixes. CI checks the case shape. It does not call Claude Code, store sites, or a paid model API. There is no `ANTHROPIC_API_KEY`. `--bare` is not used.

This directory ships with zero `*.json` cases.

## When CI runs

Workflow: `.github/workflows/agent-evals.yml`

- Weekly schedule (Monday 12:00 UTC).
- Every pull request, and every push to `main` or `develop`, starts the job so a required check does not stay pending.
- The job validates cases only when the diff touches `CLAUDE.md`, `.agents/skills/`, `.cursor/rules/`, or `evals/`.
- Any other diff prints `skip` and exits 0.
- A run with zero cases prints `0 runnable cases` and exits 0.

Local check, same rules, no git diff: `node scripts/ci/run-agent-evals.mjs`

## How to add a case

Add one file, `evals/<name>.json`, only after a real bugfix has merged. Use the parent commit before that fix, the original bug report, and the real test path. Do not invent a SHA, a prompt, or a price.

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

Replace every angle-bracket field before committing. `from` must be the 40-character commit that is already in this clone. `checks[].run` may be `npm test`, `npm run typecheck`, or a local `git` check. It must not call `claude`, set `ANTHROPIC_API_KEY`, use `--bare`, or open a URL.

The runner rejects placeholders and bad shape. It does not replay `prompt` and it does not execute `checks`. Those fields stay on the case for a later model runner.
