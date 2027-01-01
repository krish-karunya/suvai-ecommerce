import { z } from "zod";

import { CHARGE_MODES } from "@/shared/enums";
import { DATE_PATTERN, FSSAI_PATTERN, GSTIN_PATTERN, PINCODE_PATTERN, TIME_PATTERN } from "@/shared/patterns";

/**
 * Shop settings (FR-020, FR-023 to FR-026, FR-043; API-001, API-002, API-044 to API-049).
 * Shared by the Settings screen and the server, which checks the same rules again.
 */

const objectId = z.string().regex(/^[0-9a-f]{24}$/, "Not a valid ID");
const PAISE_PER_RUPEE = 100;

/** Empty boxes become null, so "not filled in yet" is one value (DEC-70). */
function optional<Schema extends z.ZodType<string | null, string>>(schema: Schema) {
  return z
    .string()
    .trim()
    .nullable()
    .transform((value) => (value === "" ? null : value))
    .pipe(schema.nullable());
}

function text(min: number, max: number, message: string) {
  return z.string().min(min, message).max(max, `Use ${max} characters or fewer`);
}

/** "04173 222333", "+91 98765 43210" and "9876543210" all become +91 and ten digits. */
function tenDigits(value: string): string {
  const digits = value.replace(/[\s()-]/g, "");
  return digits.replace(/^(?:\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
}

/** The shop phone may be a landline with its STD code (DEC-72). */
const shopPhone = z
  .string()
  .max(20, "Enter a 10-digit number, with the STD code for a landline")
  .transform(tenDigits)
  .pipe(z.string().regex(/^[1-9]\d{9}$/, "Enter a 10-digit number, with the STD code for a landline"))
  .transform((digits) => `+91${digits}`);

const mobile = z
  .string()
  .max(20, "Enter a 10-digit mobile number")
  .transform(tenDigits)
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number"))
  .transform((digits) => `+91${digits}`);

const email = z.email("Enter a valid email").max(100);

/** Whole rupees, stored as paise (BR-034). */
function rupees(maxRupees: number) {
  return z
    .number("Enter an amount in rupees")
    .int("Use whole rupees")
    .min(0, "Can't be below ₹0")
    .max(maxRupees * PAISE_PER_RUPEE, `Up to ₹${maxRupees.toLocaleString("en-IN")}`)
    .refine((paise) => paise % PAISE_PER_RUPEE === 0, "Use whole rupees");
}

/** The same rule for a form, where the admin types rupees: gives paise. */
function rupeesTyped(maxRupees: number) {
  return z
    .number("Enter an amount in rupees")
    .int("Use whole rupees")
    .min(0, "Can't be below ₹0")
    .max(maxRupees, `Up to ₹${maxRupees.toLocaleString("en-IN")}`)
    .transform((value) => value * PAISE_PER_RUPEE);
}

// --- Sections of API-045 -------------------------------------------------------------

export const profileSectionSchema = z.strictObject({
  displayName: z
    .string()
    .trim()
    .pipe(text(2, 60, "Enter the shop name (2–60 characters)")),
  legalName: optional(text(2, 100, "Enter the legal name (2–100 characters)")),
  address: optional(text(5, 300, "Enter the address (at least 5 characters)")),
  phone: optional(shopPhone),
  whatsapp: optional(mobile),
  email: optional(email),
});

export const complianceSectionSchema = z.strictObject({
  fssaiNumber: optional(
    z
      .string()
      .transform((value) => value.replace(/\s/g, ""))
      .pipe(z.string().regex(FSSAI_PATTERN, "An FSSAI number has 14 digits")),
  ),
  /** Empty in V1: the shop is not GST-registered (DEC-26). */
  gstin: optional(
    z
      .string()
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(GSTIN_PATTERN, "Enter a valid 15-character GSTIN")),
  ),
  grievanceOfficer: z.strictObject({
    name: optional(text(2, 50, "Enter a name (2–50 characters)")),
    designation: optional(text(2, 50, "Enter a designation (2–50 characters)")),
    phone: optional(shopPhone),
    email: optional(email),
  }),
});

const time = z.string().regex(TIME_PATTERN, "Use a time like 08:00");

const dayHoursSchema = z.strictObject({
  day: z.number().int().min(0).max(6),
  closed: z.boolean(),
  open: time.nullable(),
  close: time.nullable(),
});

export const hoursSectionSchema = z
  .strictObject({
    weeklyHours: z.array(dayHoursSchema).length(7, "Give the hours of every day"),
    /** Orders from this time on are delivered from the next opening (BR-027). */
    sameDayCutoff: time,
    paused: z.boolean(),
    pauseMessage: optional(z.string().max(120, "Use 120 characters or fewer")),
  })
  .superRefine(({ weeklyHours, paused, pauseMessage }, context) => {
    if (new Set(weeklyHours.map(({ day }) => day)).size !== weeklyHours.length) {
      context.addIssue({ code: "custom", path: ["weeklyHours"], message: "Give each day once" });
    }
    weeklyHours.forEach(({ closed, open, close }, index) => {
      // "HH:mm" texts sort in time order.
      if (!closed && (open === null || close === null || close <= open)) {
        context.addIssue({
          code: "custom",
          path: ["weeklyHours", index, "close"],
          message: "Closing time must be after opening time",
        });
      }
    });
    if (paused && pauseMessage === null) {
      context.addIssue({
        code: "custom",
        path: ["pauseMessage"],
        message: "Write the message customers see",
      });
    }
  });

function isCalendarDate(date: string): boolean {
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

export const MAX_HOLIDAYS = 100;

export const holidaysSectionSchema = z
  .strictObject({
    holidays: z
      .array(
        z.strictObject({
          date: z.string().regex(DATE_PATTERN, "Choose a date").refine(isCalendarDate, "Choose a real date"),
          note: optional(z.string().max(100, "Use 100 characters or fewer")),
        }),
      )
      .max(MAX_HOLIDAYS, `Up to ${MAX_HOLIDAYS} holidays`),
  })
  .refine(({ holidays }) => new Set(holidays.map(({ date }) => date)).size === holidays.length, {
    path: ["holidays"],
    error: "Each date can be a holiday once",
  });

/** FR-026 with the ranges of DEC-73. 0 means "none" where the PRD says so. */
export const orderRulesSectionSchema = z.strictObject({
  minOrderPaise: rupees(2_000),
  maxPacksPerVariant: z
    .number("Enter a number")
    .int("Use a whole number")
    .min(1, "At least 1")
    .max(50, "Up to 50"),
  firstOrderCapPaise: rupees(10_000),
  maxOrdersPerMobilePerDay: z
    .number("Enter a number")
    .int("Use a whole number")
    .min(0, "0 or more")
    .max(20, "Up to 20"),
});

/** The Order rules form, in rupees. */
export const orderRulesFormSchema = z.strictObject({
  ...orderRulesSectionSchema.shape,
  minOrderPaise: rupeesTyped(2_000),
  firstOrderCapPaise: rupeesTyped(10_000),
});
export type OrderRulesFormInput = z.input<typeof orderRulesFormSchema>;
export type OrderRulesSection = z.output<typeof orderRulesSectionSchema>;

export const MAX_DELIVERY_CHARGE_RUPEES = 500;

/** The free-delivery threshold stays empty in V1 and is not offered (DEC-29, DEC-74). */
export const deliverySectionSchema = z.strictObject({
  chargeMode: z.enum(CHARGE_MODES),
  fixedChargePaise: rupees(MAX_DELIVERY_CHARGE_RUPEES),
});

export const deliveryFormSchema = z.strictObject({
  chargeMode: z.enum(CHARGE_MODES),
  fixedChargePaise: rupeesTyped(MAX_DELIVERY_CHARGE_RUPEES),
});
export type DeliveryFormInput = z.input<typeof deliveryFormSchema>;
export type DeliverySection = z.output<typeof deliveryFormSchema>;

export const MAX_POLICY_LENGTH = 20_000;

export const policiesSectionSchema = z.strictObject({
  terms: z.string().max(MAX_POLICY_LENGTH, "Use 20,000 characters or fewer"),
  privacy: z.string().max(MAX_POLICY_LENGTH, "Use 20,000 characters or fewer"),
  cancellation: z.string().max(MAX_POLICY_LENGTH, "Use 20,000 characters or fewer"),
  deliveryInfoIntro: z.string().max(2_000, "Use 2,000 characters or fewer"),
});

/** Empty until agreed with the CA (DEC-33). */
export const retentionSectionSchema = z.strictObject({
  retentionDays: z.number().int().min(30, "At least 30 days").max(3_650, "Up to 10 years").nullable(),
});

export type ProfileFormInput = z.input<typeof profileSectionSchema>;
export type ComplianceFormInput = z.input<typeof complianceSectionSchema>;
export type HoursFormInput = z.input<typeof hoursSectionSchema>;
export type PoliciesSection = z.output<typeof policiesSectionSchema>;

export const SETTINGS_SECTIONS = [
  "profile",
  "compliance",
  "hours",
  "holidays",
  "orderRules",
  "delivery",
  "policies",
  "retention",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** API-045: one or more sections, and the version they were read at (API §1.6). */
export const settingsPatchSchema = z
  .strictObject({
    version: z.number().int().min(0),
    profile: profileSectionSchema.optional(),
    compliance: complianceSectionSchema.optional(),
    hours: hoursSectionSchema.optional(),
    holidays: holidaysSectionSchema.optional(),
    orderRules: orderRulesSectionSchema.optional(),
    delivery: deliverySectionSchema.optional(),
    policies: policiesSectionSchema.optional(),
    retention: retentionSectionSchema.optional(),
  })
  .refine(
    (patch) => SETTINGS_SECTIONS.some((section) => patch[section] !== undefined),
    "Change at least one section",
  );
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
export type SettingsPatchInput = z.input<typeof settingsPatchSchema>;

// --- API-044: the settings as the admin sees them -------------------------------------

export const POLICY_PAGES = ["terms", "privacy", "cancellation"] as const;
export type PolicyPage = (typeof POLICY_PAGES)[number];

export const adminSettingsSchema = z.strictObject({
  version: z.number().int(),
  profile: z.strictObject({
    displayName: z.string(),
    legalName: z.string().nullable(),
    address: z.string().nullable(),
    phone: z.string().nullable(),
    whatsapp: z.string().nullable(),
    email: z.string().nullable(),
  }),
  compliance: z.strictObject({
    fssaiNumber: z.string().nullable(),
    gstin: z.string().nullable(),
    grievanceOfficer: z.strictObject({
      name: z.string().nullable(),
      designation: z.string().nullable(),
      phone: z.string().nullable(),
      email: z.string().nullable(),
    }),
  }),
  hours: z.strictObject({
    weeklyHours: z.array(dayHoursSchema),
    sameDayCutoff: z.string(),
    paused: z.boolean(),
    pauseMessage: z.string().nullable(),
  }),
  holidays: z.strictObject({
    holidays: z.array(z.strictObject({ date: z.string(), note: z.string().nullable() })),
  }),
  orderRules: orderRulesSectionSchema,
  delivery: z.strictObject({ chargeMode: z.enum(CHARGE_MODES), fixedChargePaise: z.number().int() }),
  policies: z.strictObject({
    terms: z.string(),
    privacy: z.string(),
    cancellation: z.string(),
    deliveryInfoIntro: z.string(),
    policyVersion: z.number().int(),
    /** Each page's last change, ISO 8601; null while a page still shows the starter draft (DEC-71). */
    updatedAt: z.strictObject({
      terms: z.string().nullable(),
      privacy: z.string().nullable(),
      cancellation: z.string().nullable(),
    }),
  }),
  retention: z.strictObject({ retentionDays: z.number().int().nullable() }),
  updatedAt: z.string(),
});
export type AdminSettings = z.infer<typeof adminSettingsSchema>;

// --- Delivery areas (API-046 to API-049, FR-025) --------------------------------------

const areaFields = {
  name: z
    .string()
    .trim()
    .pipe(text(2, 60, "Enter the area name (2–60 characters)")),
  pincode: optional(z.string().regex(PINCODE_PATTERN, "A pincode has 6 digits")),
  chargePaise: rupees(MAX_DELIVERY_CHARGE_RUPEES),
  active: z.boolean(),
};

export const deliveryAreaInputSchema = z.strictObject(areaFields);
export type DeliveryAreaInput = z.infer<typeof deliveryAreaInputSchema>;

/** The area dialog, in rupees. */
export const deliveryAreaFormSchema = z.strictObject({
  ...areaFields,
  chargePaise: rupeesTyped(MAX_DELIVERY_CHARGE_RUPEES),
});
export type DeliveryAreaFormValues = z.input<typeof deliveryAreaFormSchema>;

export const deliveryAreaUpdateSchema = z
  .strictObject({
    name: areaFields.name.optional(),
    pincode: areaFields.pincode.optional(),
    chargePaise: areaFields.chargePaise.optional(),
    active: areaFields.active.optional(),
    version: z.number().int().min(0),
  })
  .refine(
    (update) => Object.entries(update).some(([key, value]) => key !== "version" && value !== undefined),
    "Change at least one field",
  );
export type DeliveryAreaUpdate = z.infer<typeof deliveryAreaUpdateSchema>;

export const deliveryAreaIdParamsSchema = z.strictObject({ id: objectId });

export const deliveryAreaSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  pincode: z.string().nullable(),
  chargePaise: z.number().int(),
  active: z.boolean(),
  version: z.number().int(),
});
export type DeliveryAreaRecord = z.infer<typeof deliveryAreaSchema>;

export const deliveryAreaListSchema = z.strictObject({ items: z.array(deliveryAreaSchema) });
