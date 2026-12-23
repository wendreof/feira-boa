import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { PDFParse } = require("pdf-parse");
import { classifyProduct } from "../domain/taxonomy.mjs";
import { fetchWithRetry } from "./http.mjs";
import { parseDateRange } from "../domain/parsing.mjs";
import { validateOffer } from "../domain/validation.mjs";
import { createOffer } from "./offer-factory.mjs";
import { logoUrlForStoreId } from "../../src/shared/store-logos.mjs";
import { decodeHtmlEntities } from "../domain/html-entities.mjs";
import { cleanProductName } from "../domain/product-name.mjs";
import { FlyerHttpError } from "./flyer-http.mjs";
import { locateOfferSource } from "./offer-page-navigation.mjs";
import { readFlyerPageUrl, writeFlyerRecord } from "./flyer-page-cache.mjs";

const BIGBOM_STORE = {
  name: "Big Bom",
  logo: logoUrlForStoreId("bigbom"),
  branch: "Vila Zanetti · São João",
  source: "Folheto oficial · São João da Boa Vista",
};

const BIGBOM_ORIGIN = "https://bigbom.com.br/";
const BIGBOM_CACHE = new URL("./data/bigbom-flyer.json", import.meta.url);
const USER_AGENT = "FeiraBoaOfferIngest/1.0 (official public flyer extraction)";

/** @param {string} html */
export function flyerUrlFromBigBomHtml(html) {
  const decoded = decodeHtmlEntities(html ?? "");
  const pdfs = [...decoded.matchAll(/href=["'](https?:\/\/bigbom\.com\.br\/wp-content\/uploads\/[^"']+\.pdf)["']/gi)].map((match) => match[1]);
  return selectBigBomFlyerUrl(pdfs);
}

export function selectBigBomFlyerUrl(urls) {
  const dated = [];
  for (const url of urls ?? []) {
    if (!/oferta/i.test(url) || !/\.pdf(?:$|\?)/i.test(url)) continue;
    const stamp = String(url).match(/\/(20\d{2})\/(\d{2})\//);
    dated.push({
      url,
      key: stamp ? `${stamp[1]}${stamp[2]}` : "000000",
      main: /\/big-ofertas\.pdf(?:$|\?)/i.test(url),
    });
  }
  if (dated.length === 0) return null;
  const newest = dated.reduce((max, item) => (item.key > max ? item.key : max), "");
  const current = dated.filter((item) => item.key === newest);
  return (current.find((item) => item.main) ?? current[0]).url;
}

export async function discoverBigBomFlyer(pageUrl = BIGBOM_ORIGIN) {
  try {
    const res = await fetchWithRetry(pageUrl, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) return null;
    return flyerUrlFromBigBomHtml(await res.text());
  } catch (error) {
    if (error instanceof FlyerHttpError) throw error;
    return null;
  }
}

export async function extractBigBom(customUrl = null) {
  let flyerUrl = customUrl?.trim() || "";
  let pageUrl = readFlyerPageUrl(BIGBOM_CACHE, BIGBOM_ORIGIN);
  if (flyerUrl && !flyerUrl.startsWith("http")) {
    flyerUrl = new URL(flyerUrl, BIGBOM_ORIGIN).href;
  }
  const directPdf = flyerUrl && /\.pdf(?:$|\?)/i.test(flyerUrl);
  if (!directPdf) {
    const located = await locateOfferSource({
      origin: BIGBOM_ORIGIN,
      pageUrl: flyerUrl || pageUrl,
      discoverHtml: (html) => flyerUrlFromBigBomHtml(html),
      discoverFile: (url) => (/\.pdf(?:$|\?)/i.test(url) && /oferta/i.test(url) ? url : null),
    });
    if (!located?.discovered) throw new FlyerHttpError("bigbom", flyerUrl || pageUrl, 404);
    flyerUrl = String(located.discovered);
    pageUrl = located.pageUrl;
  }
  writeFlyerRecord(BIGBOM_CACHE, { flyerPageUrl: pageUrl, flyerUrl });
  const res = await fetchWithRetry(flyerUrl, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new FlyerHttpError("bigbom", flyerUrl, res.status);

  const buffer = Buffer.from(await res.arrayBuffer());
  const parser = new PDFParse({ data: buffer });
  await parser.load();
  const fullText = (await parser.getText()).text;
  return parseBigBomFlyerText(fullText, flyerUrl);
}

const BIGBOM_PRICE_REGEX = /R\$\s*(\d+)\s*[,.]\s*(\d{2})/g;
const COMBO_CLAUSE = /\s*NESTA OFERTA\s+A UNID\.?\s*SAI\s*POR\s*$/i;
const CONDITION_SIZE = /(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l)|unid\.?)\s*$/i;

function segmentBigBomPrices(text) {
  const matches = [];
  let match;
  BIGBOM_PRICE_REGEX.lastIndex = 0;
  while ((match = BIGBOM_PRICE_REGEX.exec(text)) !== null) {
    matches.push({
      price: parseFloat(`${match[1]}.${match[2]}`),
      index: match.index,
      length: match[0].length,
    });
  }
  const segments = [];
  let lastIndex = 0;
  for (const priced of matches) {
    segments.push({
      text: text.slice(lastIndex, priced.index).trim(),
      price: priced.price,
    });
    lastIndex = priced.index + priced.length;
  }
  return segments;
}

function pageBigBomSegments(pageText) {
  const legacyStripped = pageText.replace(/^[\s\S]*?(?:ESTOQUES\.|OFERTAS V[AÁ]LIDAS[^\n]+)/i, "").trim();
  const legacy = legacyStripped === pageText.trim() ? [] : segmentBigBomPrices(legacyStripped);
  if (legacy.length > 0) return legacy;
  return segmentBigBomPrices(pageText.replace(/^\s*(?:DESTAQUES|COMBOS|OFERTAS)\b/i, "").trim());
}

function attachComboCondition(lastOffer, text, price) {
  const conditionText = `${text} R$ ${price.toFixed(2).replace(".", ",")}`;
  lastOffer.note = `${lastOffer.note ? `${lastOffer.note} · ` : ""}${conditionText}`.trim();
  const size = text.match(CONDITION_SIZE);
  if (size && (!lastOffer.detail || /^unidade$/i.test(lastOffer.detail))) {
    lastOffer.detail = size[1].trim();
  }
  if (price > lastOffer.price) lastOffer.previousPrice = price;
}

/**
 * @param {string} fullText
 * @param {string} [flyerUrl]
 * @param {number} [referenceYear]
 */
export function parseBigBomFlyerText(fullText, flyerUrl = "", referenceYear = 2026) {
  const dateMatch = fullText.match(/OFERTAS V[AÁ]LIDAS DE\s*([\s\S]{0,100}?\bDE\s+\d{4})/i);
  const validity = parseDateRange(dateMatch ? dateMatch[1] : "", referenceYear);
  if (!validity) throw new Error("Could not read the Big Bom flyer validity dates.");

  const rawSegments = fullText
    .split(/--\s*\d+ of \d+\s*--/i)
    .flatMap((page) => pageBigBomSegments(page));

  const offers = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i];
    let text = seg.text.replace(/\s+/g, " ").trim();
    text = text.replace(/^(?:\d+\s+A\s+\d+[^.]*ESTOQUES\.\s*)/i, "").trim();

    const comboTrailer = /^(?:POR\b|PAGUE\s+\d+|LEVE\s+\d+)/i.test(text)
      && !/[A-Za-zÁÉÍÓÚáéíóú]{4,}/.test(text.replace(/\b(?:por|pague|leve|r\$|unid(?:ades?)?|kg|g|ml|l)\b/gi, " "));
    if (comboTrailer) {
      if (offers.length > 0) attachComboCondition(offers[offers.length - 1], text, seg.price);
      continue;
    }

    const bundlePrefixMatch = text.match(/^(?:(?:LEVE|PAGUE)\s+\d+(?:\s*(?:E|,)?\s*(?:LEVE|PAGUE)\s+\d+)?)\s+/i);
    if (bundlePrefixMatch) {
      if (offers.length > 0) {
        const lastOffer = offers[offers.length - 1];
        lastOffer.note = `${lastOffer.note ? `${lastOffer.note} · ` : ""}${bundlePrefixMatch[0].trim()}`.trim();
      }
      text = text.slice(bundlePrefixMatch[0].length).trim();
    }

    const isConditionOnly = /^(?:NESTA (?:OFERTA|EMBALAGEM)|A UNID\.?\s*SAI\s*POR|POR)\b/i.test(text);

    if (isConditionOnly) {
      if (offers.length > 0) attachComboCondition(offers[offers.length - 1], text, seg.price);
      continue;
    }

    text = text.replace(/^(?:(?:\d{1,3}|XXXG|XXG|XG|[PMG])\s+)+/i, "").trim();

    const parts = text.split(/\s*\|\s*|\s*\n\s*/).filter(Boolean);
    const fullName = parts.join(" ").replace(COMBO_CLAUSE, "").trim();

    const unitMatch = fullName.match(/(?:(?:Lata\s+)?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*(?:kg|g|ml|l|unids?\.?)|kg|unid\.?)$/i);
    const detail = unitMatch ? unitMatch[0].trim() : "Unidade";
    const nameOnly = cleanProductName(
      fullName
        .replace(new RegExp(`\\s*${detail.replace(".", "\\.")}\\s*$`, "i"), "")
        .replace(/\bBatata M C Cain\b/i, "Batata McCain")
        .trim(),
    );

    if (nameOnly.length < 2 || /NESTA OFERTA|A UNID\.?\s*SAI\s*POR/i.test(nameOnly)) continue;

    const taxonomy = classifyProduct(nameOnly, "Geral");
    const offer = createOffer({
      storeId: "bigbom",
      idKey: `${nameOnly}-${detail}-${validity.from}`,
      store: BIGBOM_STORE,
      sourceUrl: flyerUrl || "https://bigbom.com.br/",
      product: { name: nameOnly, detail, price: seg.price },
      validity,
      taxonomy,
    });

    if (validateOffer(offer)) {
      offers.push(offer);
    }
  }

  return {
    storeId: "bigbom",
    store: {
      name: BIGBOM_STORE.name,
      branch: BIGBOM_STORE.branch,
      logo: BIGBOM_STORE.logo,
      source: BIGBOM_STORE.source,
      sourceUrl: flyerUrl,
      from: validity.from,
      to: validity.to,
    },
    fetchedAt: new Date().toISOString(),
    sourceUrl: flyerUrl,
    offers,
    status: "ok",
    validity,
  };
}
