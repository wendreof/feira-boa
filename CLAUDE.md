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
