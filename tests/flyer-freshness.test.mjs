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
