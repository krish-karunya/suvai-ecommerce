import type { ACCOUNT_TYPES } from "@/shared/enums";

/** Customers and admins use one sign-in system with separate accounts and cookies (DEC-48, P-56). */
export type AccountType = (typeof ACCOUNT_TYPES)[number];

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long each kind of session lasts, in seconds (architecture §6.1, DEC-49, P-19). */
export const SESSION_RULES = {
  CUSTOMER: {
    idleSeconds: 30 * DAY,
    absoluteSeconds: 180 * DAY,
    /** Two browser tabs may refresh at the same moment (BR-040). */
    graceSeconds: 10,
  },
  ADMIN: { idleSeconds: 12 * HOUR, absoluteSeconds: 7 * DAY, graceSeconds: 0 },
} as const satisfies Record<AccountType, object>;

export const ACCESS_TOKEN_SECONDS = 15 * MINUTE;
