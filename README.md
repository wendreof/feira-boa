# Feira Boa

**Supermarket deals in São João da Boa Vista** — static catalog, search and filters, light/dark theme, favorites, and optional alerts with an account.

[![Site](https://img.shields.io/badge/site-feira--boa.pages.dev-2ea44f)](https://feira-boa.pages.dev)
[![CI](https://github.com/wendreof/feira-boa/actions/workflows/pull-request-checks.yml/badge.svg)](https://github.com/wendreof/feira-boa/actions/workflows/pull-request-checks.yml)
[![codecov](https://codecov.io/gh/wendreof/feira-boa/graph/badge.svg)](https://codecov.io/gh/wendreof/feira-boa)
![Node](https://img.shields.io/badge/node-24-339933?logo=node.js&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![npm](https://img.shields.io/badge/npm-1.0.0-CB3837?logo=npm&logoColor=white)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-F38020?logo=cloudflare&logoColor=white)](https://feira-boa.pages.dev)

---

## What it is

Feira Boa aggregates official flyers and catalogs from regional chains in a **fast PWA** (HTML/CSS/TypeScript, no UI framework). Each offer links back to its source material; offers past their printed validity drop out of the public feed.

| Feature | Description |
|--------|-------------|
| Search and filters | Product, store, aisle, type, price range, sort order |
| Cards | Current price, discount, validity, conditions, link to the flyer |
| Theme | Light/dark; syncs with the account when signed in |
| Account (optional) | Favorites, likes, alerts — [Supabase](https://supabase.com) + RLS |
| Alerts | Price rules via Telegram and/or push (OneSignal / VAPID) |
| Monitoring | Scheduled ingest, source review, and origin health checks |

Architecture, taxonomy, and conventions: [`AGENT.md`](AGENT.md). Day-one commands and repeated mistakes: [`CLAUDE.md`](CLAUDE.md).

## Stack

- **Frontend:** TypeScript → `scripts/build-bundles.mjs` (`esbuild`) → root bundles (`app.js`, page bundles) plus shared `supabase-vendor.js`; HTML authored in `src/html/`, copied to the repo root at build (`scripts/stage-site-html.mjs`)
- **Data:** adapters in `scripts/adapters/` → snapshots in `state/` → `offers.json`
- **Tests:** `node --test` + Playwright (UI)
- **Hosting:** [Cloudflare Pages](https://pages.cloudflare.com) — build `npm run build`, output directory `.`
- **Auth / sync:** Supabase (publishable key in the client; secrets only in Actions or Edge Functions)

The flow below connects **official sources** → **adapters** → **snapshots and feed** → **static build** → **Cloudflare Pages** → **PWA** in the browser. Local ingest: `npm run ingest:offers`; production runs the same path on a scheduled workflow.

```mermaid
flowchart TB
  subgraph sources [Official sources]
    apis[Catalog API - Pague Menos Spani]
    pdf[Big Bom PDF]
    sempre[Sempre Vale offers page image or PDF]
    corso[Corso flyer JPG]
    spasso[Spasso images on site]
    manual[fortemix-campaigns.json manual]
  end

  subgraph ingest [Ingest in repo]
    io[ingest-offers.mjs]
    adp[scripts/adapters per store]
    ocr[Tesseract por in CI]
    gem[corso-gemini spasso-gemini optional GEMINI_API_KEY]
  end

  subgraph persist [Versioned state]
    st[state per store .json]
    prev[state/previous]
    cache[sempre corso spasso campaign caches]
  end

  subgraph feed [Public feed]
    bof[build-offer-feed.mjs]
    off[offers.json]
    man[snapshot-manifest.json]
  end

  subgraph site [Build and hosting]
    nb[npm run build - tsc esbuild structured data]
    cf[Cloudflare Pages]
  end

  apis --> adp
  pdf --> adp
  sempre --> ocr
  sempre --> adp
  corso --> ocr
  corso --> gem
  spasso --> ocr
  spasso --> gem
  ocr --> adp
  gem --> adp
  manual --> adp
  io --> adp
  adp --> st
  adp --> prev
  adp --> cache
  io --> bof
  st --> bof
  prev --> bof
  bof --> off
  bof --> man
  off --> nb
  man --> nb
  nb --> cf

  subgraph ci [GitHub Actions monitor-offers.yml]
    sched[every 2 hours 06:00-20:00 Sao Paulo or workflow_dispatch]
    mon[monitor:sources and health]
    git[commit push main]
  end

  sched --> io
  io --> mon
  mon --> git
  git --> cf

  pwa[PWA index.html app.js offers.json]
  cf --> pwa

  subgraph account [Optional account and alerts]
    sb[Supabase login favorites theme]
    push[Telegram OneSignal separate workflows]
  end

  pwa --> sb
  pwa -.-> push
```

**At a glance:** each adapter writes or preserves `state/<store>.json`; ingest calls `build-offer-feed.mjs` when finished. Cloudflare deploy runs `npm run build` (rebuilds the feed from `state/` and bundles JS). Account and alerts are an optional client layer — they are not part of `offers.json`.

## Quick start

Requires **Node.js 24** (same version as CI in `.github/workflows/pull-request-checks.yml`).

```bash
git clone https://github.com/wendreof/feira-boa.git
cd feira-boa
npm ci
npm run build
npm run typecheck
npm test
```

Serve locally for UI checks:

```bash
npm run build
node scripts/dev-static-server.mjs   # http://127.0.0.1:8790
```

The published feed comes from snapshots in `state/`; `src/offers.ts` is a development fallback when no snapshot is present.

## Main scripts

| Command | Purpose |
|---------|---------|
| `npm run build` | `tsc`, feed + structured data, `build-bundles.mjs`, stage `src/html/` → root, `verify-root-artifacts.mjs` |
| `npm run test:coverage` | Same tests as `npm test` with c8 gates — **80%** lines/statements/functions, **75%** branches (`.c8rc.json`) |
| `npm run pr:create` | `gh pr create --base develop` with `.github/pull_request_template.md`; pass extra `gh` flags after `--` |
| `npm run typecheck` | `tsc` in check mode |
| `npm test` | Unit and domain tests (`tests/**/*.test.mjs`) |
| `npm run test:ui` | Playwright suite (expiry, archive, logos, terms, etc.) |
| `npm run test:expiry-ui` / `test:archive-ui` / `test:logos` | Individual Playwright checks |
| `npm run ingest:offers` | Fetch official sources and update `state/` |
| `npm run agent:ingest` | Post-ingest validation for manual flyers |
| `npm run monitor:sources` | Record source health |
| `npm run review:source` | Review flow after a source change |
| `npm run check:site` | Production site health (`SITE_URL`) |
| `npm run build:social-card` | Generate `social-card.png` (needs local Chrome or Edge) |
| `npm run build:icons` | PWA icons |
| `npm run send:price-alerts` / `:dry` | Price alert dispatch (CI / ops) |
| `npm run send:catalog-push` / `:dry` | Catalog push |
| `npm run telegram:setup` | Telegram bot setup |

Playwright: install Chromium once with `npx playwright install chromium`. Optional logo tests: set `FEIRA_E2E_EMAIL` and `FEIRA_E2E_PASSWORD` in the environment (never commit them).

## Data and ingest

Adapters in `scripts/adapters/` build the catalog from official sources. Monitored chains include **Sempre Vale**, **Big Bom**, **Pague Menos**, **Spasso Sabores**, **Corso**, **Spani**, and **Forte Mix** (list and URLs in [`docs/OFFER_SOURCE_INVENTORY.md`](docs/OFFER_SOURCE_INVENTORY.md) when applicable).

| Source type | Update path |
|---------------|-------------|
| API / structured page | Automatic in `ingest:offers` (e.g. Pague Menos VTEX) |
| PDF / site scrape | Dedicated adapters (e.g. Big Bom, Spani) |
| Image flyers | **Corso**: Tesseract OCR with optional Gemini (`corso-ocr.mjs` / `corso-gemini.mjs`). **Spasso**: **OCR first** (`spasso-ocr.mjs`); Gemini only when OCR is thin; curated cache in `scripts/adapters/data/*-campaigns.json` |
| WhatsApp / app campaigns | **Forte Mix**: manual JSON in `scripts/adapters/data/fortemix-campaigns.json` |

Curated flyers (image/PDF): workflow in [`.agents/skills/offer-ingestion/SKILL.md`](.agents/skills/offer-ingestion/SKILL.md).

**Schedule (GitHub Actions):** workflow `monitor-offers.yml` runs **every 2 hours from 06:00 through 20:00 America/Sao_Paulo** (06:00, 08:00, 10:00, 12:00, 14:00, 16:00, 18:00, and 20:00), ingests, commits `offers.json` + `state/`, and triggers Cloudflare deploy. Ingest sets `GEMINI_INGEST_FAST_FAIL=1` so quota **429** responses fail fast and adapters can fall back to OCR or stale campaign cache instead of hitting the job timeout. `needs_review` on a source blocks **price alerts**, not the public feed.

Pague Menos offers come from the online catalog and may differ from the physical store — the site shows that notice.

## Tests and quality

Before opening a PR or shipping:

```bash
npm run typecheck
npm run build
npm run test:coverage
npm run test:ui    # after npx playwright install chromium
```

The **Pull request checks** workflow runs typecheck, build, and `npm run test:coverage` on every PR to `main` and `develop`.

## Deploy

- **Production:** https://feira-boa.pages.dev — [Cloudflare Pages](https://pages.cloudflare.com) with `npm run build` and output directory `.`.
- `build-info.json` is generated at build time and is not committed; check `/build-info.json` on deploy after pipeline changes. Footer version comes from `package.json` via that file.
- **Release:** bump `version` in `package.json` in your PR; merging to `main` runs `release-tag.yml`, which adds git tag `v{version}` when that tag is not already on the repo.
- Other workflows: `release-tag.yml`, `send-price-alerts.yml`, `send-catalog-push.yml`, `check-site-health.yml`, `telegram-link-sync.yml`.

## Accounts, alerts, and admin

Summary only; full steps remain in `supabase/migrations/` and `AGENT.md`.

- **Login:** `login.html` — email/password, Google OAuth, and X OAuth 2.0 (enable providers in the Supabase console; see `AGENT.md` for X callback URL and OAuth 2.0 client credentials).
- **Pages:** `account.html`, `alertas.html`, `admin.html` (read-only panel for users in `admin_users`).
- **Alerts:** Telegram (`telegram-webhook`) and push; secrets (`SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `ONESIGNAL_REST_API_KEY`, VAPID keys) only in GitHub Actions or Supabase secrets — never in the browser bundle.

## Contributing

1. Fork / branch from `main` or `develop`; on `develop`, run `npm run sync:develop` before starting feature work.
2. `npm ci` → typecheck → build → `npm run test:coverage` (and `test:ui` if you change UI).
3. Open a PR against `develop` (or `main` when appropriate); CI must pass. Review the diff against [`REVIEW.md`](REVIEW.md) before merging. `npm run pr:create` uses the PR template and defaults `--base develop` — pass `--title`, `--base main`, etc. after `--`.

**MIT** license — see [`LICENSE`](LICENSE).

## Useful links

- [AGENT.md](AGENT.md) — guide for agents and maintainers (architecture, deploy, ingest)
- [CLAUDE.md](CLAUDE.md) — one-page commands, conventions, and checks
- [REVIEW.md](REVIEW.md) — bugs, security, and compliance passes for a PR
- [docs/agents/sdlc-playbook-map.md](docs/agents/sdlc-playbook-map.md) — which play lives in which file
- [docs/intent/README.md](docs/intent/README.md) — intent, spec, and plan linked to a GitHub issue
- Project skills: [offer ingestion](.agents/skills/offer-ingestion/SKILL.md), [offer source path](.agents/skills/offer-source-path/SKILL.md), [fill and review a PR](.agents/skills/fill-and-review-pr/SKILL.md), and `ai-memory-*` in `.agents/skills/`. Process skills stay in the Superpowers plugin. Spec, triage, and code review stay in the global Matt Pocock skills.
- Official offer sources: [Sempre Vale](https://semprevale.com.br/ofertas), [Big Bom](https://bigbom.com.br), [Pague Menos SJDV](https://www.superpaguemenos.com.br/ofertas?productclusterids=161), [Spasso Sabores](https://spassosabores.com.br/ofertas-sao-joao/), [Corso](https://corso.com.br/jornalfrente.php)
