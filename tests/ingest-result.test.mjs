import assert from "node:assert/strict";
import test from "node:test";
import { ingestHasDeadFlyer } from "../scripts/domain/ingest-result.mjs";
import { FlyerHttpError, flyerHttpStatus } from "../scripts/adapters/flyer-http.mjs";

test("a non-200 flyer status fails the ingest run", () => {
  assert.equal(ingestHasDeadFlyer([{ httpStatus: null }, { httpStatus: 200 }]), false);
  assert.equal(ingestHasDeadFlyer([{ httpStatus: 404 }]), true);
});

test("FlyerHttpError keeps the HTTP status for the store", () => {
  const error = new FlyerHttpError("bigbom", "https://example.com/flyer.pdf", 404);
  assert.equal(flyerHttpStatus(error), 404);
  assert.equal(flyerHttpStatus(new Error("parse failed")), null);
});
