---
name: fill-and-review-pr
description: Use when the user asks to open, update, fill, or merge a GitHub pull request for this repo, or when a PR body is still the empty template.
---

# Fill and review a pull request

Write the PR from `.github/pull_request_template.md`. Review the diff with `REVIEW.md`. Merge only when that review is clean and the base branch is `develop`.

## When to use

- The user asked to open, fill, update, or merge a PR.
- The PR title is a branch name, or the body is still the blank template.

Do not use for a code review that should not touch the PR. Do not `git commit`. Do not `gh pr merge --admin`. Do not force-push.

## Fill

1. Read the diff (`gh pr diff <n>` or `git diff <base>...<head>`). Do not invent checks you did not run.
2. Set a title that says what changed. Do not use the branch name.
3. Replace the body with the template. Delete the HTML comments. Mark every type that applies. Check a test box only when that command passed, or when CI already reported it green for this head. Leave `test:ui` unchecked unless layout or client behavior changed and that run passed.
4. Update with `gh pr edit <n> --title "..." --body-file <file>`. Create with `gh pr create` only when no PR exists. Default base for a new PR is `develop`.

## Review

Tag findings the way `REVIEW.md` says: Bugs, Security, Compliance. Important means it would break behavior, leak a secret, or breach `CLAUDE.md` or `.cursor/rules`.

Post the review as a PR comment:

- Important findings, each with its pass.
- At most five nits. Count the rest.
- Whether CI for this head is green.

## Merge

Merge with `gh pr merge <n> --merge` only when all of these are true:

- The user asked to fill or merge this PR in this session.
- Base ref is `develop`.
- Zero Important findings.
- The checks that apply to the diff are green.

If the base is `main`, stop and say so. If there is an Important finding, the comment is the stop. Do not merge.
