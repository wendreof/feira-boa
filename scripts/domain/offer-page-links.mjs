import { decodeHtmlEntities } from "./html-entities.mjs";

const HINT = /ofertas|folheto|jornal|encarte/i;
const NOISE = /logo|icon|favicon|sprite|placeholder|spinner|avatar/i;
const FILE = /\.(?:pdf|png|jpe?g|webp)(?:$|\?)/i;

/** @param {string | null | undefined} url */
export function isFlyerFileUrl(url) {
  return typeof url === "string" && FILE.test(url);
}

/**
 * @param {string} href
 * @param {string} baseUrl
 */
function absoluteUrl(href, baseUrl) {
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return null;
  }
}

/**
 * @param {string} html
 * @param {string} baseUrl
 * @returns {{ href: string, text: string }[]}
 */
export function htmlLinks(html, baseUrl) {
  if (!html || !baseUrl) return [];
  const decoded = decodeHtmlEntities(html);
  /** @type {{ href: string, text: string }[]} */
  const links = [];
  const seen = new Set();
  const add = (href, text) => {
    const absolute = absoluteUrl(href, baseUrl);
    if (!absolute || seen.has(`${absolute}\n${text}`)) return;
    seen.add(`${absolute}\n${text}`);
    links.push({ href: absolute, text });
  };

  for (const match of decoded.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = match[1].match(/href=["']([^"']+)["']/i)?.[1];
    if (!href || /^(?:javascript|mailto|tel):/i.test(href)) continue;
    const text = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    add(href, text);
  }
  for (const match of decoded.matchAll(/\b(?:src|href)=["']([^"']+\.(?:pdf|png|jpe?g|webp)(?:\?[^"']*)?)["']/gi)) {
    add(match[1], "");
  }
  return links;
}

/**
 * File linked from the known offers page.
 * @param {{ href: string, text: string }[]} links
 */
export function pickKnownPageFile(links) {
  let best = null;
  let bestScore = 0;
  for (const link of links ?? []) {
    const score = scoreKnownFile(link);
    if (score > bestScore) {
      best = link.href;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Ofertas, folheto, jornal, or encarte link on the store homepage.
 * Same origin only.
 * @param {{ href: string, text: string }[]} links
 * @param {string} origin
 */
export function pickHomepageOfferLink(links, origin) {
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return null;
  }
  let best = null;
  let bestScore = 0;
  for (const link of links ?? []) {
    const score = scoreHomepageLink(link, originUrl);
    if (score > bestScore) {
      best = link.href;
      bestScore = score;
    }
  }
  return best;
}

/** @param {{ href?: string, text?: string }} link */
function scoreKnownFile(link) {
  const href = link?.href ?? "";
  const text = link?.text ?? "";
  if (!isFlyerFileUrl(href)) return 0;
  if (NOISE.test(href) || NOISE.test(text)) return 0;
  const hint = HINT.test(href) || HINT.test(text);
  if (/\.pdf(?:$|\?)/i.test(href) && hint) return 4;
  if (/\.pdf(?:$|\?)/i.test(href)) return 3;
  if (hint) return 2;
  return 0;
}

/**
 * @param {{ href?: string, text?: string }} link
 * @param {URL} originUrl
 */
function scoreHomepageLink(link, originUrl) {
  const href = link?.href ?? "";
  const text = link?.text ?? "";
  let url;
  try {
    url = new URL(href);
  } catch {
    return 0;
  }
  if (url.origin !== originUrl.origin) return 0;
  if (NOISE.test(href) || NOISE.test(text)) return 0;
  if (!(HINT.test(href) || HINT.test(text))) return 0;
  if (isFlyerFileUrl(href)) return 3;
  return 2;
}
