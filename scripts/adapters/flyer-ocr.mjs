import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import Tesseract from "tesseract.js";

const SKEW_ANGLES = [-6, -4, -2, 0, 2, 4, 6];

/** @param {string | undefined} stderr */
export function portugueseOcrUnavailable(stderr) {
  const text = String(stderr ?? "");
  if (/por\.traineddata/i.test(text) || /failed loading language ['"]?por['"]?/i.test(text)) {
    return "Tesseract Portuguese traineddata (por) is not installed. Install tesseract-ocr-por. Refusing an English OCR read.";
  }
  return null;
}

function rowInkVariance(data, width, height) {
  if (!width || !height) return 0;
  const rows = new Float64Array(height);
  for (let y = 0; y < height; y += 1) {
    let ink = 0;
    const start = y * width;
    for (let x = 0; x < width; x += 1) {
      if (data[start + x] < 140) ink += 1;
    }
    rows[y] = ink;
  }
  let sum = 0;
  for (const value of rows) sum += value;
  const mean = sum / height;
  let variance = 0;
  for (const value of rows) variance += (value - mean) ** 2;
  return variance / height;
}

/** Grayscale, contrast, sharpen, and a small sharp rotation so text lines sit horizontal. */
export async function preprocessFlyerImage(buffer) {
  const base = sharp(buffer, { failOn: "none" }).rotate();
  const preview = await base.clone().greyscale().resize({ width: 480, withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  let bestAngle = 0;
  let bestScore = -1;
  for (const angle of SKEW_ANGLES) {
    const rotated = angle === 0
      ? preview
      : await sharp(preview.data, {
        raw: { width: preview.info.width, height: preview.info.height, channels: preview.info.channels },
      }).rotate(angle, { background: "#ffffff" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const score = rowInkVariance(rotated.data, rotated.info.width, rotated.info.height);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }
  return base.rotate(bestAngle, { background: "#ffffff" }).greyscale().normalise().sharpen().png().toBuffer();
}

function runCliTesseract(imagePath) {
  return new Promise((resolve, reject) => {
    const child = spawn("tesseract", [imagePath, "stdout", "-l", "por", "--psm", "6"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.trim() || `tesseract exited ${code}`));
    });
  });
}

async function ocrWithCli(png, tmpPrefix) {
  const dir = await mkdtemp(join(tmpdir(), tmpPrefix));
  const imagePath = join(dir, "flyer.png");
  try {
    await writeFile(imagePath, png);
    return await runCliTesseract(imagePath);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function ocrWithTesseractJs(png) {
  const worker = await Tesseract.createWorker("por");
  try {
    const { data } = await worker.recognize(png);
    return data.text ?? "";
  } finally {
    await worker.terminate();
  }
}

/**
 * Portuguese Tesseract only. A missing `por` traineddata throws.
 * The WASM `por` worker runs only when the `tesseract` binary is absent.
 *
 * @param {Buffer} buffer
 * @param {{ tmpPrefix?: string, jsOnly?: boolean }} [options]
 */
export async function ocrPortugueseImage(buffer, { tmpPrefix = "flyer-ocr-", jsOnly = false } = {}) {
  const png = await preprocessFlyerImage(buffer);
  if (!jsOnly) {
    try {
      return await ocrWithCli(png, tmpPrefix);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const missing = portugueseOcrUnavailable(message);
      if (missing) throw new Error(missing);
      if (/** @type {{ code?: string }} */ (error)?.code !== "ENOENT") throw error;
    }
  }
  return ocrWithTesseractJs(png);
}
