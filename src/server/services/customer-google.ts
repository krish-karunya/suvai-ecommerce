import type { GoogleProfile, PendingGoogleSignUp } from "@/server/auth/google";
import { verifyPassword } from "@/server/auth/lockout";
import { connectToDatabase } from "@/server/db/connect";
import { CustomerModel } from "@/server/db/models/customer";
import { isDuplicateKeyError } from "@/server/describe-error";
import { AppError } from "@/server/errors";
import { toStoredMobile, type GoogleComplete } from "@/shared/schemas/customer";

import { signIn, type Caller, type SignedIn, type StoredCustomer } from "./customer-auth";
import { currentPolicyVersion } from "./policy";

/** "Continue with Google" for customers (FR-047, DEC-46, BR-041). */

type GoogleAccount = StoredCustomer & { status: string };

/**
 * After Google's answer has been checked (API-018): signs in the account linked to this
 * Google ID, or says that the customer still has to add a mobile number.
 */
export async function signInWithGoogle(
  profile: GoogleProfile,
  caller: Caller,
): Promise<{ status: "SIGNED_IN"; signedIn: SignedIn } | { status: "NEW" }> {
  await connectToDatabase();
  const account = await CustomerModel.findOne({ googleSub: profile.googleId }).lean();
  if (!account) {
    return { status: "NEW" };
  }
  return { status: "SIGNED_IN", signedIn: await signInLinked(account, profile.email, caller) };
}

/** The active account linked to this Google ID, for confirming a deletion (FR-051). */
export async function findGoogleAccountId(googleId: string): Promise<string | null> {
  await connectToDatabase();
  const account = await CustomerModel.findOne({ googleSub: googleId, status: "ACTIVE" }, { _id: 1 }).lean();
  return account ? String(account._id) : null;
}

/**
 * The first Google sign-in, with the mobile number (API-019):
 * - a number without an account gets a new account with Google linked and no password (AC-1);
 * - a number with a password account is linked once its password is given (AC-2);
 * - a number linked to another Google account is refused.
 *
 * The unique indexes on mobile and Google ID, and a link that is written only while the
 * account has none, keep every mobile and every Google ID on one account (architecture §7).
 */
export async function completeGoogleSignUp(
  input: GoogleComplete,
  pending: PendingGoogleSignUp,
  caller: Caller,
): Promise<{ signedIn: SignedIn; created: boolean }> {
  await connectToDatabase();

  // Sent twice, or finished in another tab: the Google ID already has its account.
  const linked = await CustomerModel.findOne({ googleSub: pending.googleId }).lean();
  if (linked) {
    return { signedIn: await signInLinked(linked, pending.email, caller), created: false };
  }

  const mobile = toStoredMobile(input.mobile);
  const holder = await CustomerModel.findOne({ mobile }).lean();
  if (!holder) {
    return { signedIn: await createGoogleAccount(input, pending, caller), created: true };
  }
  if (holder.googleSub) {
    throw new AppError("GOOGLE_LINK_CONFLICT");
  }
  if (input.password === null) {
    throw new AppError("LINK_PASSWORD_REQUIRED");
  }

  // Wrong passwords count towards the lockout, as on the log-in page (FR-047, FR-048).
  await verifyPassword({
    accountType: "CUSTOMER",
    accountId: String(holder._id),
    password: input.password,
    requestId: caller.requestId,
  });
  if (holder.status !== "ACTIVE") {
    throw new AppError("ACCOUNT_DISABLED");
  }
  const { tempPasswordExpiresAt } = holder;
  if (holder.mustChangePassword && tempPasswordExpiresAt && tempPasswordExpiresAt <= new Date()) {
    throw new AppError("TEMP_PASSWORD_EXPIRED");
  }

  const policyVersion = await currentPolicyVersion();
  const consent =
    holder.consent.policyVersion < policyVersion ? { policyVersion, acceptedAt: new Date() } : holder.consent;
  const link = await writeOnce(() =>
    CustomerModel.updateOne(
      { _id: holder._id, googleSub: { $exists: false } },
      { $set: { googleSub: pending.googleId, email: pending.email, consent } },
    ),
  );
  if (link.matchedCount === 0) {
    // Another Google account was linked to this number a moment ago.
    throw new AppError("GOOGLE_LINK_CONFLICT");
  }
  return { signedIn: await signIn({ ...holder, consent }, "GOOGLE_LINK", caller), created: false };
}

async function createGoogleAccount(
  input: GoogleComplete,
  pending: PendingGoogleSignUp,
  caller: Caller,
): Promise<SignedIn> {
  const account = new CustomerModel({
    name: input.name,
    mobile: toStoredMobile(input.mobile),
    email: pending.email,
    googleSub: pending.googleId,
    consent: { policyVersion: await currentPolicyVersion(), acceptedAt: new Date() },
  });
  try {
    await account.save();
  } catch (error) {
    // Someone signed up with this number in the meantime: it now needs its password.
    if (isDuplicateKeyError(error) && "mobile" in error.keyPattern) {
      throw new AppError("LINK_PASSWORD_REQUIRED");
    }
    throw toConflict(error);
  }
  return signIn(account, "GOOGLE_SIGN_UP", caller);
}

/** Signs in an account found by its Google ID, and keeps its email the Google one (FR-047). */
async function signInLinked(account: GoogleAccount, email: string, caller: Caller): Promise<SignedIn> {
  if (account.status !== "ACTIVE") {
    throw new AppError("ACCOUNT_DISABLED");
  }
  await CustomerModel.updateOne({ _id: account._id }, { $set: { email } });
  return signIn(account, "GOOGLE", caller);
}

async function writeOnce<Result>(write: () => Promise<Result>): Promise<Result> {
  try {
    return await write();
  } catch (error) {
    throw toConflict(error);
  }
}

/** The same Google ID was linked elsewhere in the same moment: try again from the start. */
function toConflict(error: unknown): unknown {
  return isDuplicateKeyError(error) && "googleSub" in error.keyPattern ? new AppError("CONFLICT") : error;
}
