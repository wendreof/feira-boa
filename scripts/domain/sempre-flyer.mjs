import { parseDateRange } from "./parsing.mjs";

const PRICE_PATTERN = /R\$\s*(\d+)\s*[,.]\s*(\d{2})/gi;
const DETAIL_PATTERN = /^(.*?)(?:\s+)(kg|g|ml|l|unid(?:ade)?s?\.?|un\.?)$/i;

function pricesInLine(line) {
  const prices = [];
  for (const match of line.matchAll(PRICE_PATTERN)) {
    prices.push(parseFloat(`${match[1]}.${match[2]}`));
  }
  return prices.filter((price) => Number.isFinite(price) && price > 0);
}

function splitDetail(name) {
  const match = name.match(DETAIL_PATTERN);
  if (!match || match[1].trim().length < 2) return { name, detail: "Unidade" };
  return { name: match[1].trim(), detail: match[2].toLowerCase() };
}

function offerFromLine(line) {
  const prices = pricesInLine(line);
  if (prices.length === 0) return null;
  const nameText = line
    .replace(PRICE_PATTERN, " ")
    .replace(/\b(?:de|por)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (nameText.length < 3) return null;
  if (/^(?:jornal de ofertas|ofertas validas|valido)\b/i.test(nameText)) return null;
  const { name, detail } = splitDetail(nameText);
  if (name.length < 3) return null;
  const sale = Math.min(...prices);
  const previous = Math.max(...prices);
  const offer = { name, detail, cat: "Geral", price: sale };
  if (prices.length >= 2 && previous > sale) offer.oldPrice = previous;
  return offer;
}

function validityFromText(text, referenceYear) {
  const ranged = parseDateRange(text, referenceYear);
  if (ranged) return ranged;
  const short = text.replace(/\s+/g, " ").match(/(\d{1,2})\s*(?:a|até|ate|-)\s*(\d{1,2})\/(\d{1,2})(?!\/)/i);
  if (!short) return null;
  const year = String(referenceYear);
  const month = short[3].padStart(2, "0");
  return {
    from: `${year}-${month}-${short[1].padStart(2, "0")}`,
    to: `${year}-${month}-${short[2].padStart(2, "0")}`,
  };
}

/**
 * @param {string} text PDF or OCR text from the São João da Boa Vista flyer
 * @returns {{ from: string, to: string, label: string, offers: object[] }[]}
 */
export function parseSempreValeFlyerText(text, referenceYear = new Date().getFullYear()) {
  if (!text || typeof text !== "string") return [];
  const validity = validityFromText(text, referenceYear);
  if (!validity) return [];
  const offers = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const offer = offerFromLine(rawLine.replace(/\s+/g, " ").trim());
    if (offer) offers.push(offer);
  }
  if (offers.length === 0) return [];
  return [{ from: validity.from, to: validity.to, label: "Jornal de Ofertas", offers }];
}

export const SEMPRE_MIN_OFFERS = 8;

function offerCount(campaigns) {
  return (campaigns ?? []).reduce((sum, campaign) => sum + (campaign.offers?.length ?? 0), 0);
}

/**
 * Reuse the cached transcription when the front-page href is unchanged.
 * A new href must parse at least `minOffers` priced lines or this throws.
 *
 * @param {{
 *   flyerUrl?: string,
 *   cache?: { flyerUrl?: string, campaigns?: { offers?: unknown[] }[] },
 *   text?: string,
 *   minOffers?: number,
 *   referenceYear?: number,
 * }} [input]
 */
export function selectSempreCampaigns({ flyerUrl, cache, text, minOffers = SEMPRE_MIN_OFFERS, referenceYear } = {}) {
  const current = String(flyerUrl ?? "").replace(/\/$/, "");
  const cachedUrl = String(cache?.flyerUrl ?? "").replace(/\/$/, "");
  if (current && current === cachedUrl && offerCount(cache?.campaigns) > 0) {
    return { flyerUrl: current, campaigns: cache.campaigns, extractionMethod: "cache" };
  }
  const campaigns = parseSempreValeFlyerText(text, referenceYear);
  const count = offerCount(campaigns);
  if (count < minOffers) {
    throw new Error(`Sempre Vale flyer parse incomplete (${count} offers).`);
  }
  return { flyerUrl: current, campaigns, extractionMethod: "parsed" };
}
