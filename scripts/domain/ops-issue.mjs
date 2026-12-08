function matchingIssue(issues, title) {
  return issues.find((issue) => issue.title === title && !issue.pull_request);
}

export function buildOpsFailureReport({ workflow, runUrl, commit, time }) {
  return [
    "An automated Feira Boa check failed.",
    "",
    `- Workflow: **${workflow}**`,
    `- Run: ${runUrl}`,
    `- Commit: \`${commit}\``,
    `- Time: ${time}`,
    "",
    "Review the run log, fix the cause, and close this issue. Repeated failures add a comment instead of creating duplicates.",
  ].join("\n");
}

export function buildOpsRecoveryComment({ workflow, runUrl, commit, time }) {
  return [
    "This check passed again.",
    "",
    `- Workflow: **${workflow}**`,
    `- Run: ${runUrl}`,
    `- Commit: \`${commit}\``,
    `- Time: ${time}`,
    "",
    "Closing this ops issue because the latest run succeeded.",
  ].join("\n");
}

export function planOpsIssueAction({ mode, title, issues, report }) {
  const existing = matchingIssue(issues, title);
  if (mode === "resolve") {
    if (!existing) return { kind: "noop" };
    return {
      kind: "close",
      number: existing.number,
      comment: buildOpsRecoveryComment(report),
    };
  }
  const body = buildOpsFailureReport(report);
  if (existing) return { kind: "comment", number: existing.number, body };
  return { kind: "create", title, body };
}
