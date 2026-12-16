import { labelSpassoFlyerImage } from "../domain/spasso-flyer.mjs";
import { fetchWithRetry } from "./http.mjs";
import { FlyerHttpError } from "./flyer-http.mjs";
import { ocrPortugueseImage } from "./flyer-ocr.mjs";

const USER_AGENT = "FeiraBoaOfferIngest/1.0 (official public flyer extraction)";

async function downloadImage(url) {
  const res = await fetchWithRetry(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new FlyerHttpError("spasso", url, res.status);
  return Buffer.from(await res.arrayBuffer());
}

export async function ocrSpassoImageUrl(url) {
  const buffer = await downloadImage(url);
  return ocrPortugueseImage(buffer, {
    tmpPrefix: "spasso-ocr-",
    jsOnly: process.env.SPASSO_TESSERACT_JS_ONLY === "1",
  });
}

/** @param {string[]} imageUrls */
export async function ocrSpassoFlyerImages(imageUrls) {
  if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
    throw new Error("Spasso OCR requires at least one flyer image URL.");
  }
  const parts = [];
  for (const url of imageUrls) {
    const label = labelSpassoFlyerImage(url);
    const text = await ocrSpassoImageUrl(url);
    parts.push(`--- ${label} ---\n\n${text.trim()}`);
  }
  return parts.join("\n\n").trim();
}
