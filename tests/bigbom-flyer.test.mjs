import assert from "node:assert/strict";
import test from "node:test";
import { flyerUrlFromBigBomHtml, selectBigBomFlyerUrl } from "../scripts/adapters/bigbom.mjs";

test("prefers the current month Big Ofertas PDF over other homepage flyers", () => {
  const selected = selectBigBomFlyerUrl([
    "https://bigbom.com.br/wp-content/uploads/2026/12/Ofertas-Saudaveis.pdf",
    "https://bigbom.com.br/wp-content/uploads/2026/11/Cestas-de-Natal.pdf",
    "https://bigbom.com.br/wp-content/uploads/2026/07/Big-Ofertas.pdf",
    "https://bigbom.com.br/wp-content/uploads/2026/12/Big-Ofertas.pdf",
  ]);
  assert.equal(selected, "https://bigbom.com.br/wp-content/uploads/2026/12/Big-Ofertas.pdf");
});

test("empty homepage does not invent a Big Bom flyer url", () => {
  assert.equal(flyerUrlFromBigBomHtml("<html></html>"), null);
});
