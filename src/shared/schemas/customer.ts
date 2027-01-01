import { z } from "zod";

/** Sign-up and log-in of customers (FR-046, FR-048; API-012 to API-016). */

/** Letters of any language with their vowel signs, spaces, "." and "'". */
const NAME_PATTERN = /^[\p{L}\p{M} .']{2,50}$/u;
const MOBILE_DIGITS = /^[6-9]\d{9}$/;
const PASSWORD_LENGTH = { min: 8, max: 64 };

export const NAME_MESSAGE = "Please enter your name (2–50 letters)";
export const MOBILE_MESSAGE = "Enter a valid 10-digit mobile number";
export const PASSWORD_MESSAGE = "Use 8 or more characters, and not your mobile number or a common password";

/** People type "98765 43210" and phones fill in "+91 98765 43210"; both become ten digits. */
function tenDigits(text: string): string {
  return text.replace(/[\s()-]/g, "").replace(/^(?:\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
}

export const mobileSchema = z
  .string()
  .max(20, MOBILE_MESSAGE)
  .transform(tenDigits)
  .pipe(z.string().regex(MOBILE_DIGITS, MOBILE_MESSAGE));

/** How a mobile is stored: +91 and ten digits (BR-033). */
export function toStoredMobile(digits: string): string {
  return `+91${digits}`;
}

export const nameSchema = z
  .string()
  .trim()
  .normalize("NFC")
  .regex(NAME_PATTERN, NAME_MESSAGE)
  .regex(/\p{L}/u, NAME_MESSAGE);

export const signUpSchema = z
  .strictObject({
    name: nameSchema,
    mobile: mobileSchema,
    /** P-47. Common passwords are refused by the server, which has the list. */
    password: z
      .string()
      .min(PASSWORD_LENGTH.min, PASSWORD_MESSAGE)
      .max(PASSWORD_LENGTH.max, "Use 64 characters or fewer"),
    confirmPassword: z.string(),
    acceptTerms: z.boolean("Please accept to continue").refine(Boolean, "Please accept to continue"),
  })
  .refine(({ password, mobile }) => tenDigits(password) !== mobile, {
    path: ["password"],
    error: PASSWORD_MESSAGE,
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords don't match",
    // Shown together with problems in other fields, not only after those are solved.
    when: ({ value }) =>
      z.object({ password: z.string(), confirmPassword: z.string() }).safeParse(value).success,
  });
export type SignUp = z.infer<typeof signUpSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;

export const loginSchema = z.strictObject({
  mobile: mobileSchema,
  password: z.string().min(1, "Enter your password").max(200, "Enter your password"),
});
export type Login = z.infer<typeof loginSchema>;
export type LoginInput = z.input<typeof loginSchema>;

/** What the page header needs to know; no mobile number (API-016). */
export const meSchema = z.discriminatedUnion("signedIn", [
  z.strictObject({ signedIn: z.literal(false) }),
  z.strictObject({
    signedIn: z.literal(true),
    customer: z.strictObject({
      id: z.string(),
      firstName: z.string(),
      mustChangePassword: z.boolean(),
      /** False when the Terms or Privacy Policy changed since they were accepted (FR-012). */
      policyAccepted: z.boolean(),
    }),
  }),
]);
export type Me = z.infer<typeof meSchema>;
export type SignedInCustomer = Extract<Me, { signedIn: true }>["customer"];

/**
 * The first Google sign-in: name and mobile, and the password of an existing account
 * when Google is to be linked to it (FR-047, API-019).
 */
export const googleCompleteSchema = z.strictObject({
  name: nameSchema,
  mobile: mobileSchema,
  acceptTerms: z.boolean("Please accept to continue").refine(Boolean, "Please accept to continue"),
  password: z.string().min(1, "Enter the password of this account").max(200).nullable(),
});
export type GoogleComplete = z.infer<typeof googleCompleteSchema>;
export type GoogleCompleteInput = z.input<typeof googleCompleteSchema>;
