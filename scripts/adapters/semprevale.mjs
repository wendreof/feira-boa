import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { classifyProduct } from "../domain/taxonomy.mjs";
import {
  SEMPRE_MIN_OFFERS,
  selectSempreCampaigns,
  semprePageValidity,
  sempreUnreadableWindow,
} from "../domain/sempre-flyer.mjs";
import { fetchWithRetry } from "./http.mjs";
import { validateOffer } from "../domain/validation.mjs";
import { createOffer } from "./offer-factory.mjs";
import { promoTagsForCampaign } from "../domain/offer-promo-tags.mjs";
import { logoUrlForStoreId } from "../../src/shared/store-logos.mjs";
import { ocrSempreValeImageBuffer } from "./semprevale-ocr.mjs";
import { FlyerHttpError } from "./flyer-http.mjs";
import { locateOfferSource } from "./offer-page-navigation.mjs";
import { readFlyerPageUrl, writeFlyerRecord } from "./flyer-page-cache.mjs";

const require = createRequire(import.meta.url);
const { PDFParse } = require("pdf-parse");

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

const CACHE_PATH = new URL("./data/sempre-campaigns.json", import.meta.url);

function readCache() {
  return JSON.parse(readFileSync(CACHE_PATH, "utf8"));
}

function writeCache({ flyerUrl, campaigns, extractionMethod }) {
  const previous = JSON.parse(readFileSync(CACHE_PATH, "utf8"));
  writeFileSync(
    CACHE_PATH,
    `${JSON.stringify(
      {
        ...previous,
        flyerUrl,
        updatedAt: new Date().toISOString(),
        extractionMethod,
        campaigns,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
}

async function readFlyerText(url) {
  const res = await fetchWithRetry(url, {
    headers: {
      Accept: "application/pdf,image/*,*/*",
      "User-Agent": USER_AGENT,
    },
  });
  if (!res.ok) throw new FlyerHttpError("sempre", url, res.status);
  const type = (res.headers.get("content-type") || "").toLowerCase();
  const buffer = Buffer.from(await res.arrayBuffer());
  if (type.includes("pdf") || /\.pdf(?:$|\?)/i.test(url)) {
    const parser = new PDFParse({ data: buffer });
    await parser.load();
    return { text: (await parser.getText()).text, extractionMethod: "pdf" };
  }
  return { text: await ocrSempreValeImageBuffer(buffer), extractionMethod: "ocr" };
}

const SEMPRE_ORIGIN = "https://semprevale.com.br/";

export async function extractSempreVale(customUrl = null) {
  let flyerUrl = customUrl?.trim() || null;

  if (flyerUrl && !/^https?:\/\//i.test(flyerUrl)) {
    if (flyerUrl.toLowerCase().includes(".pdf") || flyerUrl.startsWith("/")) {
      flyerUrl = new URL(flyerUrl, SEMPRE_OFFERS_PAGE).href;
    } else {
      flyerUrl = null;
    }
  }

  const cache = readCache();
  let pageUrl = readFlyerPageUrl(CACHE_PATH, SEMPRE_OFFERS_PAGE);
  let pageHtml = "";
  if (!flyerUrl) {
    const located = await locateOfferSource({
      origin: SEMPRE_ORIGIN,
      pageUrl,
      discoverHtml: (html) => discoverSempreValeFlyerUrl(html),
      discoverFile: (url) => url,
    });
    if (!located?.discovered) throw new FlyerHttpError("sempre", pageUrl, 404);
    flyerUrl = String(located.discovered);
    pageUrl = located.pageUrl;
    pageHtml = located.html ?? "";
    writeFlyerRecord(CACHE_PATH, { flyerPageUrl: pageUrl });
  }
  const pageValidity = semprePageValidity(pageHtml);
  flyerUrl = flyerUrl.replace(/\/$/, "");

  const cachedUrl = String(cache.flyerUrl ?? "").replace(/\/$/, "");
  let selected;
  if (flyerUrl === cachedUrl) {
    selected = selectSempreCampaigns({ flyerUrl, cache, text: "" });
  } else {
    const { text, extractionMethod } = await readFlyerText(flyerUrl);
    try {
      selected = selectSempreCampaigns({
        flyerUrl,
        cache,
        text,
        minOffers: SEMPRE_MIN_OFFERS,
        pageValidity,
      });
    } catch (error) {
      const window = sempreUnreadableWindow(pageValidity);
      const incomplete = error instanceof Error && /parse incomplete/.test(error.message);
      if (!window || !incomplete) throw error;
      console.warn(`[Sempre Vale] Flyer image was not readable. Publishing no prices for ${window.from} to ${window.to}.`);
      return {
        storeId: "sempre",
        store: {
          ...SEMPREVALE_STORE,
          sourceUrl: flyerUrl,
          from: window.from,
          to: window.to,
        },
        fetchedAt: new Date().toISOString(),
        sourceUrl: flyerUrl,
        offers: [],
        status: "unreadable",
      };
    }
    writeCache({ flyerUrl, campaigns: selected.campaigns, extractionMethod });
  }

  const offers = [];
  let validFrom = null;
  let validTo = null;

  for (const campaign of selected.campaigns) {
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
