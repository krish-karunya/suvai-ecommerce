/**
 * Money helpers shared by the browser and the server.
 *
 * All money is stored and calculated as integer paise (₹1 = 100 paise, BR-034)
 * and shown in rupees with Indian digit grouping (NFR-011), e.g. ₹1,00,000.
 */

const PAISE_PER_RUPEE = 100;

const wholeRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const rupeesAndPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Throws when a value is not a safe integer number of paise. */
export function assertPaise(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Money must be a whole number of paise, received ${String(value)}`);
  }
}

/**
 * Formats paise for display: whole rupees without decimals (₹480),
 * otherwise with two decimals (₹45.50).
 */
export function formatRupees(paise: number): string {
  assertPaise(paise);
  const rupees = paise / PAISE_PER_RUPEE;
  return paise % PAISE_PER_RUPEE === 0 ? wholeRupees.format(rupees) : rupeesAndPaise.format(rupees);
}
