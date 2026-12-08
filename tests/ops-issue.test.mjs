import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  buildOpsFailureReport,
  buildOpsRecoveryComment,
  planOpsIssueAction,
} from "../scripts/domain/ops-issue.mjs";

const report = {
  workflow: "Check site availability",
  runUrl: "https://github.com/wendreof/feira-boa/actions/runs/1",
  commit: "abcdef0",
  time: "2026-12-08T12:00:00.000Z",
};

describe("planOpsIssueAction", () => {
  it("comments on an open issue with the same title", () => {
    const plan = planOpsIssueAction({
      mode: "fail",
      title: "[ops] Site health check failed",
      issues: [
        { number: 172, title: "[ops] Site health check failed" },
        { number: 9, title: "[ops] Site health check failed", pull_request: {} },
      ],
      report,
    });

    assert.equal(plan.kind, "comment");
    assert.equal(plan.number, 172);
    assert.match(plan.body, /Run: https:\/\/github.com\/wendreof\/feira-boa\/actions\/runs\/1/);
    assert.match(plan.body, /`abcdef0`/);
  });

  it("creates an issue when none is open", () => {
    const plan = planOpsIssueAction({
      mode: "fail",
      title: "[ops] Price alert job failed",
      issues: [{ number: 3, title: "something else" }],
      report,
    });

    assert.equal(plan.kind, "create");
    assert.equal(plan.title, "[ops] Price alert job failed");
    assert.match(plan.body, /Check site availability/);
  });

  it("closes the matching open issue after a successful run", () => {
    const plan = planOpsIssueAction({
      mode: "resolve",
      title: "[ops] Gemini daily offer audit failed",
      issues: [
        { number: 142, title: "[ops] Gemini daily offer audit failed" },
        { number: 8, title: "[ops] Gemini daily offer audit failed", pull_request: {} },
      ],
      report,
    });

    assert.equal(plan.kind, "close");
    assert.equal(plan.number, 142);
    assert.match(plan.comment, /passed again/);
    assert.match(plan.comment, /actions\/runs\/1/);
  });

  it("does nothing when the recovered check has no open issue", () => {
    const plan = planOpsIssueAction({
      mode: "resolve",
      title: "[ops] Price alert job failed",
      issues: [{ number: 1, title: "[ops] Site health check failed" }],
      report,
    });

    assert.deepEqual(plan, { kind: "noop" });
  });
});

describe("ops issue report text", () => {
  it("keeps the failure report the workflows already post", () => {
    const body = buildOpsFailureReport(report);
    assert.match(body, /An automated Feira Boa check failed\./);
    assert.match(body, /Repeated failures add a comment/);
  });

  it("says the check passed when closing", () => {
    const comment = buildOpsRecoveryComment(report);
    assert.match(comment, /This check passed again\./);
    assert.match(comment, /Closing this ops issue/);
  });
});

describe("ops workflows resolve the issue they open", () => {
  const workflows = [
    [".github/workflows/check-site-health.yml", "[ops] Site health check failed", "steps.health.outcome == 'success'"],
    [".github/workflows/send-price-alerts.yml", "[ops] Price alert job failed", "steps.alerts.outcome == 'success'"],
    [".github/workflows/gemini-daily-audit.yml", "[ops] Gemini daily offer audit failed", "steps.audit.outcome == 'success'"],
    [".github/workflows/send-catalog-push.yml", "[ops] Catalog push job failed", "steps.catalog.outcome == 'success'"],
    [".github/workflows/telegram-link-sync.yml", "[ops] Telegram link sync failed", "steps.links.outcome == 'success'"],
    [".github/workflows/monitor-offers.yml", "[ops] Source monitor failed", "steps.monitor.outcome == 'success'"],
  ];

  for (const [file, title, condition] of workflows) {
    it(`${file} closes ${title} after the check succeeds`, () => {
      const source = readFileSync(file, "utf8");
      assert.ok(source.includes(condition), condition);
      assert.ok(source.includes(`github-issue.mjs --resolve "${title}"`), title);
    });
  }
});
