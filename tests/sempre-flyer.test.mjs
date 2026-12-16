import assert from "node:assert/strict";
import test from "node:test";
import { parseSempreValeFlyerText } from "../scripts/domain/sempre-flyer.mjs";

test("parses Sempre Vale validity and prices from flyer text", () => {
  const text = [
    "Jornal de Ofertas",
    "São João da Boa Vista",
    "10 a 13/12/2026",
    "Laranja Pera Grauda kg R$ 5,99 R$ 1,99",
    "Batata Monalisa kg R$ 4,99",
  ].join("\n");

  const campaigns = parseSempreValeFlyerText(text);
  assert.equal(campaigns.length, 1);
  assert.equal(campaigns[0].from, "2026-12-10");
  assert.equal(campaigns[0].to, "2026-12-13");
  assert.equal(campaigns[0].offers[0].name, "Laranja Pera Grauda");
  assert.equal(campaigns[0].offers[0].detail, "kg");
  assert.equal(campaigns[0].offers[0].price, 1.99);
  assert.equal(campaigns[0].offers[0].oldPrice, 5.99);
  assert.equal(campaigns[0].offers[1].name, "Batata Monalisa");
  assert.equal(campaigns[0].offers[1].price, 4.99);
  assert.equal(campaigns[0].offers[1].oldPrice, undefined);
});

test("returns no Sempre Vale campaigns when flyer text has no validity", () => {
  assert.deepEqual(parseSempreValeFlyerText("Laranja Pera kg R$ 1,99"), []);
});

test("parses a yearless day range using the reference year", () => {
  const campaigns = parseSempreValeFlyerText("Ofertas válidas de 10 a 13/12\nLeite Integral 1L R$ 4,79", 2026);
  assert.equal(campaigns[0].from, "2026-12-10");
  assert.equal(campaigns[0].to, "2026-12-13");
  assert.equal(campaigns[0].offers[0].price, 4.79);
});
