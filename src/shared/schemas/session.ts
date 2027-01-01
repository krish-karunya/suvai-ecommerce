import { z } from "zod";

/** When the new access token is over (API-014, API-036). */
export const refreshResponseSchema = z.strictObject({ expiresAt: z.iso.datetime() });
