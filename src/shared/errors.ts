/**
 * Every error the API can return (docs/06-api-part2.md §10), shared by the server,
 * which sends them, and the browser, which shows `message`.
 *
 * Entries with a `message` always use that text. Entries without one need the
 * details of the moment ("Only 2 kg of Onion left"), so the caller supplies it.
 */
export const ERROR_CATALOGUE = {
  VALIDATION_ERROR: { status: 400, message: "Please check the highlighted fields" },
  CSRF_REJECTED: { status: 403, message: "Please refresh the page and try again" },
  UNAUTHENTICATED: { status: 401, message: "Please log in to continue" },
  SESSION_ENDED: { status: 401, message: "Please log in to continue" },
  FORBIDDEN: { status: 403, message: "You don't have access to this" },
  PASSWORD_CHANGE_REQUIRED: { status: 403, message: "Please set a new password to continue" },
  INVALID_CREDENTIALS: { status: 401, message: "Mobile number or password is incorrect" },
  ACCOUNT_LOCKED: { status: 423 },
  ACCOUNT_DISABLED: { status: 403, message: "Please call the shop" },
  TEMP_PASSWORD_EXPIRED: {
    status: 401,
    message: "This temporary password has expired. Please call the shop",
  },
  MOBILE_TAKEN: { status: 409 },
  LINK_PASSWORD_REQUIRED: {
    status: 409,
    message: "This number already has an account. Enter its password to link Google.",
  },
  GOOGLE_LINK_CONFLICT: {
    status: 409,
    message: "This number is linked to another Google account. Please call the shop.",
  },
  ADDRESS_LIMIT: { status: 422, message: "You can save up to 5 addresses" },
  ORDER_IN_PROGRESS: {
    status: 422,
    message: "You have an order in progress. You can delete your account once it's delivered or cancelled.",
  },
  NOT_FOUND: { status: 404 },
  DISH_UNAVAILABLE: { status: 422 },
  BELOW_MIN_ORDER: { status: 422 },
  OUT_OF_STOCK: { status: 422 },
  AREA_INACTIVE: { status: 422 },
  SHOP_PAUSED: { status: 422 },
  ORDER_REFUSED: { status: 422 },
  DAILY_LIMIT: { status: 422 },
  FIRST_ORDER_CAP: { status: 422 },
  POLICY_ACCEPT_REQUIRED: { status: 422, message: "Please accept the updated Terms and Privacy Policy" },
  SUMMARY_CHANGED: { status: 409, message: "Some prices or stock changed. Please review your order" },
  IDEMPOTENCY_KEY_REQUIRED: { status: 400, message: "Please try again" },
  ORDER_ALREADY_ACCEPTED: {
    status: 409,
    message: "This order was just accepted. Please call the shop to cancel",
  },
  INVALID_TRANSITION: { status: 409 },
  NOT_DELIVERED: { status: 422, message: "Mark the order delivered first" },
  CONFLICT: { status: 409, message: "Someone else changed this. Refresh to see the latest" },
  DUPLICATE: { status: 409 },
  IN_USE: { status: 409 },
  BELOW_RESERVED: { status: 422 },
  IMPACT_CONFIRMATION_REQUIRED: { status: 409 },
  PUBLISH_RECIPE_FIRST: { status: 422, message: "Publish a recipe first" },
  VEG_ONLY: { status: 422, message: "V1 publishes vegetarian dishes only" },
  RECIPE_INVALID: { status: 422, message: "Please check the highlighted fields" },
  MAPPING_MISSING: { status: 422 },
  NOT_EDITABLE: { status: 409, message: "Published recipes can't be edited — create a new version" },
  AI_INVALID: { status: 422 },
  AI_QUOTA: { status: 503 },
  AI_UNAVAILABLE: { status: 503, message: "AI drafting is unavailable. Enter the recipe manually." },
  AI_DAILY_LIMIT: { status: 429, message: "You've used today's 20 AI drafts" },
  FILE_INVALID: { status: 400, message: "Upload a .xlsx or .csv file up to 5 MB" },
  ADMIN_LIMIT: { status: 422, message: "Up to 5 admins" },
  LAST_ADMIN: { status: 422, message: "At least one active admin is required" },
  RATE_LIMITED: { status: 429, message: "Too many attempts. Please wait a few minutes" },
  INTERNAL: { status: 500, message: "Something went wrong. Please try again" },
} as const satisfies Record<string, { status: number; message?: string }>;

export type ErrorCode = keyof typeof ERROR_CATALOGUE;

/** Codes whose message never changes. */
export type FixedErrorCode = {
  [Code in ErrorCode]: (typeof ERROR_CATALOGUE)[Code] extends { message: string } ? Code : never;
}[ErrorCode];

/** Codes that need a message written for the situation. */
export type SituationalErrorCode = Exclude<ErrorCode, FixedErrorCode>;
