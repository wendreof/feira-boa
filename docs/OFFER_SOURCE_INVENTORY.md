# Offer source inventory

Inventory checked on 2026-10-18. Source formats can change; adapters must rediscover the current source from the official landing page rather than depend on a dated flyer URL.

| Store | Official entry point | Observed source format | Automation outlook |
| --- | --- | --- | --- |
| Sempre Vale | [Offers page](https://semprevale.com.br/ofertas) | Next.js page. São João da Boa Vista is a card on `/ofertas` (city filter is client-side). The "Ver Ofertas" href is an image or a PDF. The card prints the validity date. | Adapter reads that href. The same URL reuses `sempre-campaigns.json`. A new URL is parsed (PDF text or Tesseract) with the card date and written back. When the image cannot be priced, the adapter publishes no prices for that card date. |
| Big Bom | [Homepage](https://bigbom.com.br/) | PDF text. Homepage discovery prefers the newest `Big-Ofertas.pdf`. A miss follows the ofertas link, then one browser hop. There is no dated fallback URL. | Already automated. |
| Pague Menos | [Official offer page](https://www.superpaguemenos.com.br/jornal-de-ofertas/) | The page could not be fetched during this check. Search results also show the retailer's offer content on its MallMais storefront, which is a separate offer platform. | Inspect the official page in a browser and identify its feed/API and store selection before automating. Do not treat search snippets or third-party pages as the source of truth. |
| Spasso Sabores | [São João page](https://spassosabores.com.br/ofertas-sao-joao/) | WordPress page with offer section headings and image content; no product/price rows were exposed in the readable page. | Likely image flyer/banner. Identify image URLs and dimensions; use local open-source OCR only if text is not embedded or accessible. |
| Corso | [Folheto frente](https://corso.com.br/jornalfrente.php) | Image flyer (`jornal-frente.jpg` / `jornal-verso.jpg`) with cache-bust `hash`. | Automated: discover hash, OCR (native Tesseract on Actions), optional `GEMINI_API_KEY` vision JSON, cache in `corso-campaigns.json`. |

## Adapter order

1. Big Bom already publishes from the current PDF linked on the homepage. A miss follows the ofertas link, then one browser hop.
2. Sempre Vale reads the São João card on `/ofertas`. PDF text or Tesseract prices are saved with the card date. An unreadable image publishes no prices for that date.
3. Investigate the Pague Menos official page and its location-specific offer data. Keep the scope on Loja 33 in São João da Boa Vista.
4. Investigate Spasso's São João flyer assets. Add OCR only after confirming the source is image-only and the runner can install/use a free local OCR tool.

## Safe publication requirements

- Each adapter writes to its own generated snapshot and records `fetchedAt`, `sourceUrl`, campaign validity, and extraction status.
- Validate the store/branch, product name, price, validity, and source link before accepting any result. Skip uncertain records and retain the previous still-valid snapshot on fetch or parse errors.
- Do not publish a new snapshot that is empty, expired, missing required data, or implausibly different from the previous result without an explicit deterministic rule.
- Keep source discovery and extraction separate from the public-feed build. The feed builder combines only validated, current store snapshots.

## References checked

- [Sempre Vale official offers page](https://semprevale.com.br/ofertas)
- [Big Bom official offers page](https://bigbom.com.br/ofertas/)
- [Pague Menos official offer page](https://www.superpaguemenos.com.br/jornal-de-ofertas/)
- [Spasso Sabores official São João offers page](https://spassosabores.com.br/ofertas-sao-joao/)
