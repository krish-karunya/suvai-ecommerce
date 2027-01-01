"use client";

import { createContext, useContext } from "react";

import type { SettingsPatchInput } from "@/shared/schemas/settings";

/** What a save gave: done, or messages for fields ("hours.weeklyHours.0.close") and the form. */
export type SaveOutcome =
  { saved: true } | { saved: false; fields: Record<string, string>; problem?: string };

export interface SettingsActions {
  /** Saves sections of API-045 with the version the page was read at. */
  saveSections: (sections: Omit<SettingsPatchInput, "version">) => Promise<SaveOutcome>;
  /** After a change made through another endpoint (delivery areas). */
  changed: (message: string) => void;
  /** Tabs tell the screen about unsaved changes, so leaving them can be confirmed. */
  setDirty: (dirty: boolean) => void;
}

export const SettingsContext = createContext<SettingsActions | null>(null);

export function useSettings(): SettingsActions {
  const actions = useContext(SettingsContext);
  if (!actions) {
    throw new Error("useSettings() is only for the Settings tabs");
  }
  return actions;
}
