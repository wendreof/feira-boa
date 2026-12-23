import { parseDateRange } from "./parsing.mjs";
import { repairSempreOffersWithLayout, sempreOffersFromPdfItems } from "./sempre-flyer-layout.mjs";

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

function normalizeSemprePdfText(text) {
  return String(text)
    .replace(/\r/g, "")
    .replace(/(\d+),\s*\n\s*(\d{2})\b/g, "$1,$2")
    .replace(/R\$\s*\n\s*/g, "R$ ")
    .replace(/(\d+)\s+,\s*(\d{2})/g, "$1,$2")
    .replace(/(\d+,\d{2})R\$/g, "$1 R$");
}

function barePricesInLine(line) {
  const prices = [];
  for (const match of line.matchAll(/(?:R\$\s*)?(\d+),(\d{2})/gi)) {
    prices.push(parseFloat(`${match[1]}.${match[2]}`));
  }
  return prices.filter((price) => Number.isFinite(price) && price > 0);
}

function isSemprePdfJunkLine(line) {
  return /^(?:limite por cliente|jornal de ofertas|resfriados|mercearias|bazar)\b/i.test(line)
    || /^--\s*\d+\s+of\s+\d+\s*--/i.test(line)
    || /^(?:validade|ofertas v[aá]lidas|\d{1,2}\s*a\s*\d{1,2}(?:\/\d{1,2}|\s+de\s+|$))/i.test(line)
    || /^de\s+[a-záéíóú.]{3}/i.test(line)
    || /^[-–—.]+$/.test(line)
    || /^\d+$/.test(line);
}

const TWO_SIZED_PRODUCTS = /^(.*?\d(?:[.,]\d+)?\s*(?:cmx\s*[\d.,]+\s*m|kg|g|ml))\s+(.+?\d(?:[.,]\d+)?\s*(?:kg|g|ml|l))$/i;

function stripSempreNameJunk(name) {
  return name
    .replace(/\s+por\.\s+/gi, " ")
    .replace(/\s+un\.?$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function takeLimitNote(name) {
  const match = name.match(/^(.*?)\s+limite por cliente(?:\s+(\d+(?:[.,]\d+)?))?(?:\s*(kg|g|un\.?|unid\.?|unidade?s?))?\s*$/i);
  if (!match) return { name, note: "" };
  const quantity = match[2];
  if (!quantity) return { name: match[1].trim(), note: "" };
  const unit = (match[3] ?? "").toLowerCase().replace(".", "");
  const unitLabel = unit === "kg" || unit === "g" ? unit : "";
  const note = unitLabel
    ? `Limite de ${quantity} ${unitLabel} por cliente`
    : `Limite de ${quantity} por cliente`;
  return { name: match[1].trim(), note };
}

function splitGluedSempreNames(nameText) {
  const cleaned = stripSempreNameJunk(nameText);
  const limitParts = cleaned.split(/\s+limite por cliente\b/i).map((part) => stripSempreNameJunk(part.replace(/^\s*\d+\s*(?:kg|g|un\.?|unid\.?)?\s*/i, "")));
  if (limitParts.length >= 2 && limitParts[0].length >= 3 && limitParts[1].length >= 3) {
    return limitParts.filter((part) => part.length >= 3);
  }
  return [cleaned];
}

function splitTwoSizedProducts(nameText) {
  const match = stripSempreNameJunk(nameText).match(TWO_SIZED_PRODUCTS);
  if (!match) return null;
  return [match[1].trim(), match[2].trim()];
}

function offerFromNameAndPrices(nameText, prices) {
  const limited = takeLimitNote(nameText.replace(/\s+/g, " ").trim());
  const cleaned = stripSempreNameJunk(limited.name);
  if (cleaned.length < 3 || prices.length === 0) return null;
  if (/^(?:jornal de ofertas|ofertas validas|valido|validade|limite por cliente)\b/i.test(cleaned)) return null;
  const { name, detail } = splitDetail(cleaned);
  if (name.length < 3) return null;
  const sale = Math.min(...prices);
  const previous = Math.max(...prices);
  const offer = { name, detail, cat: "Geral", price: sale };
  if (prices.length >= 2 && previous > sale) offer.oldPrice = previous;
  if (limited.note) offer.note = limited.note;
  return offer;
}

function offersFromNameAndPrices(nameText, prices, pendingPrice = null) {
  const names = splitGluedSempreNames(nameText);
  if (names.length === 2 && prices.length > 0) {
    return names.map((name) => offerFromNameAndPrices(name, prices)).filter(Boolean);
  }
  const sized = pendingPrice && prices.length > 0 ? splitTwoSizedProducts(nameText) : null;
  if (sized) {
    const first = offerFromNameAndPrices(sized[0], [pendingPrice]);
    const second = offerFromNameAndPrices(sized[1], prices);
    return [first, second].filter(Boolean);
  }
  const offer = offerFromNameAndPrices(names[0] ?? nameText, pendingPrice ? [pendingPrice, ...prices] : prices);
  return offer ? [offer] : [];
}

function parseSemprePdfBlocks(text) {
  const lines = normalizeSemprePdfText(text)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const offers = [];
  let nameParts = [];
  let pendingPrice = null;

  const flush = (priceLine) => {
    const parsed = offersFromNameAndPrices(nameParts.join(" "), barePricesInLine(priceLine), pendingPrice);
    nameParts = [];
    pendingPrice = null;
    offers.push(...parsed);
  };

  for (const line of lines) {
    if (/\blimite por cliente\b/i.test(line)) {
      const before = line.replace(/\blimite por cliente\b.*$/i, "").replace(/\bun\.?$/i, "").trim();
      const after = line.replace(/^.*\blimite por cliente\b/i, "").trim();
      const quantity = after.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|un\.?|unid\.?)?/i);
      const trailingName = after.replace(/^(\d+(?:[.,]\d+)?)\s*(?:kg|g|un\.?|unid\.?)?\s*/i, "").trim();
      if (before) nameParts.push(before);
      if (nameParts.length === 0 && offers.length > 0) {
        if (quantity) {
          const unit = (quantity[2] ?? "").toLowerCase().replace(".", "");
          offers[offers.length - 1].note = unit
            ? `Limite de ${quantity[1]} ${unit} por cliente`
            : `Limite de ${quantity[1]} por cliente`;
        }
      } else if (nameParts.length > 0) {
        nameParts.push(quantity ? `Limite por cliente ${quantity[0]}` : "Limite por cliente");
      }
      if (trailingName && !/^\d/.test(trailingName)) nameParts.push(trailingName);
      continue;
    }
    if (isSemprePdfJunkLine(line)) continue;
    const prices = barePricesInLine(line);
    const stripped = line.replace(/(?:R\$\s*)?\d+,\d{2}/gi, "").replace(/R\$/g, "").trim();
    if (prices.length > 0 && /^R\$/i.test(line) && offers.length > 0 && nameParts.length === 0) {
      const previous = Math.max(...prices);
      const last = offers[offers.length - 1];
      if (previous > last.price) last.oldPrice = previous;
      if (stripped.length >= 3) nameParts.push(stripped);
      continue;
    }
    if (prices.length > 0 && stripped.length < 3) {
      if (nameParts.length > 0) flush(line);
      else pendingPrice = Math.min(...prices);
      continue;
    }
    if (prices.length > 0 && stripped.length >= 3) {
      nameParts.push(stripped);
      flush(line);
      continue;
    }
    nameParts.push(line);
  }
  return offers;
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
 * The city card prints the validity next to the flyer. The image often does not.
 *
 * @param {string} html
 * @param {string} [city]
 */
export function semprePageValidity(html, city = "São João da Boa Vista") {
  if (!html || !city) return "";
  const index = html.indexOf(city);
  if (index < 0) return "";
  const match = html.slice(index, index + 500).match(/\d{1,2}\s*(?:a|até|ate|-)\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?/i);
  return match ? match[0] : "";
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
  if (offers.length === 0) {
    offers.push(...parseSemprePdfBlocks(text).filter((offer) => (
      !/--\s*\d+\s+of\s+\d+/i.test(offer.name)
      && !/^\d{1,2}\s*a\s*\d{1,2}\b/i.test(offer.name)
    )));
  }
  if (offers.length === 0) return [];
  return [{ from: validity.from, to: validity.to, label: "Jornal de Ofertas", offers }];
}

export const SEMPRE_MIN_OFFERS = 8;
export const SEMPRE_PARSER_REVISION = 5;

/** @param {string} pageValidity @param {number} [referenceYear] */
export function sempreUnreadableWindow(pageValidity, referenceYear = new Date().getFullYear()) {
  return validityFromText(pageValidity, referenceYear);
}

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
 *   items?: { str: string, x: number, y: number, w?: number, h?: number, page?: number }[],
 *   minOffers?: number,
 *   referenceYear?: number,
 *   pageValidity?: string,
 * }} [input]
 */
export function selectSempreCampaigns({
  flyerUrl,
  cache,
  text,
  items,
  minOffers = SEMPRE_MIN_OFFERS,
  referenceYear,
  pageValidity = "",
} = {}) {
  const current = String(flyerUrl ?? "").replace(/\/$/, "");
  const cachedUrl = String(cache?.flyerUrl ?? "").replace(/\/$/, "");
  if (current && current === cachedUrl && offerCount(cache?.campaigns) > 0 && !text) {
    return { flyerUrl: current, campaigns: cache.campaigns, extractionMethod: "cache" };
  }
  const datedText = pageValidity ? `${pageValidity}\n${text ?? ""}` : text;
  const campaigns = parseSempreValeFlyerText(datedText, referenceYear);
  if (items?.length && campaigns[0]) {
    campaigns[0].offers = repairSempreOffersWithLayout(
      /** @type {import("./sempre-flyer-layout.mjs").SempreOffer[]} */ (campaigns[0].offers),
      sempreOffersFromPdfItems(items),
    );
  }
  const count = offerCount(campaigns);
  if (count < minOffers) {
    throw new Error(`Sempre Vale flyer parse incomplete (${count} offers).`);
  }
  return { flyerUrl: current, campaigns, extractionMethod: "parsed" };
}
