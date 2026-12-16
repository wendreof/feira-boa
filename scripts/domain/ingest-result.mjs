/**
 * @param {{ offerCount: number, status?: string, hasExisting: boolean, valid: boolean }} input
 * @returns {"update" | "invalid" | "replace_empty" | "retain" | "save"}
 */
export function snapshotDisposition({ offerCount, status, hasExisting, valid }) {
  if (offerCount > 0 && valid) return "update";
  if (offerCount > 0) return "invalid";
  if (status === "no_active_offers" || status === "unreadable") return "replace_empty";
  if (hasExisting) return "retain";
  return "save";
}

/** @param {{ httpStatus?: number | null }[]} results */
export function ingestHasDeadFlyer(results) {
  return results.some((result) => Number.isInteger(result.httpStatus) && result.httpStatus !== 200);
}
