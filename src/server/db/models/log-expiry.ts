/** Audit and AI draft logs delete themselves after 400 days (D-04, NFR-013). */
const LOG_LIFETIME_MS = 400 * 24 * 60 * 60 * 1000;

export function expiryOfLog(): Date {
  return new Date(Date.now() + LOG_LIFETIME_MS);
}
