import assert from "node:assert/strict";
import test from "node:test";
import { ingestHasDeadFlyer, snapshotDisposition } from "../scripts/domain/ingest-result.mjs";
import { FlyerHttpError, flyerHttpStatus } from "../scripts/adapters/flyer-http.mjs";

test("a non-200 flyer status fails the ingest run", () => {
  assert.equal(ingestHasDeadFlyer([{ httpStatus: null }, { httpStatus: 200 }]), false);
  assert.equal(ingestHasDeadFlyer([{ httpStatus: 404 }]), true);
});

test("an empty live catalog replaces the previous snapshot", () => {
  assert.equal(snapshotDisposition({ offerCount: 0, status: "no_active_offers", hasExisting: true, valid: false }), "replace_empty");
  assert.equal(snapshotDisposition({ offerCount: 0, status: "unreadable", hasExisting: true, valid: false }), "replace_empty");
  assert.equal(snapshotDisposition({ offerCount: 12, status: "ok", hasExisting: true, valid: true }), "update");
  assert.equal(snapshotDisposition({ offerCount: 4, status: "ok", hasExisting: true, valid: false }), "invalid");
  assert.equal(snapshotDisposition({ offerCount: 0, status: "ok", hasExisting: true, valid: false }), "retain");
});

test("FlyerHttpError keeps the HTTP status for the store", () => {
  const error = new FlyerHttpError("bigbom", "https://example.com/flyer.pdf", 404);
  assert.equal(flyerHttpStatus(error), 404);
  assert.equal(flyerHttpStatus(new Error("parse failed")), null);
});
