import { ocrPortugueseImage } from "./flyer-ocr.mjs";

/** WebP or other flyer images, preprocessed and read with Tesseract `por`. */
export async function ocrSempreValeImageBuffer(buffer) {
  return ocrPortugueseImage(buffer, {
    tmpPrefix: "sempre-ocr-",
    jsOnly: process.env.SEMPRE_TESSERACT_JS_ONLY === "1",
  });
}
