/**
 * @typedef {{ name: string, detail?: string, cat?: string, price: number, oldPrice?: number, note?: string }} SempreOffer
 * @typedef {{ str: string, x: number, y: number, w?: number, h?: number, page?: number }} PdfItem
 */

const DETAIL_PATTERN = /^(.*?)(?:\s+)(kg|g|ml|l|unid(?:ade)?s?\.?|un\.?)$/i;
const MONEY_PATTERN = /(\d{1,3}),(\d{2})/;
const NAME_LETTER = /[A-Za-zÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç]/;
const SKIP_NAME = /^(?:r\$?|\$|limite por cliente.*|jornal de ofertas|mercearias|resfriados|bazar)$/i;

function fold(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/** @param {PdfItem} item */
function isCurrencyItem(item) {
  return /^(?:R\$|R|\$)$/i.test(String(item.str ?? "").trim());
}

/** @param {PdfItem} item */
function isPriceGlyph(item) {
  const text = String(item.str ?? "").trim();
  if (isCurrencyItem(item)) return true;
  return /^(?:\d+|[,.]|\d+[,.]|[,.]\d+|\d+[,.]\d+)$/.test(text);
}

/**
 * @param {PdfItem} item
 * @param {PdfItem[]} items
 */
function isUnitItem(item, items) {
  const text = String(item.str ?? "").trim();
  if (/^(?:\d+\s*)?(?:kg|g|ml|l|un\.?)$/i.test(text)) return true;
  if (!/^\d{2,4}$/.test(text) || (item.h ?? 0) >= 12) return false;
  return items.some((other) => (
    other !== item
    && (other.page ?? 1) === (item.page ?? 1)
    && Math.abs(other.y - item.y) <= 3
    && other.x >= item.x
    && other.x - (item.x + (item.w ?? 0)) < 10
    && /^(?:kg|g|ml|l)\b/i.test(other.str)
  ));
}

/**
 * @param {PdfItem} item
 * @param {PdfItem[]} items
 */
function isNameItem(item, items) {
  const text = String(item.str ?? "").trim();
  if (!text || SKIP_NAME.test(text) || isCurrencyItem(item)) return false;
  if (text === "/") return true;
  if (isUnitItem(item, items)) return true;
  if (!NAME_LETTER.test(text)) return false;
  return !isPriceGlyph(item);
}

/** @param {PdfItem[]} bits */
function moneyFromGlyphs(bits) {
  const glyphs = bits
    .filter((bit) => !isCurrencyItem(bit))
    .sort((left, right) => left.x - right.x || right.y - left.y);
  const joined = glyphs.map((bit) => bit.str).join("").replace(/[^\d,]/g, "");
  const match = joined.match(MONEY_PATTERN);
  if (!match) return null;
  const price = Number(`${match[1]}.${match[2]}`);
  return Number.isFinite(price) && price > 0 ? price : null;
}

function splitDetail(name) {
  const match = name.match(DETAIL_PATTERN);
  if (!match || match[1].trim().length < 2) return { name, detail: "Unidade" };
  return { name: match[1].trim(), detail: match[2].toLowerCase() };
}

/** @param {PdfItem[]} items */
function clusterCards(items) {
  const cards = [];
  const nameItems = items.filter((item) => isNameItem(item, items)).sort((left, right) => right.y - left.y || left.x - right.x);
  for (const item of nameItems) {
    const card = cards.find((entry) => (
      entry.page === (item.page ?? 1)
      && Math.abs(entry.x - item.x) < 70
      && item.y < entry.top + 4
      && entry.bottom - item.y < 22
    ));
    if (!card) {
      cards.push({
        page: item.page ?? 1,
        x: item.x,
        top: item.y,
        bottom: item.y,
        parts: [item],
      });
      continue;
    }
    card.parts.push(item);
    card.bottom = Math.min(card.bottom, item.y);
    card.x = Math.min(card.x, item.x);
  }
  return cards;
}

function cardName(card) {
  return card.parts
    .slice()
    .sort((left, right) => right.y - left.y || left.x - right.x)
    .map((part) => part.str)
    .join(" ")
    .replace(/\s+\/\s+/g, "/")
    .replace(/\s+/g, " ")
    .replace(/\s+\d{1,2}$/g, "")
    .trim();
}

function looksLikeCleanProductName(name) {
  if (name.length < 4) return false;
  if (/\d,\d{2}/.test(name)) return false;
  if (/\b(?:limite por cliente|a t é)\b/i.test(name)) return false;
  if ((name.match(/[A-Za-zÁÉÍÓÚÂÊÔÃÕÇ]/g) || []).length < 4) return false;
  return true;
}

/**
 * Lê cards em que o preço fica abaixo do nome, o layout de hortifruti
 * do PDF da Sempre Vale. O texto linear cola vizinhos e troca preços.
 *
 * @param {PdfItem[]} items
 * @returns {SempreOffer[]}
 */
export function sempreOffersFromPdfItems(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const offers = [];
  for (const card of clusterCards(items)) {
    const rawName = cardName(card);
    if (!looksLikeCleanProductName(rawName)) continue;
    const pageItems = items.filter((item) => (item.page ?? 1) === card.page);
    const x0 = card.x - 25;
    const x1 = card.x + 90;
    const below = pageItems.filter((item) => (
      isPriceGlyph(item)
      && item.x >= x0
      && item.x <= x1
      && item.y < card.bottom - 2
      && item.y > card.bottom - 90
    ));
    const oldPrice = moneyFromGlyphs(below.filter((item) => item.y > card.bottom - 40));
    const sale = moneyFromGlyphs(below.filter((item) => item.y <= card.bottom - 40));
    if (!sale) continue;
    if (oldPrice && oldPrice <= sale) continue;
    const { name, detail } = splitDetail(rawName);
    if (!looksLikeCleanProductName(name)) continue;
    const offer = { name, detail, cat: "Geral", price: sale };
    if (oldPrice) offer.oldPrice = oldPrice;
    offers.push(offer);
  }
  return offers;
}

function significantTokens(name) {
  return fold(name)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !/^(?:cada|bdja|granel|tipo|und|unidade)$/.test(token));
}

function offerMatchesLayout(offerName, layoutName) {
  const offerTokens = new Set(significantTokens(offerName));
  const layoutTokens = significantTokens(layoutName);
  if (layoutTokens.length === 0) return false;
  return layoutTokens.every((token) => offerTokens.has(token) || fold(offerName).includes(token));
}

/**
 * Troca nomes colados e preços roubados do texto linear pelos cards
 * posicionados, sem partir linhas "ou" que o folheto imprime juntas.
 *
 * @param {SempreOffer[]} offers
 * @param {SempreOffer[]} layoutOffers
 * @returns {SempreOffer[]}
 */
export function repairSempreOffersWithLayout(offers, layoutOffers) {
  if (!Array.isArray(offers) || !Array.isArray(layoutOffers) || layoutOffers.length === 0) {
    return offers ?? [];
  }
  /** @type {(SempreOffer | { offer: SempreOffer, match: SempreOffer | null })[]} */
  const repaired = [];
  const splitPriceKeys = new Set();

  for (const offer of offers) {
    const matches = layoutOffers.filter((layout) => offerMatchesLayout(offer.name, layout.name));
    const distinct = [];
    for (const layout of matches) {
      if (!distinct.some((entry) => fold(entry.name) === fold(layout.name))) distinct.push(layout);
    }
    if (distinct.length >= 2) {
      for (const layout of distinct) splitPriceKeys.add(`${layout.price}|${layout.oldPrice ?? ""}`);
      repaired.push(...distinct.map((layout) => ({ ...layout })));
      continue;
    }
    repaired.push({ offer, match: distinct[0] ?? null });
  }

  return repaired.map((entry) => {
    if (!("offer" in entry)) return entry;
    const { offer, match } = entry;
    const stolen = splitPriceKeys.has(`${offer.price}|${offer.oldPrice ?? ""}`);
    if (match && stolen && match.price !== offer.price) {
      return {
        ...offer,
        price: match.price,
        ...(match.oldPrice ? { oldPrice: match.oldPrice } : {}),
      };
    }
    return offer;
  });
}
