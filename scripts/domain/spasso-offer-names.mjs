/**
 * @typedef {{ name: string, brand?: string, detail?: string, cat?: string, price: number }} SpassoOffer
 * @typedef {{ offers?: SpassoOffer[] }} SpassoCampaign
 */

function fold(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenKey(name) {
  return [...new Set(fold(name).split(/\s+/).filter(Boolean))].sort().join(" ");
}

/** @param {SpassoOffer} offer */
function isTruncatedSaborOvoEggs(offer) {
  return fold(offer.name) === "ovos sabor ovo" && /sabor ovo/.test(fold(`${offer.name} ${offer.brand ?? ""}`));
}

/**
 * @param {SpassoOffer} offer
 * @param {SpassoOffer[]} offers
 */
function fullerEggSibling(offer, offers) {
  return offers.find((candidate) => (
    candidate !== offer
    && candidate.price === offer.price
    && /ovos/.test(fold(candidate.name))
    && /grandes brancos/.test(fold(candidate.name))
    && /sabor ovo/.test(fold(`${candidate.name} ${candidate.brand ?? ""}`))
  ));
}

/**
 * Completa "Ovos Sabor Ovo" só quando o mesmo folheto já traz a linha
 * irmã "Ovos Grandes Brancos" / marca Sabor Ovo. Sem essa evidência o
 * nome truncado permanece.
 *
 * @param {SpassoCampaign[]} campaigns
 * @returns {SpassoCampaign[]}
 */
export function repairSpassoCampaignOffers(campaigns) {
  const cloned = (campaigns ?? []).map((campaign) => ({
    ...campaign,
    offers: (campaign.offers ?? []).map((offer) => ({ ...offer })),
  }));
  const allOffers = cloned.flatMap((campaign) => campaign.offers);

  for (const offer of allOffers) {
    if (!isTruncatedSaborOvoEggs(offer)) continue;
    const sibling = fullerEggSibling(offer, allOffers);
    if (!sibling) continue;
    offer.name = sibling.name.replace(/\s+Sabor Ovo$/i, "").trim() || sibling.name;
    offer.brand = offer.brand || sibling.brand || "Sabor Ovo";
    offer.detail = sibling.detail || offer.detail;
    offer.cat = sibling.cat || offer.cat;
  }

  for (const campaign of cloned) {
    const seen = new Set();
    campaign.offers = campaign.offers.filter((offer) => {
      const key = `${tokenKey(`${offer.name} ${offer.brand ?? ""}`)}|${offer.price}|${fold(offer.detail)}`;
      const looseKey = `${tokenKey(`${offer.name} ${offer.brand ?? ""}`)}|${offer.price}`;
      if (seen.has(looseKey) || seen.has(key)) return false;
      seen.add(looseKey);
      seen.add(key);
      return true;
    });
  }
  return cloned;
}
