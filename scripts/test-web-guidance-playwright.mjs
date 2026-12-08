/**
 * Medium web-guidance UI: color-scheme, focus rings, deferred cards, login light-dismiss, destructive confirm.
 * Run: node scripts/build-bundles.mjs && node scripts/test-web-guidance-playwright.mjs
 */
process.env.PORT ??= "8797";
process.env.SITE_URL ??= "http://127.0.0.1:8797";

const { chromium } = await import("playwright");
const { SITE_URL, dismissLoginGate, ensureStaticServer, waitForServer } = await import("./test/playwright-harness.mjs");

const serverNote = await ensureStaticServer("/index.html");
if (serverNote === "started") await waitForServer(`${SITE_URL}/index.html`);

const browser = await chromium.launch({ headless: true });
const failures = [];

function note(condition, message) {
  if (!condition) failures.push(message);
}

async function colorScheme(page) {
  return page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
}

async function focusRing(page, selector) {
  return page.locator(selector).first().evaluate((element) => {
    if (!(element instanceof HTMLElement)) return { outlineStyle: "", outlineWidth: "" };
    element.focus({ focusVisible: true });
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
  });
}

try {
  const light = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await light.addInitScript(() => {
  if (!localStorage.getItem("feira-boa:theme:v1")) localStorage.setItem("feira-boa:theme:v1", "light");
  });
  await light.emulateMedia({ colorScheme: "dark" });
  await light.goto(`${SITE_URL}/index.html`, { waitUntil: "domcontentloaded" });
  await dismissLoginGate(light);
  note((await colorScheme(light)) === "light", `stored light theme still uses color-scheme ${await colorScheme(light)}`);

  await light.evaluate(() => localStorage.setItem("feira-boa:theme:v1", "dark"));
  await light.reload({ waitUntil: "domcontentloaded" });
  await dismissLoginGate(light);
  note((await colorScheme(light)) === "dark", `stored dark theme uses color-scheme ${await colorScheme(light)}`);

  await light.waitForFunction(() => document.querySelectorAll("#offer-grid > .offer-card").length >= 10);
  const paint = await light.evaluate(() => {
    const cards = [...document.querySelectorAll("#offer-grid > .offer-card")];
    const first = getComputedStyle(cards[0]);
    const later = getComputedStyle(cards[9]);
    return {
      first: first.contentVisibility,
      later: later.contentVisibility,
      size: later.containIntrinsicSize,
    };
  });
  note(paint.first !== "auto", `first offer card deferred paint (${paint.first})`);
  note(paint.later === "auto", `tenth offer card content-visibility is ${paint.later}`);
  note(String(paint.size).includes("340px"), `tenth card contain-intrinsic-size is ${paint.size}`);

  const laterCard = light.locator("#offer-grid > .offer-card").nth(9);
  await light.locator("#offer-grid > .offer-card").nth(8).locator(".offer-reaction-button").focus();
  const tabTrail = [];
  let reachedLaterCard = false;
  for (let step = 0; step < 12; step += 1) {
    await light.keyboard.press("Tab");
    const label = await light.evaluate(() => {
      const active = document.activeElement;
      const card = active?.closest(".offer-card");
      const index = card ? [...document.querySelectorAll("#offer-grid > .offer-card")].indexOf(card) : -1;
      return `${index}:${active?.className?.toString?.().slice(0, 40) ?? "none"}`;
    });
    tabTrail.push(label);
    reachedLaterCard = label.startsWith("9:");
    if (reachedLaterCard) break;
  }
  note(reachedLaterCard, `keyboard trail ${tabTrail.join(" > ")}`);

  await light.locator(".store-filter-chip").first().waitFor({ state: "visible" });
  const chipRing = await focusRing(light, ".store-filter-chip:not([disabled])");
  note(chipRing.outlineStyle === "solid" && chipRing.outlineWidth === "3px", `store chip focus ring ${chipRing.outlineStyle} ${chipRing.outlineWidth}`);

  const dialog = light.locator("#reaction-login-dialog");
  note(await dialog.getAttribute("closedby") === "any", "login dialog missing closedby=any");
  await light.locator("#offer-grid .offer-reaction-button").first().click();
  await dialog.waitFor({ state: "visible" });
  const box = await dialog.boundingBox();
  if (!box) failures.push("login dialog has no box");
  else await light.mouse.click(Math.max(8, box.x - 24), box.y + box.height / 2);
  await dialog.waitFor({ state: "hidden", timeout: 3000 }).catch(() => failures.push("outside click did not close the login dialog"));

  await light.evaluate(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "alerts.css";
    document.head.append(link);
    const form = document.createElement("form");
    form.className = "alert-form";
    const select = document.createElement("select");
    select.id = "alert-focus-probe";
    form.append(select);
    document.body.append(form);
    return new Promise((resolve) => {
      link.addEventListener("load", () => resolve(true), { once: true });
      link.addEventListener("error", () => resolve(false), { once: true });
    });
  });
  const alertRing = await focusRing(light, "#alert-focus-probe");
  note(alertRing.outlineStyle === "solid" && alertRing.outlineWidth === "3px", `alert field focus ring ${alertRing.outlineStyle} ${alertRing.outlineWidth}`);
  await light.close();

  const account = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  account.on("pageerror", (error) => failures.push(`account page error: ${error.message}`));
  account.on("dialog", (popup) => failures.push(`native dialog: ${popup.message()}`));
  await account.addInitScript(() => {
    localStorage.setItem("sb-muiuvmhzzbqflxznpnez-auth-token", JSON.stringify({
      access_token: "web-guidance-test",
      refresh_token: "web-guidance-test",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: "user-web-guidance", aud: "authenticated", role: "authenticated" },
    }));
  });
  await account.goto(`${SITE_URL}/account.html`, { waitUntil: "domcontentloaded" });
  const deleteButton = account.locator("#delete-account");
  await deleteButton.waitFor({ state: "attached" });
  await dismissLoginGate(account);
  await account.evaluate(() => {
    const button = document.querySelector("#delete-account");
    if (!(button instanceof HTMLButtonElement)) return;
    button.disabled = false;
    button.click();
  });
  const confirm = account.locator("#destructive-confirm");
  const opened = await confirm.waitFor({ state: "visible", timeout: 4000 }).then(() => true).catch(() => false);
  note(opened, `delete account did not open a confirm dialog (${account.url()})`);
  if (opened) {
    const focusedValue = await account.evaluate(() => document.activeElement?.getAttribute("value"));
    note(focusedValue === "cancel", `confirm dialog focused ${focusedValue}`);
    await confirm.locator("button[value='cancel']").click();
    await confirm.waitFor({ state: "hidden" });
    note(account.url().includes("account.html"), "cancel left the account page");
  }
  await account.close();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("web-guidance: OK");
