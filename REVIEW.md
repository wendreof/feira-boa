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
