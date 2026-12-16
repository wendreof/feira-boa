import {
  htmlLinks,
  isFlyerFileUrl,
  pickHomepageOfferLink,
  pickKnownPageFile,
} from "./offer-page-links.mjs";

/**
 * Try the known page, then one homepage fetch, then one browser hop.
 * Stops at the first flyer. `fetchPage` and `navigate` are injected.
 *
 * @param {{
 *   origin: string,
 *   pageUrl: string,
 *   fetchPage: (url: string) => Promise<{ ok: boolean, status?: number, html?: string, url?: string }>,
 *   discoverHtml?: (html: string, pageUrl: string) => unknown,
 *   discoverFile?: (fileUrl: string) => unknown,
 *   navigate?: (origin: string) => Promise<{ pageUrl?: string, html?: string, fileUrl?: string } | null>,
 * }} input
 */
export async function resolveOfferSource({
  origin,
  pageUrl,
  fetchPage,
  discoverHtml,
  discoverFile,
  navigate,
}) {
  /** @type {Map<string, { ok: boolean, html: string, url: string }>} */
  const cache = new Map();

  async function fetchCached(url) {
    const cached = cache.get(url);
    if (cached) return cached;
    const page = await fetchPage(url);
    const stored = {
      ok: Boolean(page?.ok),
      html: page?.html ?? "",
      url: page?.url || url,
    };
    cache.set(url, stored);
    return stored;
  }

  /**
   * @param {string} url
   * @param {string} html
   * @param {"known" | "homepage" | "browser"} step
   */
  function foundFromHtml(url, html, step) {
    const discovered = discoverHtml?.(html, url) ?? null;
    if (discovered) return { pageUrl: url, discovered, step, html };
    const file = pickKnownPageFile(htmlLinks(html, url));
    if (!file) return null;
    const viaFile = discoverFile?.(file) ?? null;
    if (!viaFile) return null;
    return { pageUrl: url, discovered: viaFile, step, html };
  }

  const known = await fetchCached(pageUrl);
  if (known.ok) {
    const hit = foundFromHtml(known.url, known.html, "known");
    if (hit) return hit;
  }

  const home = await fetchCached(origin);
  if (home.ok) {
    const next = pickHomepageOfferLink(htmlLinks(home.html, origin), origin);
    if (next && isFlyerFileUrl(next)) {
      const discovered = discoverFile?.(next) ?? null;
      if (discovered) return { pageUrl: origin, discovered, step: "homepage", html: home.html };
    } else if (next && next !== known.url) {
      const followed = await fetchCached(next);
      if (followed.ok) {
        const hit = foundFromHtml(followed.url, followed.html, "homepage");
        if (hit) return hit;
      }
    }
  }

  if (typeof navigate !== "function") return null;
  const nav = await navigate(origin);
  if (nav?.fileUrl) {
    const discovered = discoverFile?.(nav.fileUrl) ?? null;
    if (discovered) return { pageUrl: nav.pageUrl || origin, discovered, step: "browser", html: nav.html ?? "" };
  }
  if (nav?.html) {
    const hit = foundFromHtml(nav.pageUrl || origin, nav.html, "browser");
    if (hit) return hit;
  }
  return null;
}
