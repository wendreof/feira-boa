/** @param {Date} [now] */
export function todayInSaoPaulo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function fetchedOn(fetchedAt, today) {
  const time = Date.parse(fetchedAt ?? "");
  if (!Number.isFinite(time)) return false;
  return todayInSaoPaulo(new Date(time)) === today;
}

/**
 * A published snapshot must still cover today. An expired validTo, or a file
 * with no offer inside today's window, is a failed store. A file read today
 * whose printed window already ended, or an empty catalog read today, is not.
 *
 * @param {string} storeId
 * @param {{ fetchedAt?: string, status?: string, store?: { to?: string }, offers?: { validFrom?: string, validTo?: string }[] } | null} snapshot
 * @param {string} today YYYY-MM-DD
 */
export function flyerFreshnessProblems(storeId, snapshot, today) {
  const offers = Array.isArray(snapshot?.offers) ? snapshot.offers : [];
  const readToday = fetchedOn(snapshot?.fetchedAt, today);
  if (readToday && (snapshot?.status === "no_active_offers" || snapshot?.status === "unreadable")) return [];
  const validTo = snapshot?.store?.to
    || offers.reduce((max, offer) => (offer.validTo && offer.validTo > max ? offer.validTo : max), "");
  if (readToday && validTo && validTo < today && offers.length > 0) return [];
  if (!offers.length || !offers.some((offer) => offer.validFrom <= today && offer.validTo >= today)) {
    return [`${storeId}: no offers valid on ${today}`];
  }
  if (validTo && validTo < today) {
    return [`${storeId}: published flyer expired on ${validTo}`];
  }
  return [];
}

/**
 * An empty file is a failed snapshot, except an empty catalog read today.
 *
 * @param {string} storeId
 * @param {{ fetchedAt?: string, status?: string, offers?: unknown[] } | null} snapshot
 * @param {string} today YYYY-MM-DD
 */
export function emptySnapshotProblems(storeId, snapshot, today) {
  const offers = Array.isArray(snapshot?.offers) ? snapshot.offers : [];
  if (offers.length > 0) return [];
  if (flyerFreshnessProblems(storeId, snapshot, today).length === 0) return [];
  return [`${storeId}: no offers in snapshot`];
}
