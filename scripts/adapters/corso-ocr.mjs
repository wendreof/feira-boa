import { fetchWithRetry } from "./http.mjs";
import { FlyerHttpError } from "./flyer-http.mjs";
import { ocrPortugueseImage } from "./flyer-ocr.mjs";

const USER_AGENT = "FeiraBoaOfferIngest/1.0 (official public flyer extraction)";

async function downloadImage(url) {
  const res = await fetchWithRetry(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new FlyerHttpError("corso", url, res.status);
  return Buffer.from(await res.arrayBuffer());
}

export async function ocrCorsoImageUrl(url) {
  const buffer = await downloadImage(url);
  return ocrPortugueseImage(buffer, {
    tmpPrefix: "corso-ocr-",
    jsOnly: process.env.CORSO_TESSERACT_JS_ONLY === "1",
  });
}

export async function ocrCorsoFlyerImages({ frenteUrl, versoUrl, frenteText = null }) {
  const [frente, versoText] = await Promise.all([
    frenteText ? Promise.resolve(frenteText) : ocrCorsoImageUrl(frenteUrl),
    ocrCorsoImageUrl(versoUrl),
  ]);
  return `${frente}\n\n--- VERSO ---\n\n${versoText}`.trim();
}
