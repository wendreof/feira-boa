import assert from "node:assert/strict";
import test from "node:test";
import { flyerUrlFromBigBomHtml, parseBigBomFlyerText, selectBigBomFlyerUrl } from "../scripts/adapters/bigbom.mjs";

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

const DECEMBER_FLYER_SNIPPET = `
DESTAQUES
OFERTAS VÁLIDAS DE 22 A 27 DE DEZEMBRO DE 2026
Feito com amor
e carinho
COXINHAS
DAS ASAS
de Frango
kg
R$ 13,99
Carvão
BIG BRASA
2,5kg
R$ 19,98
-- 1 of 5 --
COMBOS
Iogurte
DANONE
Natural
NESTA OFERTA
A UNID. SAI POR
R$
3,34
POR
R$
10
LEVE
3
160g
R$ 4,39
Hambúrguer
MATURATTA
NESTA OFERTA
A UNID. SAI POR
R$
4,99
PAGUE
2
LEVE
3
180g
R$ 7,48
-- 2 of 5 --
OFERTAS
Salame
NOBRE
Fatias a cada
100g
R$ 7,49
-- 3 of 5 --
Clique aqui e
entre no grupo
Participe do nosso
GRUPO DE OFERTAS
e receba tudo direto no seu WhatsApp!
Farofa
KININO
Mandioca
400g
R$ 5,89
`;

test("keeps combo promotions on the combo product, not on Carvão", () => {
  const offers = parseBigBomFlyerText(DECEMBER_FLYER_SNIPPET, "https://bigbom.com.br/wp-content/uploads/2026/12/Big-Ofertas.pdf", 2026).offers;
  const carvao = offers.find((offer) => /carv[aã]o/i.test(offer.name));
  assert.ok(carvao, "Carvão Big Brasa must stay on the flyer");
  assert.equal(carvao.note, "");
  assert.doesNotMatch(carvao.note, /POR R\$ 10|LEVE 3|160g/i);

  const yogurt = offers.find((offer) => /iogurte/i.test(offer.name) && /danone/i.test(offer.name));
  assert.ok(yogurt, "combo yogurt must be published as its own offer");
  assert.match(yogurt.detail, /160g/i);
  assert.match(`${yogurt.note} ${yogurt.name}`, /leve 3|por r\$ 10/i);
  assert.doesNotMatch(yogurt.name, /NESTA OFERTA|SAI POR/i);

  const burger = offers.find((offer) => /hamb[uú]rguer/i.test(offer.name));
  assert.ok(burger, "combo burger must be published as its own offer");
  assert.match(`${burger.note}`, /pague 2|leve 3/i);
  assert.match(burger.detail, /180g/i);
});

test("strips flyer CTA and slogan from Big Bom product names", () => {
  const offers = parseBigBomFlyerText(DECEMBER_FLYER_SNIPPET, "https://bigbom.com.br/wp-content/uploads/2026/12/Big-Ofertas.pdf", 2026).offers;
  const coxinha = offers.find((offer) => /coxinha/i.test(offer.name));
  assert.ok(coxinha);
  assert.doesNotMatch(coxinha.name, /feito com amor|carinho/i);
  assert.match(coxinha.name, /Coxinhas das Asas de Frango/i);

  const farofa = offers.find((offer) => /farofa/i.test(offer.name));
  assert.ok(farofa);
  assert.doesNotMatch(farofa.name, /clique aqui|whatsapp|grupo de ofertas/i);
  assert.match(farofa.name, /Farofa Kinino Mandioca/i);
});
