import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export const WATCHED_ROOT_FILES = ["CLAUDE.md"];
export const WATCHED_PREFIXES = [".agents/skills/", ".cursor/rules/", "evals/"];

const SHA40 = /^[0-9a-f]{40}$/;
const ZERO_SHA = /^0+$/;

/**
 * @param {string} filePath
 */
export function pathTriggersAgentEvals(filePath) {
  const normalized = String(filePath).replaceAll("\\", "/").replace(/^\.\//, "");
  if (WATCHED_ROOT_FILES.includes(normalized)) return true;
  return WATCHED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/**
 * @param {string} diffText
 */
export function parseChangedPaths(diffText) {
  return String(diffText)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * @param {{ eventName?: string; changedPaths?: string[]; historyMissing?: boolean }} input
 */
export function shouldRunAgentEvals({ eventName, changedPaths, historyMissing = false }) {
  if (eventName === "schedule" || eventName === "local" || historyMissing) return true;
  if (eventName !== "pull_request" && eventName !== "push") return false;
  return (changedPaths ?? []).some(pathTriggersAgentEvals);
}

/**
 * @param {unknown} entry
 */
export function caseProblems(entry) {
  const problems = [];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    return ["case must be a JSON object"];
  }
  const record = /** @type {Record<string, unknown>} */ (entry);

  if (typeof record.name !== "string" || record.name.trim() === "") {
    problems.push("missing name");
  } else if (/<[^>]+>/.test(record.name)) {
    problems.push("name still has a placeholder");
  }

  if (typeof record.source !== "string" || record.source.trim() === "") {
    problems.push("missing source");
  }

  if (typeof record.from !== "string" || !SHA40.test(record.from)) {
    problems.push("from must be a 40-character git sha from a real bugfix");
  }

  if (typeof record.prompt !== "string" || record.prompt.trim() === "") {
    problems.push("missing prompt");
  } else if (/^<[^>]+>$/.test(record.prompt.trim())) {
    problems.push("prompt still has a placeholder");
  }

  if (
    !Array.isArray(record.may_change) ||
    record.may_change.length === 0 ||
    record.may_change.some((item) => typeof item !== "string" || item.trim() === "")
  ) {
    problems.push("may_change must be a non-empty list of paths");
  }

  if (!Array.isArray(record.checks) || record.checks.length === 0) {
    problems.push("checks must be a non-empty list");
  } else {
    record.checks.forEach((check, index) => {
      const item = /** @type {{ name?: unknown; run?: unknown } | null} */ (check);
      if (!item || typeof item.name !== "string" || item.name.trim() === "") {
        problems.push(`checks[${index}] missing name`);
      }
      if (!item || typeof item.run !== "string" || item.run.trim() === "") {
        problems.push(`checks[${index}] missing run`);
        return;
      }
      if (item.run.includes("--bare")) problems.push(`checks[${index}] must not use --bare`);
      if (/\bclaude\b/i.test(item.run) || item.run.includes("ANTHROPIC_API_KEY")) {
        problems.push(`checks[${index}] must not call a model`);
      }
      if (/https?:\/\//i.test(item.run)) {
        problems.push(`checks[${index}] must stay offline`);
      }
    });
  }

  return problems;
}

/**
 * @param {string} dir
 * @param {{ readdirSync?: typeof readdirSync; readFileSync?: typeof readFileSync }} [fs]
 */
export function loadEvalCases(dir, fs = { readdirSync, readFileSync }) {
  const readDir = fs.readdirSync ?? readdirSync;
  const readFile = fs.readFileSync ?? readFileSync;
  let names;
  try {
    names = readDir(dir);
  } catch (error) {
    if (error && /** @type {{ code?: string }} */ (error).code === "ENOENT") return [];
    throw error;
  }
  return names
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFile(join(dir, name), "utf8")));
}

/**
 * @param {{
 *   eventName?: string;
 *   changedPaths?: string[];
 *   historyMissing?: boolean;
 *   cases: unknown[];
 *   commitExists?: (sha: string) => boolean;
 * }} input
 */
export function summarizeAgentEvals({ eventName, changedPaths, historyMissing, cases, commitExists }) {
  if (!shouldRunAgentEvals({ eventName, changedPaths, historyMissing })) {
    return {
      exitCode: 0,
      message: "skip: CLAUDE.md, skills, rules, and evals unchanged",
    };
  }

  const problems = [];
  cases.forEach((entry, index) => {
    for (const problem of caseProblems(entry)) {
      problems.push(`case ${index + 1}: ${problem}`);
    }
    if (typeof commitExists === "function") {
      const from = entry && typeof entry === "object" ? /** @type {{ from?: unknown }} */ (entry).from : undefined;
      if (typeof from === "string" && SHA40.test(from) && !commitExists(from)) {
        problems.push(`case ${index + 1}: from ${from} is not in this clone`);
      }
    }
  });

  if (problems.length > 0) {
    return { exitCode: 1, message: problems.join("\n") };
  }
  if (cases.length === 0) {
    return { exitCode: 0, message: "0 runnable cases" };
  }
  return {
    exitCode: 0,
    message: `${cases.length} case(s) valid; offline check only, model replay not run`,
  };
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {typeof execFileSync} execFile
 */
export function collectChangedPaths(env, execFile) {
  const eventName = env.GITHUB_EVENT_NAME || "local";
  if (eventName === "local" || eventName === "schedule") {
    return { eventName, changedPaths: [], historyMissing: false };
  }
  if (eventName === "push") {
    const before = env.AGENT_EVAL_BEFORE || "";
    if (!before || ZERO_SHA.test(before)) {
      return { eventName, changedPaths: [], historyMissing: true };
    }
    const out = execFile("git", ["diff", "--name-only", before, env.GITHUB_SHA || "HEAD"], {
      encoding: "utf8",
    });
    return { eventName, changedPaths: parseChangedPaths(String(out)), historyMissing: false };
  }
  if (eventName === "pull_request") {
    const baseSha = env.AGENT_EVAL_BASE_SHA || "";
    const headSha = env.AGENT_EVAL_HEAD_SHA || "";
    if (!SHA40.test(baseSha) || !SHA40.test(headSha)) {
      return { eventName, changedPaths: [], historyMissing: true };
    }
    const out = execFile("git", ["diff", "--name-only", baseSha, headSha], { encoding: "utf8" });
    return { eventName, changedPaths: parseChangedPaths(String(out)), historyMissing: false };
  }
  return { eventName, changedPaths: [], historyMissing: false };
}

/**
 * @param {string} sha
 * @param {typeof execFileSync} execFile
 */
export function gitCommitExists(sha, execFile) {
  try {
    execFile("git", ["cat-file", "-e", `${sha}^{commit}`], { encoding: "utf8", stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   env?: NodeJS.ProcessEnv;
 *   execFile?: typeof execFileSync;
 *   loadCases?: () => unknown[];
 *   commitExists?: (sha: string) => boolean;
 * }} [options]
 */
export function runAgentEvals(options = {}) {
  const env = options.env ?? process.env;
  const execFile = options.execFile ?? execFileSync;
  let cases;
  try {
    cases = options.loadCases ? options.loadCases() : loadEvalCases(join(repoRoot, "evals"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 1, message: `invalid eval case: ${message}` };
  }

  const collected = collectChangedPaths(env, execFile);
  const commitExists =
    options.commitExists ??
    (cases.length > 0 && shouldRunAgentEvals(collected)
      ? (sha) => gitCommitExists(sha, execFile)
      : undefined);

  return summarizeAgentEvals({ ...collected, cases, commitExists });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = runAgentEvals();
  console.log(result.message);
  process.exitCode = result.exitCode;
}
