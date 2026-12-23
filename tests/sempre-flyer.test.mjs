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

test("splits Sempre Vale names glued across a Limite por cliente boundary", () => {
  const text = [
    "21 a 23/12/2026",
    "CAFÉ",
    "CABOCLO",
    "500G",
    "19,",
    "90",
    "R$",
    "26 ,90",
    "AZEITE",
    "EXTRA",
    "VIRGEM POR.",
    "ANDORINHA",
    "500ML",
    "UN\tLimite por cliente",
    "ARROZ TIPO",
    "1 EMPÓRIO",
    "SÃO JOÃO",
    "5KG",
    "25,",
    "90",
    "HOT WHEELS",
    "CARROS",
    "19,",
    "99",
  ].join("\n");
  const offers = parseSempreValeFlyerText(text, 2026)[0].offers;
  assert.equal(offers.some((offer) => /AZEITE/i.test(offer.name) && /ARROZ/i.test(offer.name)), false);
  const azeite = offers.find((offer) => /AZEITE/i.test(offer.name));
  const arroz = offers.find((offer) => /ARROZ TIPO/i.test(offer.name));
  assert.ok(azeite, "azeite must be its own offer");
  assert.ok(arroz, "arroz must be its own offer");
  assert.doesNotMatch(azeite.name, /Limite por cliente|POR\.|\bUN\b/i);
  assert.doesNotMatch(arroz.name, /Limite por cliente/i);
  assert.equal(azeite.price, 25.9);
  assert.equal(arroz.price, 25.9);
});

test("splits Folha de Alumínio from Carvão when each product has its own price", () => {
  const text = [
    "21 a 23/12/2026",
    "ASSAD ALUM",
    "FACILITA&PRONTO",
    "4000ML OVAL",
    "7,",
    "99",
    "R$",
    "9 ,99",
    "7,99",
    "FOLHA DE",
    "ALUMÍNIO WYDA",
    "30CMX7,5M",
    "CARVÃO",
    "JACARÉ 2,5KG",
    "23,",
    "99",
    "R$",
    "26 ,90",
    "DESODORANTE",
    "DOVE 150ML",
    "17,",
    "90",
  ].join("\n");
  const offers = parseSempreValeFlyerText(text, 2026)[0].offers;
  assert.equal(offers.some((offer) => /FOLHA/i.test(offer.name) && /CARVÃO/i.test(offer.name)), false);
  const folha = offers.find((offer) => /FOLHA DE ALUM/i.test(offer.name));
  const carvao = offers.find((offer) => /CARVÃO JACARÉ/i.test(offer.name));
  assert.equal(folha?.price, 7.99);
  assert.equal(carvao?.price, 23.99);
  assert.equal(carvao?.oldPrice, 26.9);
});

test("keeps truncated Assad Alum wording from the Sempre Vale flyer", () => {
  const text = [
    "21 a 23/12/2026",
    "ASSAD ALUM",
    "FACILITA&PRONTO",
    "4000ML OVAL",
    "7,",
    "99",
    "R$",
    "9 ,99",
    "FILTRO DE PAPEL",
    "4,99",
  ].join("\n");
  const offer = parseSempreValeFlyerText(text, 2026)[0].offers.find((item) => /ASSAD ALUM/i.test(item.name));
  assert.ok(offer);
  assert.match(offer.name, /ASSAD ALUM/i);
  assert.doesNotMatch(offer.name, /Assadeira de Alum/i);
});

test("attaches a trailing Sempre Vale limit line to the previous product", () => {
  const text = [
    "21 a 23/12/2026",
    "PERNIL SUÍNO KG",
    "11,90",
    "Limite por cliente 10KG",
    "CONTRAFILE BOVINO KG",
    "39,90",
    "LAGARTO BOVINO KG",
    "29,90",
  ].join("\n");
  const offers = parseSempreValeFlyerText(text, 2026)[0].offers;
  const pernil = offers.find((offer) => /PERNIL/i.test(offer.name));
  const contra = offers.find((offer) => /CONTRAFILE/i.test(offer.name));
  assert.match(pernil?.note ?? "", /Limite de 10 kg/i);
  assert.doesNotMatch(contra?.name ?? "", /Limite/i);
  assert.equal(offers.some((offer) => /^Limite por cliente$/i.test(offer.name)), false);
});

test("strips Limite por cliente from a Sempre Vale product name", () => {
  const text = [
    "21 a 23/12/2026",
    "CONTRAFILE",
    "BOVINO C/ OSSO",
    "(BISTECÃO) KG Limite por cliente 10",
    "39,90",
    "LAGARTO BOVINO",
    "39,90",
  ].join("\n");
  const offer = parseSempreValeFlyerText(text, 2026)[0].offers.find((item) => /CONTRAFILE/i.test(item.name));
  assert.ok(offer);
  assert.doesNotMatch(offer.name, /Limite por cliente/i);
  assert.match(offer.note ?? "", /Limite/i);
});

function pdfItem(str, x, y, w = 20, h = 8) {
  return { str, x, y, w, h, page: 1 };
}

function hortifrutiCard(nameLines, x, top, oldPrice, salePrice) {
  const items = nameLines.map((line, index) => pdfItem(line, x, top - index * 8, 50, 8));
  const [oldMajor, oldMinor] = oldPrice.split(",");
  const [saleMajor, saleMinor] = salePrice.split(",");
  const priceTop = top - nameLines.length * 8 - 10;
  items.push(
    pdfItem("R", x + 18, priceTop, 3, 3),
    pdfItem("$", x + 21, priceTop, 3, 3),
    pdfItem(oldMajor, x + 22, priceTop - 8, 10, 10),
    pdfItem(",", x + 32, priceTop - 6, 3, 6),
    pdfItem(oldMinor, x + 35, priceTop - 6, 10, 8),
    pdfItem(saleMajor, x + 8, priceTop - 40, 16, 28),
    pdfItem(",", x + 24, priceTop - 36, 4, 10),
    pdfItem(saleMinor, x + 28, priceTop - 32, 12, 14),
  );
  return items;
}

test("splits Sempre Vale hortifruti cards that PDF text glued, using each card price", () => {
  const text = [
    "21 a 23/12/2026",
    "AMEIXA SECA",
    "S/CAROÇO CADA",
    "100G",
    "3,39",
    "R$",
    "3,99",
    "UVA PASSA",
    "PRETA S/S CADA",
    "100G",
    "TÂMARA C/",
    "CAROÇO",
    "BDJA 200G",
    "7,",
    "99",
    "R$",
    "9 ,98",
    "ABACAXI PÉROLA",
    "GRAÚDO UN.",
    "2,99",
    "R$",
    "3,69",
    "ALHO CADA",
    "100G GRANEL",
    "MELÃO",
    "AMARELO KG",
    "6,",
    "99",
    "R$",
    "7 ,99",
    "MAÇÃ FUJI",
    "10,98",
    "MANGA PALMER",
    "5,99",
    "PERNIL SUINO KG",
    "11,90",
    "PANCETA SUINA KG",
    "19,98",
  ].join("\n");
  const items = [
    ...hortifrutiCard(["AMEIXA SECA", "S/CAROÇO CADA", "100G"], 224, 617, "5,99", "4,99"),
    ...hortifrutiCard(["UVA PASSA", "PRETA S/S CADA", "100G"], 373, 614, "3,99", "3,39"),
    ...hortifrutiCard(["TÂMARA C/", "CAROÇO", "BDJA 200G"], 534, 616, "9,98", "7,99"),
    ...hortifrutiCard(["ABACAXI PÉROLA", "GRAÚDO UN."], 219, 791, "12,98", "10,98"),
    ...hortifrutiCard(["ALHO CADA", "100G GRANEL"], 96, 706, "3,69", "2,99"),
    ...hortifrutiCard(["MELÃO", "AMARELO KG"], 536, 793, "7,99", "6,99"),
  ];
  const offers = selectSempreCampaigns({
    flyerUrl: "https://semprevale.com.br/uploads/flyer.pdf",
    text,
    items,
    minOffers: 8,
    referenceYear: 2026,
  }).campaigns[0].offers;

  assert.equal(offers.some((offer) => /UVA PASSA/i.test(offer.name) && /TÂMARA/i.test(offer.name)), false);
  assert.equal(offers.some((offer) => /ALHO/i.test(offer.name) && /MELÃO/i.test(offer.name)), false);

  const uva = offers.find((offer) => /UVA PASSA/i.test(offer.name));
  const tamara = offers.find((offer) => /TÂMARA/i.test(offer.name));
  const alho = offers.find((offer) => /^ALHO/i.test(offer.name));
  const melao = offers.find((offer) => /MELÃO/i.test(offer.name));
  const ameixa = offers.find((offer) => /AMEIXA SECA/i.test(offer.name));
  const abacaxi = offers.find((offer) => /ABACAXI/i.test(offer.name));

  assert.equal(uva?.price, 3.39);
  assert.equal(uva?.oldPrice, 3.99);
  assert.equal(tamara?.price, 7.99);
  assert.equal(tamara?.oldPrice, 9.98);
  assert.equal(alho?.price, 2.99);
  assert.equal(alho?.oldPrice, 3.69);
  assert.equal(melao?.price, 6.99);
  assert.equal(melao?.oldPrice, 7.99);
  assert.equal(ameixa?.price, 4.99);
  assert.equal(ameixa?.oldPrice, 5.99);
  assert.equal(abacaxi?.price, 10.98);
  assert.equal(abacaxi?.oldPrice, 12.98);
});

test("keeps Sempre Vale slash-or product lines that the flyer prints as one offer", () => {
  const text = [
    "21 a 23/12/2026",
    "LEITE COND. PIRACANJUBA / ITALAC SEMIDESNATADO 395G",
    "6,49",
    "R$",
    "7,29",
    "MOLHO TOM SALSARETTI SAC 300G TRAD, MOLHO TOM QUERO SAC 240G TRAD",
    "1,79",
    "PALMITO ACAI EQUADOR 300G INTEIRO, PALMITO ACAI PIRIQUITO 300G INTEIRO",
    "22,99",
    "BOMBOM LACTA FAVORITOS 250,6G/ GAROTO SORT. 220G/ NESTLÉ ESPECIALIDADES 220G",
    "12,90",
    "PERNIL SUINO KG",
    "11,90",
    "PANCETA SUINA KG",
    "19,98",
    "AVE NATALINA KG",
    "9,99",
    "CAFE CABOCLO 500G",
    "19,90",
  ].join("\n");
  const offers = parseSempreValeFlyerText(text, 2026)[0].offers;
  assert.ok(offers.some((offer) => /PIRACANJUBA/i.test(offer.name) && /ITALAC/i.test(offer.name)));
  assert.ok(offers.some((offer) => /SALSARETTI/i.test(offer.name) && /QUERO/i.test(offer.name)));
  assert.ok(offers.some((offer) => /EQUADOR/i.test(offer.name) && /PIRIQUITO/i.test(offer.name)));
  assert.ok(offers.some((offer) => /LACTA/i.test(offer.name) && /GAROTO/i.test(offer.name)));
});
