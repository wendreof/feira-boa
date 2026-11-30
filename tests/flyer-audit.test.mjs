import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  compareOfferSets,
  compareVisionOfferSets,
  describeFlyerHashAlignment,
  offerAuditKey,
  sanityCheckCampaignFile,
  hasCriticalIssues,
} from "../scripts/domain/flyer-audit.mjs";

describe("flyer-audit", () => {
  it("offerAuditKey folds brand into lookup", () => {
    assert.equal(offerAuditKey({ name: "Cenoura", brand: "", detail: "kg" }), "cenoura|kg");
  });

  it("sanityCheckCampaignFile flags thin caches", () => {
    const issues = sanityCheckCampaignFile({ campaigns: [{ offers: [{ name: "A", price: 1 }] }] }, {
      minOffers: 3,
    });
    assert.ok(hasCriticalIssues(issues));
  });

  it("compareOfferSets detects missing rows and price drift", () => {
    const expected = [{ name: "Banana", brand: "", detail: "kg", price: 3.49 }];
    const actual = [{ name: "Maçã", brand: "", detail: "kg", price: 4.99 }];
    const result = compareOfferSets(expected, actual);
    assert.equal(result.missing.length, 1);
    assert.equal(result.extra.length, 1);
    assert.equal(result.criticalCount, 1);
  });

  it("describeFlyerHashAlignment skips vision when aligned", () => {
    const msg = describeFlyerHashAlignment("123", "123");
    assert.equal(msg.status, "aligned");
    assert.equal(msg.level, "info");
  });

  it("describeFlyerHashAlignment is critical when stale", () => {
    const msg = describeFlyerHashAlignment("999", "123");
    assert.equal(msg.status, "stale");
    assert.equal(msg.level, "critical");
  });

  it("visionAuditKey folds Gemini OCR formatting against manual transcription", () => {
    const manual = { name: "Milho Verde", brand: "", detail: "bandeja", price: 4.98 };
    const gemini = { name: "MILHO VERDE", brand: "", detail: "BDJ", price: 4.98 };
  assert.equal(compareVisionOfferSets([manual], [gemini]).criticalCount, 0);
  });

  it("compareVisionOfferSets tolerates brand placement and flyer abbreviations", () => {
    const expected = [
      { name: "Arroz Tipo 1", brand: "Exxtra", detail: "5kg", price: 17.98 },
      { name: "Abóbora Cabotiá", brand: "", detail: "kg", price: 4.98 },
    ];
    const actual = [
      { name: "ARROZ EXXTRA", brand: "EXXTRA", detail: "5KG TIPO 1", price: 17.98 },
      { name: "ABÓBORA CABOTHIA", brand: "", detail: "Kg", price: 4.98 },
    ];
    const result = compareVisionOfferSets(expected, actual);
    assert.equal(result.criticalCount, 0);
  });

  it("compareVisionOfferSets matches Felitá flyer wording from the daily audit", () => {
    const expected = [
      { name: "Achocolatado Chef", brand: "Felitá", detail: "400g", price: 5.99 },
      { name: "Café Tradicional", brand: "Felitá", detail: "500g", price: 16.9 },
      { name: "Saco de Lixo Rolo", brand: "Felitá", detail: "100L · 15 un", price: 4.99 },
      { name: "Saco de Lixo Rolo", brand: "Felitá", detail: "50L · 30 un", price: 4.99 },
    ];
    const actual = [
      { name: "ACHOCOLATADO EM PÓ", brand: "FELITÁ", detail: "400G", price: 5.99 },
      { name: "CAFÉ TORRADO E MOÍDO TRADICIONAL", brand: "FELITÁ", detail: "500G", price: 16.9 },
      { name: "SACO DE LIXO ROLO 100L COM 15UN OU 50L COM 30UN", brand: "FELITÁ", detail: "Unidade", price: 4.99 },
      { name: "ALGODÃO BOLA", brand: "FELITÁ", detail: "50G", price: 2.99 },
    ];
    const result = compareVisionOfferSets(expected, actual);
    assert.equal(result.missing.length, 0);
    assert.equal(result.criticalCount, 0);
    assert.deepEqual(result.extra.map((offer) => offer.name), ["ALGODÃO BOLA"]);
  });

  it("compareVisionOfferSets matches Forte Mix sabonete promo and mini salgado abbreviations", () => {
    const expected = [
      { name: "Sabonete", brand: "Lux", detail: "85g pack 6 un", category: "Higiene", price: 1.98 },
      { name: "Mini Salgado Congelado", brand: "Felitá", detail: "300g", price: 6.99 },
    ];
    const actual = [
      { name: "SABONETE 6UN LV+PG", brand: "Lux", detail: "85g", category: "Limpeza", price: 1.98 },
      { name: "MINI SALGADO CONG", brand: "Felitá Chef", detail: "300g", price: 6.99 },
    ];
    const result = compareVisionOfferSets(expected, actual);
    assert.equal(result.priceMismatches.length, 0);
    assert.equal(result.missing.length, 0);
    assert.equal(result.criticalCount, 0);
  });

  it("compareVisionOfferSets still rejects unrelated products and pack sizes", () => {
    const pairs = [
      [
        { name: "Leite em pó", brand: "Ninho", detail: "400g", price: 9.99 },
        { name: "LEITE CONDENSADO", brand: "NINHO", detail: "395G", price: 9.99 },
      ],
      [
        { name: "Refrigerante", brand: "Coca-Cola", detail: "2L", price: 8.99 },
        { name: "REFRIGERANTE COCA-COLA 1L", brand: "COCA-COLA", detail: "1L", price: 8.99 },
      ],
      [
        { name: "Mini Salgado Congelado", brand: "Felitá", detail: "300g", price: 6.99 },
        { name: "MINI PIZZA CONGELADA", brand: "FELITÁ", detail: "300g", price: 6.99 },
      ],
      [
        { name: "Sabonete", brand: "Lux", detail: "85g", price: 1.98 },
        { name: "SHAMPOO LV+PG", brand: "LUX", detail: "85G", price: 1.98 },
      ],
    ];
    for (const [expected, actual] of pairs) {
      const result = compareVisionOfferSets([expected], [actual]);
      assert.equal(result.missing.length, 1, expected.name);
      assert.equal(result.criticalCount, 1, expected.name);
    }
  });

  it("compareVisionOfferSets still matches CONG to a feminine frozen name", () => {
    const expected = [{ name: "Pizza Congelada", brand: "Sadia", detail: "460g", price: 12.9 }];
    const actual = [{ name: "PIZZA CONG", brand: "SADIA", detail: "460G", price: 12.9 }];
    assert.equal(compareVisionOfferSets(expected, actual).criticalCount, 0);
  });

  it("compareVisionOfferSets does not treat filler words as the same product", () => {
    const pairs = [
      [
        { name: "Achocolatado Chef", brand: "Felitá", detail: "400g", price: 5.99 },
        { name: "ACHOCOLATADO DIET", brand: "FELITÁ", detail: "400G", price: 5.99 },
      ],
      [
        { name: "Achocolatado Chef", brand: "Felitá", detail: "400g", price: 5.99 },
        { name: "ACHOCOLATADO EM PÓ DIET", brand: "FELITÁ", detail: "400G", price: 5.99 },
      ],
      [
        { name: "Leite em pó", brand: "Ninho", detail: "400g", price: 9.99 },
        { name: "LEITE CONDENSADO", brand: "NINHO", detail: "395G", price: 9.99 },
      ],
      [
        { name: "Sabão em pó", brand: "Omo", detail: "1kg", price: 12.9 },
        { name: "SABÃO LÍQUIDO", brand: "OMO", detail: "1L", price: 12.9 },
      ],
      [
        { name: "Refrigerante", brand: "Coca-Cola", detail: "2L", price: 8.99 },
        { name: "REFRIGERANTE COCA-COLA 1L", brand: "COCA-COLA", detail: "1L", price: 8.99 },
      ],
    ];
    for (const [expected, actual] of pairs) {
      const result = compareVisionOfferSets([expected], [actual]);
      assert.equal(result.missing.length, 1, expected.name);
    }
  });

  it("compareVisionOfferSets treats pack totals as matching unit prices", () => {
    const expected = [{ name: "Sabonete", brand: "Lux", detail: "85g pack 6 un", price: 1.98 }];
    const actual = [{ name: "SABONETE LUX", brand: "LUX", detail: "85G 6UN", price: 11.88 }];
    const result = compareVisionOfferSets(expected, actual);
    assert.equal(result.criticalCount, 0);
  });
});