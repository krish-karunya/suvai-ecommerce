import { Schema, type InferSchemaType } from "mongoose";

import { CHARGE_MODES } from "@/shared/enums";
import { DATE_PATTERN, TIME_PATTERN } from "@/shared/patterns";

import { defineModel, EMBEDDED, int, paise, RECORD_OPTIONS } from "../schema";

/** The one settings document. */
export const SHOP_SETTINGS_ID = "shop";

const DAYS_IN_WEEK = 7;
const MAX_CHARGE_PAISE = 50_000;

const dayHoursSchema = new Schema(
  {
    day: { ...int(0, DAYS_IN_WEEK - 1), required: true },
    closed: { type: Boolean, required: true, default: false },
    open: { type: String, match: TIME_PATTERN },
    close: { type: String, match: TIME_PATTERN },
  },
  EMBEDDED,
);

const holidaySchema = new Schema(
  { date: { type: String, match: DATE_PATTERN, required: true }, note: String },
  EMBEDDED,
);

const grievanceOfficerSchema = new Schema(
  { name: String, designation: String, phone: String, email: String },
  EMBEDDED,
);

/**
 * Database §4.2 (FR-020, FR-023 to FR-026, FR-043). Contact and compliance fields start
 * empty and are filled by the owner; FR-023 requires them before launch, which the
 * settings form checks (TASK-011).
 */
const schema = new Schema(
  {
    _id: { type: String, enum: [SHOP_SETTINGS_ID], default: SHOP_SETTINGS_ID },

    // Profile
    displayName: { type: String, required: true, default: "SUVAI" },
    legalName: String,
    address: String,
    phone: String,
    whatsapp: String,
    email: String,
    logoPublicId: String,

    // Compliance
    fssaiNumber: String,
    gstin: String,
    grievanceOfficer: grievanceOfficerSchema,

    // Hours
    weeklyHours: { type: [dayHoursSchema], required: true },
    holidays: { type: [holidaySchema], default: [] },
    sameDayCutoff: { type: String, match: TIME_PATTERN, required: true },
    paused: { type: Boolean, required: true, default: false },
    pauseMessage: String,

    // Order rules (P-18)
    minOrderPaise: { ...paise(), required: true, default: 0 },
    maxPacksPerVariant: { ...int(1), required: true, default: 10 },
    firstOrderCapPaise: { ...paise(), required: true, default: 1_00_000 },
    /** 0 means no daily limit (FR-026). */
    maxOrdersPerMobilePerDay: { ...int(0), required: true, default: 3 },

    // Delivery
    chargeMode: { type: String, enum: CHARGE_MODES, required: true, default: "FIXED" },
    fixedChargePaise: { ...paise(MAX_CHARGE_PAISE), required: true, default: 0 },
    /** Empty in V1: there is no free delivery (DEC-29). */
    freeDeliveryThresholdPaise: paise(),

    // Policies
    terms: { type: String, default: "" },
    privacy: { type: String, default: "" },
    cancellation: { type: String, default: "" },
    deliveryInfoIntro: { type: String, default: "" },
    /** When each policy page was last saved; absent while it shows the starter draft (DEC-71). */
    policyUpdatedAt: new Schema({ terms: Date, privacy: Date, cancellation: Date }, EMBEDDED),
    /** Goes up by one whenever the Terms or the Privacy Policy change (FR-012). */
    policyVersion: { ...int(1), required: true, default: 1 },

    /** Empty until agreed with the CA (DEC-33). */
    retentionDays: int(1),

    updatedBy: { type: Schema.Types.ObjectId, ref: "AdminUser" },
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  const days = new Set(this.weeklyHours.map(({ day }) => day));
  if (this.weeklyHours.length !== DAYS_IN_WEEK || days.size !== DAYS_IN_WEEK) {
    this.invalidate("weeklyHours", "needs each day of the week once");
  }
  this.weeklyHours.forEach(({ closed, open, close }, index) => {
    // "HH:mm" texts sort in time order.
    if (!closed && (!open || !close || close <= open)) {
      this.invalidate(`weeklyHours.${index}.close`, "must be after the opening time (FR-024)");
    }
  });
});

export type ShopSettings = InferSchemaType<typeof schema>;
export const ShopSettingsModel = defineModel("ShopSettings", schema, "shop_settings");
