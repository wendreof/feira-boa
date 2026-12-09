import assert from "node:assert/strict";
import test from "node:test";
import { discoverSempreValeFlyerUrl, SEMPRE_OFFERS_PAGE } from "../scripts/adapters/semprevale.mjs";

test("Sempre Vale offers page is the public /ofertas path", () => {
  assert.equal(SEMPRE_OFFERS_PAGE, "https://semprevale.com.br/ofertas");
});

test("discovers the São João da Boa Vista flyer link on the offers page", () => {
  const html = `
    <h3>Super Feirão<strong>São João da Boa Vista - SP</strong></h3>
    <p>07 a 09/12/2026</p>
    <a href="https://semprevale.com.br/storage/01M917KGRAXJF6AWWR6X5J4X77/">Ver Ofertas</a>
  `;
  assert.equal(
    discoverSempreValeFlyerUrl(html),
    "https://semprevale.com.br/storage/01M917KGRAXJF6AWWR6X5J4X77",
  );
});

test("absolutizes a relative flyer href for São João da Boa Vista", () => {
  const html = `<strong>São João da Boa Vista - SP</strong><a href="/uploads/2026/12/04/flyer.pdf">PDF</a>`;
  assert.equal(
    discoverSempreValeFlyerUrl(html),
    "https://semprevale.com.br/uploads/2026/12/04/flyer.pdf",
  );
});

test("returns null when São João da Boa Vista is missing", () => {
  assert.equal(discoverSempreValeFlyerUrl("<a href=\"/uploads/other.pdf\">PDF</a>"), null);
});
