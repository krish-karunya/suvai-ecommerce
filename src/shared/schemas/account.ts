import { z } from "zod";

import { ADDRESS_LABELS } from "@/shared/enums";

import { nameSchema, PASSWORD_MESSAGE } from "./customer";

/** The signed-in customer's own account (FR-049, FR-051; API-020 to API-027). */

const objectId = z.string().regex(/^[0-9a-f]{24}$/, "Not a valid ID");
const PASSWORD_LENGTH = { min: 8, max: 64 };

/** P-50. */
export const MAX_SAVED_ADDRESSES = 5;

export const ADDRESS_LABEL_NAMES: Record<(typeof ADDRESS_LABELS)[number], string> = {
  HOME: "Home",
  WORK: "Work",
  OTHER: "Other",
};

/** The field rules and messages of FR-012. */
export const addressInputSchema = z.strictObject({
  label: z.enum(ADDRESS_LABELS, "Choose Home, Work or Other"),
  deliveryAreaId: objectId.or(z.literal("")).refine((id) => id !== "", "Choose your area"),
  line: z
    .string()
    .trim()
    .min(5, "Please enter your address (at least 5 characters)")
    .max(200, "Use 200 characters or fewer"),
  landmark: z.string().trim().min(3, "Please add a landmark").max(100, "Use 100 characters or fewer"),
  note: z
    .string()
    .trim()
    .max(200, "Use 200 characters or fewer")
    .nullable()
    .transform((note) => (note === "" ? null : note)),
  isDefault: z.boolean(),
});
export type AddressInput = z.infer<typeof addressInputSchema>;
export type AddressFormInput = z.input<typeof addressInputSchema>;

export const addressIdParamsSchema = z.strictObject({ id: objectId });

const savedAddressSchema = z.strictObject({
  id: z.string(),
  label: z.enum(ADDRESS_LABELS),
  deliveryArea: z.strictObject({ id: z.string(), name: z.string(), active: z.boolean() }),
  line: z.string(),
  landmark: z.string(),
  note: z.string().nullable(),
  isDefault: z.boolean(),
});
export type SavedAddress = z.infer<typeof savedAddressSchema>;

export const addressListSchema = z.strictObject({ addresses: z.array(savedAddressSchema) });

/** API-020. The mobile number is shown, but only the shop changes it (P-53). */
export const accountSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  mobile: z.string(),
  email: z.string().nullable(),
  signInMethods: z.array(z.enum(["PASSWORD", "GOOGLE"])),
  hasPassword: z.boolean(),
  addresses: z.array(savedAddressSchema),
  policyVersion: z.number().int(),
});
export type Account = z.infer<typeof accountSchema>;

/**
 * API-021. Only the name is edited in V1: no email is used at launch (ADR-011), and a
 * Google account's email is Google's. A mobile number sent here is refused (P-53).
 */
export const profileUpdateSchema = z.strictObject({ name: nameSchema });
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/**
 * API-022. The current password, or null when a Google-only account sets its first one
 * (FR-049 AC-3). The server also refuses the mobile number and common passwords (P-47).
 */
export const passwordChangeSchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Enter your current password").max(200).nullable(),
    newPassword: z
      .string()
      .min(PASSWORD_LENGTH.min, PASSWORD_MESSAGE)
      .max(PASSWORD_LENGTH.max, "Use 64 characters or fewer"),
    confirmPassword: z.string(),
  })
  .refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords don't match",
  })
  .refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
    path: ["newPassword"],
    error: "Choose a password that's different from the current one",
  });
export type PasswordChange = z.infer<typeof passwordChangeSchema>;
export type PasswordChangeInput = z.input<typeof passwordChangeSchema>;

/** API-024. A password account confirms with its password, a Google-only one with Google. */
export const deleteAccountSchema = z
  .strictObject({
    confirmText: z.literal("DELETE", "Type DELETE to confirm"),
    password: z.string().min(1, "Enter your password").max(200).optional(),
    reauthToken: z.string().min(1).max(2000).optional(),
  })
  .refine(({ password, reauthToken }) => (password === undefined) !== (reauthToken === undefined), {
    path: ["password"],
    error: "Enter your password",
  });
export type DeleteAccount = z.infer<typeof deleteAccountSchema>;

/** A delivery area to choose in an address form. */
export interface AreaOption {
  id: string;
  name: string;
}
