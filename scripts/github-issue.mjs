import { planOpsIssueAction } from "./domain/ops-issue.mjs";

const args = process.argv.slice(2);
const resolve = args.includes("--resolve");
const title = args.find((arg) => !arg.startsWith("-"));
if (!title) {
  console.error("Usage: node scripts/github-issue.mjs [--resolve] <issue-title>");
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
if (!token || !repository) {
  console.error("GITHUB_TOKEN and GITHUB_REPOSITORY are required.");
  process.exit(1);
}

const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";
const serverUrl = process.env.GITHUB_SERVER_URL ?? "https://github.com";
const runId = process.env.GITHUB_RUN_ID;
const workflow = process.env.GITHUB_WORKFLOW ?? "GitHub Actions";
const commit = (process.env.GITHUB_SHA ?? "unknown").slice(0, 7);
const runUrl = runId ? `${serverUrl}/${repository}/actions/runs/${runId}` : `${serverUrl}/${repository}/actions`;
const report = {
  workflow,
  runUrl,
  commit,
  time: new Date().toISOString(),
};

async function request(path, init = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "feira-boa-operations",
      "X-GitHub-Api-Version": "2022-11-28",
      ...init.headers,
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  if (response.status === 204) return null;
  return response.json();
}

const issues = await request(`/repos/${repository}/issues?state=open&per_page=100`);
const plan = planOpsIssueAction({
  mode: resolve ? "resolve" : "fail",
  title,
  issues,
  report,
});

if (plan.kind === "noop") {
  console.log(`No open issue to close: ${title}`);
} else if (plan.kind === "comment") {
  await request(`/repos/${repository}/issues/${plan.number}/comments`, {
    method: "POST",
    body: JSON.stringify({ body: plan.body }),
  });
  console.log(`Updated issue #${plan.number}: ${title}`);
} else if (plan.kind === "create") {
  const created = await request(`/repos/${repository}/issues`, {
    method: "POST",
    body: JSON.stringify({ title: plan.title, body: plan.body }),
  });
  console.log(`Created issue #${created.number}: ${title}`);
} else if (plan.kind === "close") {
  await request(`/repos/${repository}/issues/${plan.number}/comments`, {
    method: "POST",
    body: JSON.stringify({ body: plan.comment }),
  });
  await request(`/repos/${repository}/issues/${plan.number}`, {
    method: "PATCH",
    body: JSON.stringify({ state: "closed", state_reason: "completed" }),
  });
  console.log(`Closed issue #${plan.number}: ${title}`);
}
