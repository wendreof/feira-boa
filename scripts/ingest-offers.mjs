import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { extractBigBom } from "./adapters/bigbom.mjs";
import { extractSempreVale } from "./adapters/semprevale.mjs";
import { extractPagueMenos } from "./adapters/paguemenos.mjs";
import { extractSpasso } from "./adapters/spasso.mjs";
import { extractSpani } from "./adapters/spani.mjs";
import { extractCorso } from "./adapters/corso.mjs";
import { extractForteMix } from "./adapters/fortemix.mjs";
import { snapshotCampaignChanged } from "./domain/snapshot-campaign.mjs";
import { validateSnapshot } from "./domain/validation.mjs";
import { ingestHasDeadFlyer, snapshotDisposition } from "./domain/ingest-result.mjs";
import { flyerHttpStatus } from "./adapters/flyer-http.mjs";

const STATE_DIR = new URL("../state/", import.meta.url);
const PREVIOUS_DIR = new URL("../state/previous/", import.meta.url);
await mkdir(STATE_DIR, { recursive: true });
await mkdir(PREVIOUS_DIR, { recursive: true });

const ALL_ADAPTERS = [
  { id: "sempre", name: "Sempre Vale", runner: extractSempreVale },
  { id: "bigbom", name: "Big Bom", runner: extractBigBom },
  { id: "corso", name: "Corso", runner: extractCorso },
  { id: "paguemenos", name: "Pague Menos", runner: extractPagueMenos },
  { id: "spasso", name: "Spasso Sabores", runner: extractSpasso },
  { id: "spani", name: "Spani Atacadista", runner: extractSpani },
  { id: "fortemix", name: "Forte Mix", runner: extractForteMix },
];

// CLI: node scripts/ingest-offers.mjs [--store <id>] [--path <url-or-path>]
const argStoreIdx = process.argv.indexOf("--store");
const argPathIdx = process.argv.indexOf("--path");
const argStore = argStoreIdx >= 0 ? process.argv[argStoreIdx + 1]?.trim() : null;
const argPath = argPathIdx >= 0 ? process.argv[argPathIdx + 1]?.trim() : null;

const ADAPTERS =
  argStore && argStore !== "all"
    ? ALL_ADAPTERS.filter(
        (a) =>
          a.id === argStore ||
          a.name.toLowerCase() === argStore.toLowerCase()
      )
    : ALL_ADAPTERS;

async function loadExistingSnapshot(storeId) {
  try {
    const fileUrl = new URL(`../state/${storeId}.json`, import.meta.url);
    const content = await readFile(fileUrl, "utf8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}

async function saveSnapshot(storeId, snapshot) {
  const fileUrl = new URL(`../state/${storeId}.json`, import.meta.url);
  await writeFile(fileUrl, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
}

async function savePreviousSnapshot(storeId, snapshot) {
  const payload = { ...snapshot, supersededAt: new Date().toISOString() };
  const fileUrl = new URL(`../state/previous/${storeId}.json`, import.meta.url);
  await writeFile(fileUrl, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function ingestAll() {
  console.log(
    `Starting automatic offer ingestion for ${argStore || "all"} stores${argPath ? ` (path: ${argPath})` : ""}...`
  );
  const results = [];

  for (const { id, name, runner } of ADAPTERS) {
    const existing = await loadExistingSnapshot(id);
    try {
      console.log(`[${name}] Extracting live offers...`);
      const snapshot = await runner(argPath || null);

      const disposition = snapshotDisposition({
        offerCount: snapshot.offers.length,
        status: snapshot.status,
        hasExisting: Boolean(existing?.offers?.length),
        valid: validateSnapshot(snapshot),
      });
      if (disposition === "update" || disposition === "replace_empty" || disposition === "save") {
        if (disposition === "update" && existing?.offers?.length > 0 && snapshotCampaignChanged(existing, snapshot)) {
          await savePreviousSnapshot(id, existing);
        }
        await saveSnapshot(id, snapshot);
        const label = disposition === "update" ? "OK" : "Empty";
        console.log(`[${name}] ${label}: Extracted ${snapshot.offers.length} offers (valid ${snapshot.store.from} to ${snapshot.store.to}).`);
        results.push({
          id,
          name,
          status: disposition === "update" ? "updated" : snapshot.status,
          count: snapshot.offers.length,
        });
      } else if (snapshot.offers.length > 0) {
        console.warn(`[${name}] Snapshot produced offers but failed validation; retaining previous snapshot.`);
        results.push({ id, name, status: "retained_validation_failure", count: existing?.offers?.length ?? 0 });
      } else {
        console.log(`[${name}] No new text offers extracted; retaining existing snapshot with ${existing.offers.length} items.`);
        results.push({ id, name, status: "retained", count: existing.offers.length });
      }
    } catch (error) {
      const httpStatus = flyerHttpStatus(error);
      console.warn(`[${name}] Extraction error: ${error.message}; retaining existing snapshot.`);
      results.push({
        id,
        name,
        status: "error",
        error: error.message,
        httpStatus,
        count: existing?.offers?.length ?? 0,
      });
    }
  }

  console.log("\nRebuilding offer feed from validated snapshots...");
  const buildScript = fileURLToPath(new URL("./build-offer-feed.mjs", import.meta.url));
  execFileSync(process.execPath, [buildScript], { stdio: "inherit" });

  console.log("\nIngestion complete summary:");
  for (const r of results) {
    console.log(`- ${r.name}: ${r.status} (${r.count} offers)`);
  }
  if (ingestHasDeadFlyer(results)) {
    console.error("Dead flyer link: a store flyer returned a non-200 status. That snapshot was not replaced.");
    process.exitCode = 1;
  }
}

ingestAll().catch((err) => {
  console.error("Fatal ingestion error:", err);
  process.exit(1);
});
