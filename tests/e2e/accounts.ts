/** Accounts that `server.mts` creates for the end-to-end tests. All made up. */

/** Signed in already, for tests that are not about signing in. */
export const E2E_ADMIN = { id: "a".repeat(24), sessionId: "b".repeat(24), loginId: "owner", name: "Owner" };

const PASSWORD = "sundal-and-murukku";

/** One per test, so tests running side by side don't disturb each other. */
export const E2E_SIGN_IN = { loginId: "family", name: "Family member", password: PASSWORD };
export const E2E_NEWCOMER = { loginId: "newcomer", name: "Newcomer", password: PASSWORD };
export const E2E_RESETTABLE = { loginId: "brother", name: "Brother", password: PASSWORD };
