---
name: offer-source-path
description: Use when the user sends a store flyer URL, a screenshot of a store offers page, or asks to find or fix the current public offer source path for a Feira Boa store. Not when they want the flyer transcribed into offers.
---

# Fix the public offer source path

Find the store's current public offers or flyer URL and replace the stale path. Do not invent prices. Do not re-extract offers unless the user asked.

When the user wants the flyer transcribed into offers, use [offer-ingestion](../offer-ingestion/SKILL.md) after the path is correct.

## When to use

- The user pasted a flyer or offers URL.
- The user attached a screenshot of a store offers page.
- The user asked to find or fix the current source path.

Do not use this to fill campaign `offers[]`, change validity dates, or refresh the public feed. Do not `git commit` unless the user asked.

## Find the path

1. Name the store from the host, the screenshot, or the user's words.
2. Search `scripts/adapters/` for that host or store id. Search `src/html/lojas.html` for the same host (the "Ver folheto" / "Ver ofertas" button).
3. Do not open `offers.json` or `state/**/*.json`.
4. Read the public URL from the user, or from the address bar in the screenshot. If the screenshot has no URL, open the store's known offers page and say which URL you opened. Do not guess a path.

Stop when the adapter constant and the store-page link already match that URL.

## What to edit

Replace only the public path that changed:

- The adapter page or flyer constant.
- `flyerUrl` or `sourceUrl` in `scripts/adapters/data/*-campaigns.json` when that field is the public flyer.
- The matching `href` in `src/html/lojas.html`.
- A test assertion that pins the old URL.
- The README "Official offer sources" link, if it is that same old URL. Change the URL only.

Leave offer names, prices, validity dates, and `offers[]` as they are. A new PDF path can land before anyone re-reads the flyer. Say that ingest was not run, so the feed still has the previous extraction.

Leave root `lojas.html` alone. `scripts/stage-site-html.mjs` copies `src/html/` to the repo root at build. Edit `src/html/lojas.html` only when the human source link is there.

Do not hand-edit `state/*.json`. Do not run `node scripts/ingest-offers.mjs` or `node scripts/agent-ingest.mjs` unless the user asked to re-extract.

If a unit test pins the constant you changed, run that file only (`node --test tests/<adapter>.test.mjs`).

## Where each store keeps the path

| Store | Path fields | Prices |
| --- | --- | --- |
| Sempre Vale (`sempre`) | `SEMPRE_OFFERS_PAGE` in `semprevale.mjs`; cached `flyerUrl` in `data/sempre-campaigns.json` | Front page href. Same URL reuses the cache. A new image or PDF is parsed with the date on the São João card and saved. When the image cannot be priced, publish no prices for that card date. |
| Big Bom (`bigbom`) | Homepage PDF discovery in `bigbom.mjs`. A miss tries the ofertas link, then one browser hop. No dated fallback URL. | PDF text at ingest time. Do not parse the PDF here. |
| Pague Menos (`paguemenos`) | `PAGUE_MENOS_URL` in `paguemenos.mjs` | See API note below. |
| Spasso (`spasso`) | `SPASSO_URL` in `spasso.mjs` | Image hash at ingest. Do not hand-edit `spasso-campaigns.json` for a page-URL fix. |
| Corso (`corso`) | `CORSO_URL` in `corso.mjs` | Jornal image hash at ingest. Do not hand-edit `corso-campaigns.json` for a page-URL fix. |
| Spani (`spani`) | `SPANI_OFFERS_URL` in `spani.mjs` | See API note below. |
| Forte Mix (`fortemix`) | `FORTE_MIX_URL` in `fortemix.mjs`; `sourceUrl` in `data/fortemix-campaigns.json` | Manual transcription. Flyer images go to offer-ingestion. |

## Human link, API prices

Say this when it applies. Do not treat the store page as the price source.

- **Pague Menos.** `PAGUE_MENOS_URL` and the button on `src/html/lojas.html` are the human catalog page. Prices come from the VTEX search API (`PAGUE_MENOS_API_URL`) using `productClusterIds` / `PAGUE_MENOS_COLLECTION_ID`. Update the page URL when the public link changed. Change the collection id only when the user showed a new id. Do not pull the catalog unless asked.
- **Spani.** `SPANI_OFFERS_URL` and the button on `src/html/lojas.html` are the human page. Prices come from the live VIP Commerce catalog (`scripts/adapters/data/spani-store.json`). Do not change `apiBase`, filial, or organization ids as part of a path fix.
