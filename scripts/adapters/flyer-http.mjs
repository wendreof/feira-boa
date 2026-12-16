export class FlyerHttpError extends Error {
  /**
   * @param {string} storeId
   * @param {string} url
   * @param {number} status
   */
  constructor(storeId, url, status) {
    super(`${storeId} flyer returned HTTP ${status}: ${url}`);
    this.name = "FlyerHttpError";
    this.storeId = storeId;
    this.url = url;
    this.status = status;
  }
}

/** @param {unknown} error */
export function flyerHttpStatus(error) {
  if (!error || typeof error !== "object") return null;
  const status = /** @type {{ name?: string, status?: number }} */ (error).status;
  const name = /** @type {{ name?: string }} */ (error).name;
  if (name === "FlyerHttpError" && Number.isInteger(status)) return status;
  return null;
}
