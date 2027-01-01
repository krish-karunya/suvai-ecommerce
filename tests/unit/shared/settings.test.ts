import { describe, expect, it } from "vitest";

import {
  complianceSectionSchema,
  deliveryAreaFormSchema,
  deliveryAreaUpdateSchema,
  orderRulesFormSchema,
  profileSectionSchema,
} from "@/shared/schemas/settings";

const profile = { displayName: "SUVAI", legalName: "", address: "", phone: "", whatsapp: "", email: "" };

describe("shop profile (FR-023, DEC-70, DEC-72)", () => {
  it("keeps empty boxes as not filled in", () => {
    expect(profileSectionSchema.parse(profile)).toEqual({
      displayName: "SUVAI",
      legalName: null,
      address: null,
      phone: null,
      whatsapp: null,
      email: null,
    });
  });

  it("takes a mobile or a landline for the shop phone, and only a mobile for WhatsApp", () => {
    const parsed = profileSectionSchema.parse({
      ...profile,
      phone: "04173 222333",
      whatsapp: "+91 98765 43210",
    });
    expect(parsed.phone).toBe("+914173222333");
    expect(parsed.whatsapp).toBe("+919876543210");
    expect(profileSectionSchema.safeParse({ ...profile, whatsapp: "04173 222333" }).success).toBe(false);
  });

  it("checks the FSSAI number and the GSTIN", () => {
    const officer = { name: "", designation: "", phone: "", email: "" };
    const valid = complianceSectionSchema.parse({
      fssaiNumber: "1242 3456 7890 12",
      gstin: "",
      grievanceOfficer: officer,
    });
    expect(valid.fssaiNumber).toBe("12423456789012");
    expect(valid.gstin).toBeNull();
    const short = complianceSectionSchema.safeParse({
      fssaiNumber: "12345",
      gstin: "",
      grievanceOfficer: officer,
    });
    expect(short.error?.issues[0]?.message).toBe("An FSSAI number has 14 digits");
  });
});

describe("rupee forms (BR-034)", () => {
  it("turns whole rupees into paise", () => {
    expect(
      orderRulesFormSchema.parse({
        minOrderPaise: 150,
        maxPacksPerVariant: 10,
        firstOrderCapPaise: 0,
        maxOrdersPerMobilePerDay: 3,
      }),
    ).toEqual({
      minOrderPaise: 15_000,
      maxPacksPerVariant: 10,
      firstOrderCapPaise: 0,
      maxOrdersPerMobilePerDay: 3,
    });
  });

  it("refuses rupees and paise, amounts over the limit and an empty box", () => {
    const messages = (chargePaise: number) =>
      deliveryAreaFormSchema.safeParse({ name: "Gandhi Nagar", pincode: "", chargePaise, active: true }).error
        ?.issues[0]?.message;
    expect(messages(25.5)).toBe("Use whole rupees");
    expect(messages(501)).toBe("Up to ₹500");
    expect(messages(Number.NaN)).toBe("Enter an amount in rupees");
  });
});

describe("delivery area changes (API-048)", () => {
  it("needs a change besides the version", () => {
    expect(deliveryAreaUpdateSchema.safeParse({ version: 0 }).success).toBe(false);
    expect(deliveryAreaUpdateSchema.safeParse({ version: 0, active: false }).success).toBe(true);
  });
});
