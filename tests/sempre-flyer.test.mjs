import assert from "node:assert/strict";
import test from "node:test";
import { parseSempreValeFlyerText, selectSempreCampaigns, semprePageValidity, sempreUnreadableWindow } from "../scripts/domain/sempre-flyer.mjs";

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

test("uses the city card date when the flyer image has prices and no date", () => {
  const html = `
    <strong>Araraquara - SP</strong><p>01 a 02/12/2026</p>
    <strong>São João da Boa Vista - SP</strong><p>14 a 16/12/2026</p>
  `;
  const selected = selectSempreCampaigns({
    flyerUrl: "https://semprevale.com.br/storage/NEW",
    cache: { flyerUrl: "https://semprevale.com.br/storage/OLD", campaigns: [] },
    text: "Laranja Pera kg R$ 1,99\n".repeat(8),
    pageValidity: semprePageValidity(html),
    minOffers: 8,
  });
  assert.equal(selected.campaigns[0].from, "2026-12-14");
  assert.equal(selected.campaigns[0].to, "2026-12-16");
  assert.equal(selected.campaigns[0].offers.length, 8);
});

test("keeps the city card window when the flyer image cannot be priced", () => {
  assert.deepEqual(sempreUnreadableWindow("14 a 16/12/2026", 2026), {
    from: "2026-12-14",
    to: "2026-12-16",
  });
  assert.equal(sempreUnreadableWindow(""), null);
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

test("parses a Sempre Vale PDF whose names and prices sit on separate lines", () => {
  const text = [
    "21 a 23/12/2026",
    "TULIPA FRANGO",
    "AD'ORO 1KG",
    "SOLTINHOS",
    "25,90",
    "LOMBO SUINO",
    "C/OSSO CONG KG",
    "17,",
    "98",
    "R$",
    "23 ,90",
    "PERNIL SUÍNO",
    "C/ OSSO",
    "CONG.",
    "PURURUCA KG",
    "11,90",
    "PANCETA SUÍNA",
    "CONGELADA KG",
    "GRANEL",
    "19,98",
    "AVE NATALINA",
    "TEMPERADA",
    "MILLENIUM KG",
    "9,99",
    "AVE FIESTA",
    "SEARA TEMP.",
    "KG",
    "19,90",
    "CERVEJA LAGER",
    "AMSTEL 350ML",
    "UN",
    "2,99",
    "REFRIGERANTE",
    "COCA COLA",
    "2L",
    "UN",
    "8,99",
    "Validade de 21/12/2026 até 23/12/2026",
  ].join("\n");

  const campaigns = parseSempreValeFlyerText(text, 2026);
  assert.equal(campaigns.length, 1);
  assert.equal(campaigns[0].from, "2026-12-21");
  assert.equal(campaigns[0].to, "2026-12-23");
  assert.ok(campaigns[0].offers.length >= 8);
  assert.equal(campaigns[0].offers[0].name.includes("TULIPA FRANGO"), true);
  assert.equal(campaigns[0].offers[0].price, 25.9);
  const lombo = campaigns[0].offers.find((offer) => /LOMBO SUINO/i.test(offer.name));
  assert.equal(lombo?.price, 17.98);
  assert.equal(lombo?.oldPrice, 23.9);
});

test("does not turn a Sempre Vale old-price column into a new product", () => {
  const text = [
    "21 a 23/12/2026",
    "CONTRAFILE BOVINO",
    "ESTRELA / MULT BEEF",
    "PEÇA A VACUO KG",
    "54,",
    "90",
    "R$",
    "64 ,90\tCONTRAFILE",
    "BOVINO C/ OSSO",
    "(BISTECÃO) KG",
    "39,90",
    "PERNIL SUÍNO KG",
    "11,90",
    "PANCETA SUÍNA KG",
    "19,98",
    "AVE NATALINA KG",
    "9,99",
    "AVE FIESTA KG",
    "19,90",
    "CERVEJA LAGER UN",
    "2,99",
    "COCA COLA 2L",
    "8,99",
    "-- 1 of 2 --",
    "21 a 23 de DEZ.",
    "R$",
    "11,98",
    "MAIONESE HELLMANN’S 500G",
    "8,99",
  ].join("\n");
  const offers = parseSempreValeFlyerText(text, 2026)[0].offers;
  assert.equal(offers.some((offer) => offer.name === "CONTRAFILE" && offer.price === 64.9), false);
  const contra = offers.find((offer) => /CONTRAFILE BOVINO ESTRELA/i.test(offer.name));
  assert.equal(contra?.price, 54.9);
  assert.equal(contra?.oldPrice, 64.9);
  assert.equal(offers.some((offer) => /1 of 2/i.test(offer.name)), false);
  assert.equal(offers.find((offer) => /MAIONESE/i.test(offer.name))?.price, 8.99);
});
