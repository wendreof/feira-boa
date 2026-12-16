import {
  htmlLinks,
  isFlyerFileUrl,
  pickHomepageOfferLink,
  pickKnownPageFile,
} from "../domain/offer-page-links.mjs";

const TIMEOUT_MS = 15_000;

/**
 * One browser hop from the store origin. Used only after the plain fetches miss.
 * @param {string} origin
 * @returns {Promise<{ pageUrl: string, html: string, fileUrl: string | null } | null>}
 */
export async function navigateOfferPage(origin) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(TIMEOUT_MS);
    await page.goto(origin, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS });
    const homeHtml = await page.content();
    const next = pickHomepageOfferLink(htmlLinks(homeHtml, origin), origin);
    if (!next) return null;
    if (isFlyerFileUrl(next)) return { pageUrl: origin, html: homeHtml, fileUrl: next };
    await page.goto(next, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS });
    const html = await page.content();
    return { pageUrl: next, html, fileUrl: pickKnownPageFile(htmlLinks(html, next)) };
  } finally {
    await browser.close();
  }
}
