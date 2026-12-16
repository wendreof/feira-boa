import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { portugueseOcrUnavailable, preprocessFlyerImage } from "../scripts/adapters/flyer-ocr.mjs";

test("missing Portuguese traineddata is a hard error", () => {
  const message = portugueseOcrUnavailable("Error opening data file /usr/share/tessdata/por.traineddata");
  assert.match(message, /tesseract-ocr-por/);
  assert.equal(portugueseOcrUnavailable("tesseract exited 1"), null);
});

test("preprocess writes a PNG without calling Tesseract", async () => {
  const source = await sharp({
    create: { width: 40, height: 24, channels: 3, background: "#ffffff" },
  }).png().toBuffer();
  const png = await preprocessFlyerImage(source);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
});
