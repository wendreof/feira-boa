import assert from "node:assert/strict";
import test from "node:test";
import { discoverSempreValeFlyerUrl, SEMPRE_OFFERS_PAGE } from "../scripts/adapters/semprevale.mjs";
import { parseSempreValeFlyerText, selectSempreCampaigns } from "../scripts/domain/sempre-flyer.mjs";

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

test("reads a yearless 10 a 13/12 range with the reference year", () => {
  const campaigns = parseSempreValeFlyerText("Ofertas válidas de 10 a 13/12\nLeite Integral 1L R$ 4,79", 2026);
  assert.equal(campaigns[0].from, "2026-12-10");
  assert.equal(campaigns[0].to, "2026-12-13");
  assert.equal(campaigns[0].offers[0].price, 4.79);
});

test("reuses cached Sempre Vale offers when the front-page href is unchanged", () => {
  const cache = {
    flyerUrl: "https://semprevale.com.br/storage/01M9AMEYRHCNJJAQY6D0YZHNGE",
    campaigns: [{ from: "2026-12-10", to: "2026-12-13", offers: [{ name: "Arroz", price: 22.9 }] }],
  };
  const selected = selectSempreCampaigns({
    flyerUrl: "https://semprevale.com.br/storage/01M9AMEYRHCNJJAQY6D0YZHNGE/",
    cache,
    text: "",
  });
  assert.equal(selected.extractionMethod, "cache");
  assert.equal(selected.campaigns, cache.campaigns);
});

test("reparses Sempre Vale flyer text even when the cached href is unchanged", () => {
  const cache = {
    flyerUrl: "https://semprevale.com.br/storage/SAME",
    campaigns: [{ from: "2026-12-10", to: "2026-12-13", offers: [{ name: "Stale", price: 1 }] }],
  };
  const selected = selectSempreCampaigns({
    flyerUrl: "https://semprevale.com.br/storage/SAME",
    cache,
    text: "Ofertas válidas de 10 a 13/12/2026\n" + "Leite Integral 1L R$ 4,79\n".repeat(8),
    minOffers: 8,
  });
  assert.equal(selected.extractionMethod, "parsed");
  assert.equal(selected.campaigns[0].offers[0].name, "Leite Integral 1L");
});

test("throws when a new Sempre Vale flyer does not yield enough offers", () => {
  assert.throws(
    () => selectSempreCampaigns({
      flyerUrl: "https://semprevale.com.br/storage/NEW",
      cache: { flyerUrl: "https://semprevale.com.br/storage/OLD", campaigns: [] },
      text: "Ofertas válidas de 10 a 13/12/2026\nArroz Tipo 1 5kg R$ 22,90",
      minOffers: 8,
    }),
    /parse incomplete \(1 offers\)/,
  );
});
