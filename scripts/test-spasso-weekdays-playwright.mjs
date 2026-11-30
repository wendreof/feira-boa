/**
 * Spasso weekday spots on the catalog, plus the active Forte Mix Felitá cards
 * the flyer audit names. The vision matcher itself has no page.
 *
 * Run: node scripts/test-spasso-weekdays-playwright.mjs
 */
import { chromium } from "playwright";
import { SITE_URL, dismissLoginGate, ensureStaticServer, waitForServer } from "./test/playwright-harness.mjs";

const BASE = SITE_URL;
const SPATEN_ID = "spasso-cerveja-puro-malte-spaten-lata-350ml-3-99";
const MEAT_ID = "spasso-linguica-de-pernil-nabrasa-perdigao-pacote-700g-22-79-3-4-5";
const PEACH_ID = "spasso-pessego-nacional-100g-1-49-2-3";
const GENERAL_LABEL = "23 nov–05 dez";
const WEDNESDAY = "2026-11-25T15:00:00-03:00";
const TUESDAY = "2026-11-24T15:00:00-03:00";

const serverNote = await ensureStaticServer("/index.html");
if (serverNote === "started") await waitForServer(`${BASE}/index.html`);

const failures = [];

function note(condition, message) {
  if (!condition) failures.push(message);
}

async function openCatalog(browser, frozenTime) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  if (frozenTime) await page.clock.install({ time: new Date(frozenTime) });
  await page.goto(`${BASE}/index.html`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await dismissLoginGate(page);
  await page.locator("#store-filters button[data-store]").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.locator("#offer-grid .offer-card").first().waitFor({ state: "visible", timeout: 30_000 });
  return page;
}

async function search(page, text, { frozenClock }) {
  await page.locator("#search-input").fill(text);
  if (frozenClock) await page.clock.runFor(400);
  else await page.waitForTimeout(400);
}

async function validityText(page, offerId) {
  const card = page.locator(`#offer-grid .offer-card[data-offer-id="${offerId}"]`);
  await card.waitFor({ state: "visible", timeout: 10_000 });
  return card.locator(".valid-until strong").innerText();
}

const browser = await chromium.launch({
  headless: true,
  args: ["--disable-dev-shm-usage", "--disable-gpu"],
});

try {
  const wednesday = await openCatalog(browser, WEDNESDAY);
  await wednesday.locator('#store-filters button[data-store="Spasso Sabores"]').click();
  const wednesdayCount = await wednesday.locator('#store-filters button[data-store="Spasso Sabores"] .store-filter-chip-count').innerText();
  note(wednesdayCount === "120", `Wednesday Spasso chip expected 120 active offers, got ${wednesdayCount}`);

  await search(wednesday, "Spaten", { frozenClock: true });
  const spatenLabel = await validityText(wednesday, SPATEN_ID);
  note(spatenLabel === GENERAL_LABEL, `Spaten validity expected "${GENERAL_LABEL}", got "${spatenLabel}"`);
  await wednesday.locator('[data-view-mode="list"]').click();
  await wednesday.locator("#offer-grid.list-view").waitFor({ timeout: 5_000 });
  const spatenListLabel = await validityText(wednesday, SPATEN_ID);
  note(spatenListLabel === GENERAL_LABEL, `Spaten list validity expected "${GENERAL_LABEL}", got "${spatenListLabel}"`);
  await wednesday.locator('[data-view-mode="grid"]').click();

  await search(wednesday, "Linguiça de Pernil Nabrasa", { frozenClock: true });
  const meatLabel = await validityText(wednesday, MEAT_ID);
  note(meatLabel === "qua–qui–sex", `Linguiça validity expected "qua–qui–sex", got "${meatLabel}"`);

  await search(wednesday, "Pêssego Nacional", { frozenClock: true });
  const peachLabel = await validityText(wednesday, PEACH_ID);
  note(peachLabel === "ter–qua", `Pêssego validity expected "ter–qua", got "${peachLabel}"`);
  await wednesday.close();

  const tuesday = await openCatalog(browser, TUESDAY);
  await tuesday.locator('#store-filters button[data-store="Spasso Sabores"]').click();
  const tuesdayCount = await tuesday.locator('#store-filters button[data-store="Spasso Sabores"] .store-filter-chip-count').innerText();
  note(tuesdayCount === "109", `Tuesday Spasso chip expected 109 offers (general encarte + hortifruti), got ${tuesdayCount}`);

  await search(tuesday, "Spaten", { frozenClock: true });
  const spatenTuesday = await validityText(tuesday, SPATEN_ID);
  note(spatenTuesday === GENERAL_LABEL, `Tuesday Spaten validity expected "${GENERAL_LABEL}", got "${spatenTuesday}"`);
  await search(tuesday, "Linguiça de Pernil Nabrasa", { frozenClock: true });
  const meatHidden = await tuesday.locator(`#offer-grid .offer-card[data-offer-id="${MEAT_ID}"]`).count();
  const emptyVisible = await tuesday.locator("#empty-state").isVisible();
  note(meatHidden === 0, "Açougue spot must stay out of the active grid on Tuesday");
  note(emptyVisible, "Tuesday linguiça search should show the empty state");
  await tuesday.locator("#reset-filters").click();
  await tuesday.locator('#store-filters button[data-store="Spasso Sabores"]').click();
  await search(tuesday, "Pêssego Nacional", { frozenClock: true });
  const peachTuesday = await validityText(tuesday, PEACH_ID);
  note(peachTuesday === "ter–qua", `Tuesday Pêssego validity expected "ter–qua", got "${peachTuesday}"`);
  await tuesday.close();

  const live = await openCatalog(browser, null);
  await search(live, "Achocolatado Chef", { frozenClock: false });
  const felita = live.locator("#offer-grid .offer-card", { hasText: "Achocolatado Chef Felitá" });
  await felita.first().waitFor({ state: "visible", timeout: 10_000 });
  await live.locator('#store-filters button[data-store="Forte Mix"]').click();
  await felita.first().waitFor({ state: "visible", timeout: 10_000 });
  const felitaCount = await live.locator("#offer-grid .offer-card").count();
  note(felitaCount === 1, `Forte Mix + Achocolatado Chef expected 1 card, got ${felitaCount}`);
  const cafeVisible = await live.locator("#offer-grid .offer-card", { hasText: "Café Tradicional Felitá" }).count();
  note(cafeVisible === 0, "Achocolatado search must not also list Café Tradicional");
  await search(live, "Café Tradicional Felitá", { frozenClock: false });
  await live.locator("#offer-grid .offer-card", { hasText: "Café Tradicional Felitá" }).first().waitFor({ state: "visible", timeout: 10_000 });
  await live.close();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("Spasso weekday UI checks failed:");
  for (const line of failures) console.error(`- ${line}`);
  process.exit(1);
}

console.log(`OK: Spasso weekday spots and Forte Mix Felitá cards verified on ${BASE}`);
if (serverNote === "started") console.log("(Started embedded static server on 8790 for this run.)");
