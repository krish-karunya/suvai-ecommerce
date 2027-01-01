import { z } from "zod";

/** Sign-in and accounts of the shop's admins (FR-021, FR-022; API-035 to API-043). */

export const MAX_ADMINS = 5;

const ADMIN_PASSWORD_LENGTH = { min: 10, max: 64 };
const LOGIN_ID_PATTERN = /^[A-Za-z0-9._@+-]{3,60}$/;

const objectId = z.string().regex(/^[0-9a-f]{24}$/, "Not a valid ID");

/** P-19. Common passwords are refused by the server, which has the list. */
const newAdminPassword = z
  .string()
  .min(ADMIN_PASSWORD_LENGTH.min, `Use ${ADMIN_PASSWORD_LENGTH.min} or more characters`)
  .max(ADMIN_PASSWORD_LENGTH.max, `Use ${ADMIN_PASSWORD_LENGTH.max} characters or fewer`);

export const adminLoginSchema = z.strictObject({
  loginId: z.string().trim().min(1, "Enter your login ID").max(60, "Enter your login ID"),
  password: z.string().min(1, "Enter your password").max(200, "Enter your password"),
});
export type AdminLogin = z.infer<typeof adminLoginSchema>;

/** The signed-in admin. */
export const adminSchema = z.strictObject({
  id: objectId,
  name: z.string(),
  loginId: z.string(),
  mustChangePassword: z.boolean(),
});
export type Admin = z.infer<typeof adminSchema>;

export const adminResponseSchema = z.strictObject({ admin: adminSchema });

export const refreshResponseSchema = z.strictObject({ expiresAt: z.iso.datetime() });

export const changeAdminPasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Enter your current password").max(200),
    newPassword: newAdminPassword,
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
export type ChangeAdminPassword = z.infer<typeof changeAdminPasswordSchema>;

export const okResponseSchema = z.strictObject({ ok: z.literal(true) });

export const createAdminSchema = z.strictObject({
  name: z.string().trim().min(2, "Enter a name (2–50 letters)").max(50, "Enter a name (2–50 letters)"),
  loginId: z.string().trim().regex(LOGIN_ID_PATTERN, "Use 3–60 letters or numbers, without spaces"),
  temporaryPassword: newAdminPassword,
});
export type CreateAdmin = z.infer<typeof createAdminSchema>;

export const adminIdParamsSchema = z.strictObject({ id: objectId });

export const updateAdminSchema = z.strictObject({
  active: z.boolean(),
  /** The version that was read, so two admins can't overwrite each other (BR-018). */
  version: z.int().min(0),
});

export const adminAccountSchema = z.strictObject({
  id: objectId,
  name: z.string(),
  loginId: z.string(),
  active: z.boolean(),
  isYou: z.boolean(),
  /** Still on a temporary password. */
  mustChangePassword: z.boolean(),
  lastSignInAt: z.iso.datetime().nullable(),
  version: z.int(),
});
export type AdminAccount = z.infer<typeof adminAccountSchema>;

export const adminListSchema = z.strictObject({ items: z.array(adminAccountSchema) });

/** Shown once; the server keeps only its hash. */
export const temporaryPasswordSchema = z.strictObject({ temporaryPassword: z.string() });
