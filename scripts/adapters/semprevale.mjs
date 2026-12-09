import { readFileSync } from "node:fs";
import { classifyProduct } from "../domain/taxonomy.mjs";
import { fetchWithRetry } from "./http.mjs";
import { validateOffer } from "../domain/validation.mjs";
import { createOffer } from "./offer-factory.mjs";
import { promoTagsForCampaign } from "../domain/offer-promo-tags.mjs";
import { logoUrlForStoreId } from "../../src/shared/store-logos.mjs";

const SEMPREVALE_STORE = {
  name: "Sempre Vale",
  logo: logoUrlForStoreId("semprevale"),
  branch: "Durval Nicolau",
  source: "Folheto oficial · Durval Nicolau",
};
export const SEMPRE_OFFERS_PAGE = "https://semprevale.com.br/ofertas";
const SAO_JOAO_CITY = "São João da Boa Vista";
const USER_AGENT = "FeiraBoaOfferIngest/1.0 (official public flyer extraction)";

export function discoverSempreValeFlyerUrl(html, city = SAO_JOAO_CITY) {
  if (!html || !city) return null;
  const cityIndex = html.indexOf(city);
  if (cityIndex < 0) return null;
  const href = html.slice(cityIndex, cityIndex + 1500).match(/href="([^"]+)"/i);
  if (!href) return null;
  return new URL(href[1], SEMPRE_OFFERS_PAGE).href.replace(/\/$/, "");
}

// Manual transcription of the official flyer. Offers stay in data/sempre-campaigns.json.
// Discovery reads the São João da Boa Vista card on /ofertas. A new flyer URL stops
// ingest (the previous snapshot is kept) until that JSON is updated.
const TRANSCRIPTION = JSON.parse(readFileSync(new URL("./data/sempre-campaigns.json", import.meta.url), "utf8"));

export async function extractSempreVale(customUrl = null) {
  let flyerUrl = customUrl?.trim() || null;

  if (flyerUrl && !/^https?:\/\//i.test(flyerUrl)) {
    if (flyerUrl.toLowerCase().includes(".pdf") || flyerUrl.startsWith("/")) {
      flyerUrl = new URL(flyerUrl, SEMPRE_OFFERS_PAGE).href;
    } else {
      flyerUrl = null;
    }
  }

  if (!flyerUrl) {
    flyerUrl = TRANSCRIPTION.flyerUrl;
    const pageRes = await fetchWithRetry(SEMPRE_OFFERS_PAGE, {
      headers: {
        Accept: "text/html",
        "User-Agent": USER_AGENT,
      },
    });
    if (!pageRes.ok) throw new Error(`Could not query Sempre Vale offers page (${pageRes.status})`);
    const currentFlyer = discoverSempreValeFlyerUrl(await pageRes.text());
    if (!currentFlyer) throw new Error("Could not discover Sempre Vale flyer link in official page.");
    if (currentFlyer !== flyerUrl) {
      throw new Error(
        `Sempre Vale published a new flyer (${currentFlyer}). Re-transcribe scripts/adapters/data/sempre-campaigns.json before ingesting.`,
      );
    }
  }

  const offers = [];
  let validFrom = null;
  let validTo = null;

  for (const campaign of TRANSCRIPTION.campaigns) {
    validFrom = validFrom === null || campaign.from < validFrom ? campaign.from : validFrom;
    validTo = validTo === null || campaign.to > validTo ? campaign.to : validTo;

    for (const item of campaign.offers) {
      const taxonomy = classifyProduct(item.name, "Geral", item.cat);
      const offer = createOffer({
        storeId: "sempre",
        idKey: `${item.name}-${item.detail}-${campaign.from}`,
        store: SEMPREVALE_STORE,
        sourceUrl: flyerUrl,
        product: {
          name: item.name,
          detail: item.detail,
          price: item.price,
          previousPrice: item.oldPrice ?? null,
          note: item.note || "",
        },
        validity: { from: campaign.from, to: campaign.to },
        taxonomy,
        promoTags: promoTagsForCampaign(campaign),
      });

      if (validateOffer(offer)) {
        offers.push(offer);
      }
    }
  }

  return {
    storeId: "sempre",
    store: {
      name: SEMPREVALE_STORE.name,
      branch: SEMPREVALE_STORE.branch,
      logo: SEMPREVALE_STORE.logo,
      source: SEMPREVALE_STORE.source,
      sourceUrl: flyerUrl,
      from: validFrom,
      to: validTo,
    },
    fetchedAt: new Date().toISOString(),
    sourceUrl: flyerUrl,
    offers,
    status: "ok",
  };
}
