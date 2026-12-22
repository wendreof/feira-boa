import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  caseProblems,
  collectChangedPaths,
  loadEvalCases,
  pathTriggersAgentEvals,
  runAgentEvals,
  shouldRunAgentEvals,
  summarizeAgentEvals,
} from "../scripts/ci/run-agent-evals.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sha = "a".repeat(40);

function validCase(overrides = {}) {
  return {
    name: "bugfix-keeps-the-new-test",
    source: "CLAUDE.md verifying section",
    from: sha,
    prompt: "The new test disappeared in the fix.",
    may_change: ["src", "tests"],
    checks: [{ name: "tests pass", run: "npm test" }],
    ...overrides,
  };
}

describe("pathTriggersAgentEvals", () => {
  it("watches instruction files and evals only", () => {
    assert.equal(pathTriggersAgentEvals("CLAUDE.md"), true);
    assert.equal(pathTriggersAgentEvals(".agents/skills/offer-ingestion/SKILL.md"), true);
    assert.equal(pathTriggersAgentEvals(".cursor/rules/caveman-ultra.mdc"), true);
    assert.equal(pathTriggersAgentEvals("evals/README.md"), true);
    assert.equal(pathTriggersAgentEvals("AGENT.md"), false);
    assert.equal(pathTriggersAgentEvals("docs/CLAUDE.md"), false);
    assert.equal(pathTriggersAgentEvals("src/account-ui/app.js"), false);
  });
});

describe("shouldRunAgentEvals", () => {
  it("runs on schedule, locally, and when history is missing", () => {
    assert.equal(shouldRunAgentEvals({ eventName: "schedule", changedPaths: [] }), true);
    assert.equal(shouldRunAgentEvals({ eventName: "local", changedPaths: [] }), true);
    assert.equal(
      shouldRunAgentEvals({ eventName: "push", changedPaths: [], historyMissing: true }),
      true,
    );
  });

  it("skips pull requests that do not touch the watched paths", () => {
    assert.equal(
      shouldRunAgentEvals({ eventName: "pull_request", changedPaths: ["src/foo.js", "AGENT.md"] }),
      false,
    );
    assert.equal(
      shouldRunAgentEvals({
        eventName: "pull_request",
        changedPaths: ["README.md", "CLAUDE.md"],
      }),
      true,
    );
  });

  it("ignores unknown events", () => {
    assert.equal(shouldRunAgentEvals({ eventName: "workflow_dispatch", changedPaths: ["CLAUDE.md"] }), false);
  });
});

describe("caseProblems", () => {
  it("accepts a real case shape", () => {
    assert.deepEqual(caseProblems(validCase()), []);
  });

  it("rejects placeholders, model calls, and network checks", () => {
    assert.ok(caseProblems(validCase({ from: "<sha before a real historical bugfix>" })).length > 0);
    assert.ok(caseProblems(validCase({ prompt: "<the original bug report, pasted>" })).length > 0);
    assert.ok(caseProblems(validCase({ checks: [{ name: "replay", run: "claude -p --bare" }] })).length > 0);
    assert.ok(
      caseProblems(validCase({ checks: [{ name: "fetch", run: "curl https://example.com" }] })).some((problem) =>
        problem.includes("offline"),
      ),
    );
  });
});

describe("summarizeAgentEvals", () => {
  it("exits 0 when the diff is unrelated or there are no cases", () => {
    assert.equal(
      summarizeAgentEvals({
        eventName: "pull_request",
        changedPaths: ["package.json"],
        cases: [],
      }).exitCode,
      0,
    );
    const empty = summarizeAgentEvals({ eventName: "schedule", changedPaths: [], cases: [] });
    assert.equal(empty.exitCode, 0);
    assert.match(empty.message, /0 runnable cases/);
  });

  it("fails a placeholder case and a sha missing from the clone", () => {
    const invalid = summarizeAgentEvals({
      eventName: "schedule",
      changedPaths: [],
      cases: [validCase({ from: "not-a-sha" })],
    });
    assert.equal(invalid.exitCode, 1);

    const missing = summarizeAgentEvals({
      eventName: "schedule",
      changedPaths: [],
      cases: [validCase()],
      commitExists: () => false,
    });
    assert.equal(missing.exitCode, 1);
    assert.match(missing.message, /not in this clone/);
  });

  it("accepts a case whose sha is in the clone without running checks", () => {
    const result = summarizeAgentEvals({
      eventName: "push",
      changedPaths: ["evals/example.json"],
      cases: [validCase()],
      commitExists: () => true,
    });
    assert.equal(result.exitCode, 0);
    assert.match(result.message, /model replay not run/);
  });
});

describe("collectChangedPaths", () => {
  it("does not call git for a local or scheduled run", () => {
    const execFile = () => {
      throw new Error("git should not run");
    };
    assert.equal(collectChangedPaths({ GITHUB_EVENT_NAME: "local" }, execFile).eventName, "local");
    assert.equal(collectChangedPaths({ GITHUB_EVENT_NAME: "schedule" }, execFile).historyMissing, false);
  });

  it("reads a pull request diff and treats a zero push sha as missing history", () => {
    const calls = [];
    const execFile = (cmd, args) => {
      calls.push([cmd, args]);
      return "CLAUDE.md\nsrc/foo.js\n";
    };
    const diff = collectChangedPaths(
      {
        GITHUB_EVENT_NAME: "pull_request",
        AGENT_EVAL_BASE_SHA: "b".repeat(40),
        AGENT_EVAL_HEAD_SHA: "c".repeat(40),
      },
      execFile,
    );
    assert.deepEqual(diff.changedPaths, ["CLAUDE.md", "src/foo.js"]);
    assert.equal(calls[0][1][0], "diff");

    const missing = collectChangedPaths(
      { GITHUB_EVENT_NAME: "push", AGENT_EVAL_BEFORE: "0".repeat(40), GITHUB_SHA: sha },
      execFile,
    );
    assert.equal(missing.historyMissing, true);
  });
});

describe("loadEvalCases", () => {
  it("returns no cases when the directory or json files are absent", () => {
    const missing = Object.assign(new Error("no dir"), { code: "ENOENT" });
    assert.deepEqual(
      loadEvalCases("evals", {
        readdirSync: () => {
          throw missing;
        },
        readFileSync: () => "",
      }),
      [],
    );
    assert.deepEqual(
      loadEvalCases("evals", {
        readdirSync: () => ["README.md"],
        readFileSync: () => {
          throw new Error("should not read markdown");
        },
      }),
      [],
    );
  });

  it("loads json cases in name order", () => {
    const files = {
      "b.json": JSON.stringify(validCase({ name: "b" })),
      "a.json": JSON.stringify(validCase({ name: "a" })),
    };
    const cases = loadEvalCases("evals", {
      readdirSync: () => Object.keys(files),
      readFileSync: (file) => files[file.split(/[/\\]/).pop()],
    });
    assert.deepEqual(
      cases.map((entry) => entry.name),
      ["a", "b"],
    );
  });
});

describe("runAgentEvals", () => {
  it("exits 0 for the checked-in set with zero json cases", () => {
    const result = runAgentEvals({
      env: { GITHUB_EVENT_NAME: "local" },
      execFile: () => {
        throw new Error("git should not run");
      },
    });
    assert.equal(result.exitCode, 0);
    assert.match(result.message, /0 runnable cases/);
  });

  it("exits 0 on an unrelated pull request", () => {
    let loaded = false;
    const result = runAgentEvals({
      env: {
        GITHUB_EVENT_NAME: "pull_request",
        AGENT_EVAL_BASE_SHA: "b".repeat(40),
        AGENT_EVAL_HEAD_SHA: "c".repeat(40),
      },
      execFile: () => "README.md\n",
      loadCases: () => {
        loaded = true;
        return [validCase({ from: "nope" })];
      },
    });
    assert.equal(loaded, true);
    assert.equal(result.exitCode, 0);
    assert.match(result.message, /^skip:/);
  });

  it("reports invalid json", () => {
    const result = runAgentEvals({
      env: { GITHUB_EVENT_NAME: "schedule" },
      execFile: () => {
        throw new Error("git should not run");
      },
      loadCases: () => {
        throw new SyntaxError("bad json");
      },
    });
    assert.equal(result.exitCode, 1);
    assert.match(result.message, /bad json/);
  });
});

describe("agent-evals workflow", () => {
  it("always starts the job and stays offline", () => {
    const text = readFileSync(join(repoRoot, ".github", "workflows", "agent-evals.yml"), "utf8");
    assert.match(text, /schedule:/);
    assert.match(text, /cron: "0 12 \* \* 1"/);
    assert.match(text, /pull_request:/);
    assert.match(text, /branches: \[main, develop\]/);
    assert.match(text, /fetch-depth: 0/);
    assert.match(text, /node scripts\/ci\/run-agent-evals\.mjs/);
    assert.match(text, /AGENT_EVAL_BASE_SHA:/);
    assert.doesNotMatch(text, /--bare/);
    assert.doesNotMatch(text, /ANTHROPIC/);
    assert.doesNotMatch(text, /claude/);
    assert.doesNotMatch(text, /paths:/);
  });
});
