import assert from "node:assert/strict";
import test from "node:test";
import { normalizeOfferPresentation } from "../scripts/domain/presentation.mjs";
import { presentationViolations } from "../scripts/offer-name-guard.mjs";

function present(name, extra = {}) {
  return normalizeOfferPresentation({
    name,
    brand: "",
    detail: extra.detail ?? "Unidade",
    note: extra.note ?? "",
  });
}

test("strips WhatsApp group CTA and keeps the product that follows", () => {
  const offer = present(
    "Clique Aqui e Entre no Grupo Participe do Nosso Grupo de Ofertas e Receba Tudo Direto no Seu Whatsapp! Farofa Kinino Mandioca",
    { detail: "400g" },
  );
  assert.equal(offer.name, "Farofa Kinino Mandioca");
  assert.equal(offer.detail, "400g");
});

test("drops a name that is only WhatsApp group CTA", () => {
  const offer = present("Clique Aqui e Entre no Grupo Participe do Nosso Grupo de Ofertas e Receba");
  assert.equal(offer.name, "");
});

test("strips the Big Bom affection slogan and keeps the chicken cuts", () => {
  const offer = present("Feito com Amor e Carinho Coxinhas das Asas de Frango", { detail: "kg" });
  assert.equal(offer.name, "Coxinhas das Asas de Frango");
});

test("decodes entities and unglues Facilita&pronto without inventing Assadeira", () => {
  const offer = present("Assad Alum Facilita&pronto Oval", { detail: "4000ml" });
  assert.equal(offer.name, "Assad Alum Facilita & Pronto Oval");
  assert.doesNotMatch(offer.name, /Assadeira/i);

  const encoded = present("Assad Alum Facilita&amp;Pronto Oval", { detail: "4000ml" });
  assert.equal(encoded.name, "Assad Alum Facilita & Pronto Oval");
});

test("does not publish two glued products as one name", () => {
  const offer = present(
    "Azeite Extra Virgem por. Andorinha 500ml un Limite por Cliente Arroz Tipo 1 Empório São João 5kg",
  );
  assert.doesNotMatch(offer.name, /Arroz/i);
  assert.doesNotMatch(offer.name, /Limite por Cliente/i);
  assert.doesNotMatch(offer.name, /\bpor\./i);
  assert.match(offer.name, /Azeite Extra Virgem/i);
  assert.match(offer.name, /Andorinha/i);
});

test("moves Limite por Cliente out of the product name", () => {
  const offer = present("Contrafile Bovino c/ Osso (bistecão) kg Limite por Cliente 10", { detail: "Unidade" });
  assert.equal(offer.name, "Contrafile Bovino c/ Osso (bistecão)");
  assert.match(offer.note, /Limite de 10/i);
  assert.doesNotMatch(offer.name, /Limite/i);
});

test("keeps a single catalog flavor name and a brand-only egg name", () => {
  const lip = present("Hidratante Labial Nivea Bridgerton Biscoito de Baunilha", { detail: "4,8g" });
  assert.equal(lip.name, "Hidratante Labial Nivea Bridgerton Biscoito de Baunilha");
  const eggs = present("Ovos Sabor Ovo", { detail: "20 unidades" });
  assert.equal(eggs.name, "Ovos Sabor Ovo");
});

test("cleaned CTA, slogan, limit and glued names pass the presentation guard", () => {
  const dirty = [
    "Clique Aqui e Entre no Grupo Participe do Nosso Grupo de Ofertas e Receba Tudo Direto no Seu Whatsapp! Farofa Kinino Mandioca",
    "Feito com Amor e Carinho Coxinhas das Asas de Frango",
    "Assad Alum Facilita&pronto Oval",
    "Azeite Extra Virgem por. Andorinha 500ml un Limite por Cliente Arroz Tipo 1 Empório São João 5kg",
    "Contrafile Bovino c/ Osso (bistecão) kg Limite por Cliente 10",
  ];
  for (const name of dirty) {
    const cleaned = present(name);
    if (!cleaned.name) continue;
    assert.deepEqual(presentationViolations(cleaned), [], cleaned.name);
  }
});
