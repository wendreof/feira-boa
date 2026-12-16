/**
 * Fixture-only check for the browser hop. Does not open a live store.
 * Run: node scripts/test-offer-page-playwright.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { navigateOfferPage } from "./adapters/playwright-offer-page.mjs";

const home = `<!doctype html><a href="/ofertas">Ofertas da semana</a>`;
const offers = `<!doctype html><a href="/files/encarte.pdf">Jornal de ofertas</a>`;

const server = createServer((req, res) => {
  const path = req.url?.split("?")[0];
  const body = path === "/ofertas" ? offers : home;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const port = typeof address === "object" && address ? address.port : 0;
const origin = `http://127.0.0.1:${port}/`;

try {
  const found = await navigateOfferPage(origin);
  assert.equal(found?.pageUrl, `http://127.0.0.1:${port}/ofertas`);
  assert.equal(found?.fileUrl, `http://127.0.0.1:${port}/files/encarte.pdf`);
  console.log("offer page playwright: ok");
} finally {
  await new Promise((resolve) => server.close(resolve));
}
