import { Error as MongooseError, Types } from "mongoose";

import { isFinal } from "@/domain/order-machine";
import { readGoogleReauth } from "@/server/auth/google";
import { verifyPassword } from "@/server/auth/lockout";
import { hashPassword, isCommonPassword } from "@/server/auth/passwords";
import { endAllSessions } from "@/server/auth/refresh";
import type { Identity } from "@/server/auth/tokens";
import { connectToDatabase, inTransaction } from "@/server/db/connect";
import { AuthSessionModel } from "@/server/db/models/auth-session";
import { CustomerModel } from "@/server/db/models/customer";
import { DeliveryAreaModel } from "@/server/db/models/delivery-area";
import { OrderModel } from "@/server/db/models/order";
import { AppError } from "@/server/errors";
import { ORDER_STATUSES } from "@/shared/enums";
import {
  MAX_SAVED_ADDRESSES,
  type Account,
  type AddressInput,
  type DeleteAccount,
  type PasswordChange,
  type ProfileUpdate,
  type SavedAddress,
} from "@/shared/schemas/account";
import { PASSWORD_MESSAGE } from "@/shared/schemas/customer";

import { recordAudit } from "./audit";
import { currentPolicyVersion } from "./policy";

/** The signed-in customer's own account: profile, password, addresses, deletion (FR-049, FR-051). */

interface Caller {
  requestId: string;
}

/** What replaces a customer's details on their orders (FR-043, FR-051). */
export const REMOVED_ON_REQUEST = "Removed on request";

const UNFINISHED_STATUSES = ORDER_STATUSES.filter((status) => !isFinal(status));

const ADDRESS_NOT_FOUND = "This address is no longer saved";

async function loadAccount(accountId: string) {
  await connectToDatabase();
  const account = await CustomerModel.findById(accountId).select("+passwordHash");
  if (!account) {
    // Deleted on another device a moment ago.
    throw new AppError("SESSION_ENDED");
  }
  return account;
}

type AccountDocument = Awaited<ReturnType<typeof loadAccount>>;

/** API-020. */
export async function getAccount(accountId: string): Promise<Account> {
  const account = await loadAccount(accountId);
  const signInMethods: Account["signInMethods"] = [];
  if (account.passwordHash) {
    signInMethods.push("PASSWORD");
  }
  if (account.googleSub) {
    signInMethods.push("GOOGLE");
  }
  return {
    id: String(account._id),
    name: account.name,
    mobile: account.mobile,
    email: account.email ?? null,
    signInMethods,
    hasPassword: Boolean(account.passwordHash),
    addresses: await describeAddresses(account),
    policyVersion: await currentPolicyVersion(),
  };
}

/** API-021. */
export async function updateProfile(accountId: string, { name }: ProfileUpdate): Promise<Account> {
  const account = await loadAccount(accountId);
  account.name = name;
  await saveAccount(account);
  return getAccount(accountId);
}

/**
 * API-022 (FR-049, FR-050 step 4). Replaces the password, or sets the first one of a
 * Google-only account, and signs out every other device (FR-048 rules).
 */
export async function changePassword(
  { accountId, sessionId }: Identity,
  { currentPassword, newPassword }: PasswordChange,
  { requestId }: Caller,
): Promise<void> {
  const account = await loadAccount(accountId);

  if (account.passwordHash) {
    if (currentPassword === null) {
      throw new AppError("VALIDATION_ERROR", { fields: { currentPassword: "Enter your current password" } });
    }
    // Wrong passwords count towards the lockout, as on the log-in page.
    await verifyPassword({ accountType: "CUSTOMER", accountId, password: currentPassword, requestId });
  }
  if (newPassword.replace(/\D/g, "") === account.mobile.slice(-10) || (await isCommonPassword(newPassword))) {
    throw new AppError("VALIDATION_ERROR", { fields: { newPassword: PASSWORD_MESSAGE } });
  }

  await CustomerModel.updateOne(
    { _id: accountId },
    {
      $set: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
      $unset: { tempPasswordExpiresAt: 1 },
    },
  );
  await endAllSessions("CUSTOMER", accountId, "PASSWORD_CHANGE", { keepSessionId: sessionId });
}

/** API-023: every device, this one included (FR-048 AC-3). */
export async function logOutEverywhere(accountId: string): Promise<void> {
  await endAllSessions("CUSTOMER", accountId, "LOGOUT_ALL");
}

/** API-025 (FR-049, P-50). The first address is the default. */
export async function addAddress(accountId: string, input: AddressInput): Promise<SavedAddress[]> {
  const account = await loadAccount(accountId);
  if (account.addresses.length >= MAX_SAVED_ADDRESSES) {
    throw new AppError("ADDRESS_LIMIT");
  }
  await assertAreaActive(input.deliveryAreaId);
  const isDefault = input.isDefault || account.addresses.length === 0;
  if (isDefault) {
    clearDefault(account);
  }
  account.addresses.push({ ...toStored(input), isDefault });
  await saveAccount(account);
  return describeAddresses(account);
}

/** API-026. Placed orders keep their own copy of the address (BR-014, FR-049 AC-2). */
export async function updateAddress(
  accountId: string,
  addressId: string,
  input: AddressInput,
): Promise<SavedAddress[]> {
  const account = await loadAccount(accountId);
  const address = account.addresses.id(addressId);
  if (!address) {
    throw new AppError("NOT_FOUND", { message: ADDRESS_NOT_FOUND });
  }
  await assertAreaActive(input.deliveryAreaId);
  // The default moves by choosing another one, so there is always exactly one (P-50).
  const isDefault = input.isDefault || address.isDefault;
  if (isDefault) {
    clearDefault(account);
  }
  address.set({ ...toStored(input), isDefault });
  await saveAccount(account);
  return describeAddresses(account);
}

/** API-027. When the default goes, the next address becomes the default. */
export async function deleteAddress(accountId: string, addressId: string): Promise<void> {
  const account = await loadAccount(accountId);
  const address = account.addresses.id(addressId);
  if (!address) {
    throw new AppError("NOT_FOUND", { message: ADDRESS_NOT_FOUND });
  }
  const wasDefault = address.isDefault;
  address.deleteOne();
  const [next] = account.addresses;
  if (wasDefault && next) {
    next.isDefault = true;
  }
  await saveAccount(account);
}

/**
 * API-024 (FR-051). After the password, or a fresh Google sign-in for an account without
 * one, deletes the account and its sessions, and replaces the personal details on its
 * orders with "Removed on request". Amounts and items stay for the shop's records.
 */
export async function deleteAccount(
  accountId: string,
  { password, reauthToken }: DeleteAccount,
  { requestId }: Caller,
): Promise<void> {
  const account = await loadAccount(accountId);
  if (password !== undefined) {
    await verifyPassword({ accountType: "CUSTOMER", accountId, password, requestId });
  } else if (!account.googleSub || (await readGoogleReauth(reauthToken)) !== accountId) {
    throw new AppError("INVALID_CREDENTIALS");
  }

  await inTransaction(async (session) => {
    const unfinished = await OrderModel.exists({
      customerId: accountId,
      status: { $in: UNFINISHED_STATUSES },
    }).session(session);
    if (unfinished) {
      throw new AppError("ORDER_IN_PROGRESS");
    }
    await OrderModel.updateMany(
      { customerId: accountId },
      {
        $set: {
          "customerSnapshot.name": REMOVED_ON_REQUEST,
          "customerSnapshot.mobile": REMOVED_ON_REQUEST,
          "addressSnapshot.line": REMOVED_ON_REQUEST,
          "addressSnapshot.landmark": REMOVED_ON_REQUEST,
          personalData: { removedAt: new Date(), reason: "REQUEST" },
        },
        $unset: { customerId: 1, "customerSnapshot.email": 1, "addressSnapshot.note": 1 },
      },
      { session },
    );
    await AuthSessionModel.deleteMany({ accountType: "CUSTOMER", accountId }, { session });
    await CustomerModel.deleteOne({ _id: accountId }, { session });
    await recordAudit(
      {
        actor: { type: "CUSTOMER", id: accountId },
        action: "DATA_REMOVED",
        target: { type: "CUSTOMER", id: accountId },
        details: { reason: "REQUEST", by: "CUSTOMER" },
        requestId,
      },
      session,
    );
  });
}

async function assertAreaActive(deliveryAreaId: string): Promise<void> {
  const area = await DeliveryAreaModel.findById(deliveryAreaId, { name: 1, active: 1 }).lean();
  if (!area) {
    throw new AppError("VALIDATION_ERROR", { fields: { deliveryAreaId: "Choose your area" } });
  }
  if (!area.active) {
    throw new AppError("AREA_INACTIVE", {
      message: `We no longer deliver to ${area.name}`,
      fields: { deliveryAreaId: `We no longer deliver to ${area.name}` },
    });
  }
}

function toStored({ label, deliveryAreaId, line, landmark, note }: AddressInput) {
  return {
    label,
    deliveryAreaId: new Types.ObjectId(deliveryAreaId),
    line,
    landmark,
    note: note ?? undefined,
  };
}

function clearDefault(account: AccountDocument): void {
  for (const address of account.addresses) {
    address.isDefault = false;
  }
}

async function saveAccount(account: AccountDocument): Promise<void> {
  try {
    await account.save();
  } catch (error) {
    // The account changed on another device since it was read.
    if (error instanceof MongooseError.VersionError) {
      throw new AppError("CONFLICT");
    }
    throw error;
  }
}

/** The saved addresses with their area's name and whether it still gets deliveries. */
async function describeAddresses(account: AccountDocument): Promise<SavedAddress[]> {
  const areaIds = account.addresses.map(({ deliveryAreaId }) => deliveryAreaId);
  const areas = await DeliveryAreaModel.find({ _id: { $in: areaIds } }, { name: 1, active: 1 }).lean();
  const byId = new Map(areas.map((area) => [String(area._id), area]));
  return account.addresses.map((address) => {
    const area = byId.get(String(address.deliveryAreaId));
    return {
      id: String(address._id),
      label: address.label,
      deliveryArea: {
        id: String(address.deliveryAreaId),
        name: area?.name ?? "Unknown area",
        active: area?.active ?? false,
      },
      line: address.line,
      landmark: address.landmark,
      note: address.note ?? null,
      isDefault: address.isDefault,
    };
  });
}
