/** @param {Date} [now] */
export function todayInSaoPaulo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * A published snapshot must still cover today. An expired validTo, or a file
 * with no offer inside today's window, is a failed store.
 *
 * @param {string} storeId
 * @param {{ store?: { to?: string }, offers?: { validFrom?: string, validTo?: string }[] } | null} snapshot
 * @param {string} today YYYY-MM-DD
 */
export function flyerFreshnessProblems(storeId, snapshot, today) {
  const offers = Array.isArray(snapshot?.offers) ? snapshot.offers : [];
  const validTo = snapshot?.store?.to
    || offers.reduce((max, offer) => (offer.validTo && offer.validTo > max ? offer.validTo : max), "");
  if (!offers.length || !offers.some((offer) => offer.validFrom <= today && offer.validTo >= today)) {
    return [`${storeId}: no offers valid on ${today}`];
  }
  if (validTo && validTo < today) {
    return [`${storeId}: published flyer expired on ${validTo}`];
  }
  return [];
}
