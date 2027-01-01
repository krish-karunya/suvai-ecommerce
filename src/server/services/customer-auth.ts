import type { SessionTokens } from "@/server/auth/cookies";
import { verifyPassword } from "@/server/auth/lockout";
import { hashPassword, isCommonPassword } from "@/server/auth/passwords";
import { startSession } from "@/server/auth/refresh";
import { connectToDatabase } from "@/server/db/connect";
import { CustomerModel, type Customer } from "@/server/db/models/customer";
import { isDuplicateKeyError } from "@/server/describe-error";
import { AppError } from "@/server/errors";
import {
  PASSWORD_MESSAGE,
  toStoredMobile,
  type Login,
  type SignedInCustomer,
  type SignUp,
} from "@/shared/schemas/customer";

import { recordAudit } from "./audit";
import { currentPolicyVersion } from "./policy";

import type { Types } from "mongoose";

export interface Caller {
  requestId: string;
  deviceLabel: string;
}

export interface SignedIn {
  customer: SignedInCustomer;
  tokens: SessionTokens;
}

export type StoredCustomer = Pick<Customer, "name" | "mustChangePassword" | "consent"> & {
  _id: Types.ObjectId;
};

const MOBILE_TAKEN = "This number already has an account. Log in, or use 'Forgot password'";

/** Creates an account with mobile and password, and signs it in (FR-046, API-012). */
export async function signUpCustomer(input: SignUp, caller: Caller): Promise<SignedIn> {
  if (await isCommonPassword(input.password)) {
    throw new AppError("VALIDATION_ERROR", { fields: { password: PASSWORD_MESSAGE } });
  }
  await connectToDatabase();
  const account = new CustomerModel({
    name: input.name,
    mobile: toStoredMobile(input.mobile),
    passwordHash: await hashPassword(input.password),
    consent: { policyVersion: await currentPolicyVersion(), acceptedAt: new Date() },
  });
  try {
    await account.save();
  } catch (error) {
    // The unique index decides, so two sign-ups at the same moment can't both succeed (BR-041).
    if (isDuplicateKeyError(error)) {
      throw new AppError("MOBILE_TAKEN", { message: MOBILE_TAKEN, fields: { mobile: MOBILE_TAKEN } });
    }
    throw error;
  }
  return signIn(account, "SIGN_UP", caller);
}

/** Signs a customer in with mobile and password (FR-048, API-013). */
export async function signInCustomer({ mobile, password }: Login, caller: Caller): Promise<SignedIn> {
  await connectToDatabase();
  const account = await CustomerModel.findOne({ mobile: toStoredMobile(mobile) }).lean();
  const accountId = account ? String(account._id) : null;
  await verifyPassword({ accountType: "CUSTOMER", accountId, password, requestId: caller.requestId });

  // Said only to someone who knows the password.
  if (account?.status !== "ACTIVE") {
    throw new AppError("ACCOUNT_DISABLED");
  }
  const { tempPasswordExpiresAt } = account;
  if (account.mustChangePassword && tempPasswordExpiresAt && tempPasswordExpiresAt <= new Date()) {
    throw new AppError("TEMP_PASSWORD_EXPIRED");
  }
  return signIn(account, "PASSWORD", caller);
}

/** Starts a session for an account whose password or Google sign-in has just been checked. */
export async function signIn(
  account: StoredCustomer,
  method: "PASSWORD" | "SIGN_UP" | "GOOGLE" | "GOOGLE_SIGN_UP" | "GOOGLE_LINK",
  { requestId, deviceLabel }: Caller,
): Promise<SignedIn> {
  const id = String(account._id);
  const tokens = await startSession("CUSTOMER", id, deviceLabel);
  await CustomerModel.updateOne({ _id: id }, { $set: { lastSignInAt: new Date() } });
  await recordAudit({
    actor: { type: "CUSTOMER", id },
    action: "SIGNIN_OK",
    target: { type: "CUSTOMER", id },
    details: { method },
    requestId,
  });
  return { customer: toSignedIn(account, await currentPolicyVersion()), tokens };
}

/** Null when the account no longer exists (API-016). */
export async function findSignedInCustomer(id: string): Promise<SignedInCustomer | null> {
  await connectToDatabase();
  const [account, policyVersion] = await Promise.all([
    CustomerModel.findById(id).lean(),
    currentPolicyVersion(),
  ]);
  return account && toSignedIn(account, policyVersion);
}

function toSignedIn(account: StoredCustomer, policyVersion: number): SignedInCustomer {
  return {
    id: String(account._id),
    firstName: account.name.split(" ")[0] ?? account.name,
    mustChangePassword: account.mustChangePassword,
    policyAccepted: account.consent.policyVersion >= policyVersion,
  };
}
