/** Text formats used by both the Zod schemas and the database models. */

/** +91 and ten digits, the first 6–9 (BR-033). */
export const MOBILE_PATTERN = /^\+91[6-9]\d{9}$/;
/** 24-hour time of day in India, "08:00". */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Calendar date in India, "2027-01-16". */
export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const PINCODE_PATTERN = /^[1-9]\d{5}$/;
/** YYMMDD-NNNN (P-43). */
export const ORDER_NUMBER_PATTERN = /^\d{6}-\d{4}$/;
/** 128 random bits in base64url (BR-032). */
export const TRACKING_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
/** The shop's phone: a mobile, or a landline with its STD code, stored as +91 and ten digits (DEC-72). */
export const SHOP_PHONE_PATTERN = /^\+91[1-9]\d{9}$/;
/** FSSAI registration or licence numbers have 14 digits. */
export const FSSAI_PATTERN = /^\d{14}$/;
/** GSTIN: state code, PAN, entity number, "Z", check character. */
export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
