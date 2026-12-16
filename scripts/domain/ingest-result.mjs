/** @param {{ httpStatus?: number | null }[]} results */
export function ingestHasDeadFlyer(results) {
  return results.some((result) => Number.isInteger(result.httpStatus) && result.httpStatus !== 200);
}
