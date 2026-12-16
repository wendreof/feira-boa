import assert from "node:assert/strict";
import test from "node:test";
import { flyerFreshnessProblems } from "../scripts/domain/flyer-freshness.mjs";

const TODAY = "2026-12-12";

test("a flyer that covers today is fresh", () => {
  const problems = flyerFreshnessProblems("bigbom", {
    store: { to: "2026-12-13" },
    offers: [{ validFrom: "2026-12-11", validTo: "2026-12-13" }],
  }, TODAY);
  assert.deepEqual(problems, []);
});

test("an expired validTo fails that store", () => {
  const problems = flyerFreshnessProblems("sempre", {
    store: { to: "2026-12-09" },
    offers: [{ validFrom: "2026-12-07", validTo: "2026-12-09" }],
  }, TODAY);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /no offers valid on 2026-12-12/);
});

test("zero offers fails that store", () => {
  const problems = flyerFreshnessProblems("spasso", { store: { to: "2026-12-13" }, offers: [] }, TODAY);
  assert.match(problems[0], /spasso: no offers valid/);
});

test("a flyer read today whose printed window already ended is fresh", () => {
  const problems = flyerFreshnessProblems("corso", {
    fetchedAt: "2026-12-12T15:00:00.000Z",
    store: { to: "2026-12-12" },
    offers: [{ validFrom: "2026-12-11", validTo: "2026-12-12" }],
  }, TODAY);
  assert.deepEqual(problems, []);
});

test("an empty catalog read today is fresh", () => {
  const problems = flyerFreshnessProblems("spani", {
    fetchedAt: "2026-12-12T15:00:00.000Z",
    status: "no_active_offers",
    store: { to: "2026-12-14" },
    offers: [],
  }, TODAY);
  assert.deepEqual(problems, []);
});
