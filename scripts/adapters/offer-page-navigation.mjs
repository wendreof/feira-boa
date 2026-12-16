import { resolveOfferSource } from "../domain/resolve-offer-source.mjs";
import { fetchWithRetry } from "./http.mjs";
import { navigateOfferPage } from "./playwright-offer-page.mjs";

const USER_AGENT = "FeiraBoaOfferIngest/1.0 (official public flyer extraction)";

/**
 * @param {string} url
 */
export async function fetchOfferHtml(url) {
  const res = await fetchWithRetry(url, {
    headers: { Accept: "text/html", "User-Agent": USER_AGENT },
  });
  return {
    ok: res.ok,
    status: res.status,
    url,
    html: res.ok ? await res.text() : "",
  };
}

/**
 * Known page, then homepage fetch, then one Playwright hop.
 * @param {Parameters<typeof resolveOfferSource>[0]} input
 */
export async function locateOfferSource(input) {
  return resolveOfferSource({
    fetchPage: fetchOfferHtml,
    navigate: navigateOfferPage,
    ...input,
  });
}
