import { readFileSync, writeFileSync } from "node:fs";

/**
 * @param {URL | string} cachePath
 * @param {string} fallback
 */
export function readFlyerPageUrl(cachePath, fallback) {
  try {
    const raw = JSON.parse(readFileSync(cachePath, "utf8"));
    const page = typeof raw?.flyerPageUrl === "string" ? raw.flyerPageUrl.trim() : "";
    return page || fallback;
  } catch {
    return fallback;
  }
}

/**
 * @param {URL | string} cachePath
 * @param {Record<string, unknown>} fields
 */
export function writeFlyerRecord(cachePath, fields) {
  let previous = {};
  try {
    const raw = JSON.parse(readFileSync(cachePath, "utf8"));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) previous = raw;
  } catch {
    previous = {};
  }
  const next = { ...previous, ...fields };
  if (JSON.stringify(previous) === JSON.stringify(next)) return;
  writeFileSync(cachePath, `${JSON.stringify(next, null, 2)}\n`);
}
