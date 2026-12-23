import assert from "node:assert/strict";
import test from "node:test";
import { repairSpassoCampaignOffers } from "../scripts/domain/spasso-offer-names.mjs";

test("completes truncated Ovos Sabor Ovo from the sibling flyer line and drops the duplicate", () => {
  const campaigns = repairSpassoCampaignOffers([
    {
      from: "2026-12-21",
      to: "2026-12-26",
      offers: [
        {
          name: "Ovos Grandes Brancos",
          brand: "Sabor Ovo",
          detail: "Com 20 Unidades",
          price: 11.98,
        },
        {
          name: "Ovos Sabor Ovo",
          brand: "Sabor Ovo",
          detail: "20 unidades",
          price: 11.98,
        },
        {
          name: "Peito de Frango",
          brand: "",
          detail: "Kg",
          price: 13.9,
        },
        {
          name: "Peito de Frango com Osso e Pele",
          brand: "",
          detail: "Kg",
          price: 13.9,
        },
      ],
    },
  ]);
  const names = campaigns[0].offers.map((offer) => offer.name);
  assert.equal(names.filter((name) => /ovos/i.test(name)).length, 1);
  assert.match(names.find((name) => /ovos/i.test(name)), /Grandes Brancos/i);
  assert.equal(names.includes("Peito de Frango"), true);
  assert.equal(names.includes("Peito de Frango com Osso e Pele"), true);
});

test("does not invent Grandes Brancos when the flyer sibling is missing", () => {
  const campaigns = repairSpassoCampaignOffers([
    {
      from: "2026-12-21",
      to: "2026-12-26",
      offers: [{ name: "Ovos Sabor Ovo", brand: "Sabor Ovo", detail: "20 unidades", price: 11.98 }],
    },
  ]);
  assert.equal(campaigns[0].offers[0].name, "Ovos Sabor Ovo");
});
