"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { formatClock } from "@/shared/dates";
import { adminSettingsSchema, type AdminSettings, type DeliveryAreaRecord } from "@/shared/schemas/settings";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/ui/components/dialog";
import { Refreshing } from "@/ui/components/refreshing";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { cn } from "@/ui/lib/cn";
import { useRefresh } from "@/ui/lib/use-refresh";

import { handleAdminSignInError } from "../admin-session";
import { DataTab } from "./data-tab";
import { DeliveryTab } from "./delivery-tab";
import { HoursTab } from "./hours-tab";
import { PoliciesTab } from "./policies-tab";
import { ProfileTab } from "./profile-tab";
import { RulesTab } from "./rules-tab";
import { SettingsContext, type SaveOutcome, type SettingsActions } from "./settings-context";
import { SETTINGS_TABS, SETTINGS_TAB_NAMES, type SettingsTab } from "./tabs";

const FLASH_MS = 8_000;

interface SettingsScreenProps {
  settings: AdminSettings;
  areas: DeliveryAreaRecord[];
  adminName: string;
  initialTab: SettingsTab;
  /** The starter policy texts, for "Start again from the draft". */
  drafts: Record<"terms" | "privacy" | "cancellation", string>;
}

/**
 * A16 Settings: one tab at a time, each a form saved on its own. The page is read again
 * after every save, and a new version remounts the forms with what was saved.
 */
export function SettingsScreen({ settings, areas, adminName, initialTab, drafts }: SettingsScreenProps) {
  const { refreshing, refresh } = useRefresh();
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [flash, setFlash] = useState<string>();
  const [conflict, setConflict] = useState(false);
  const [leavingTo, setLeavingTo] = useState<SettingsTab>();
  const dirty = useRef(false);

  useEffect(() => {
    if (flash === undefined) {
      return;
    }
    const timer = window.setTimeout(() => {
      setFlash(undefined);
    }, FLASH_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [flash]);

  useEffect(() => {
    // Closing the tab or reloading with unsaved changes asks first.
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, []);

  const changed = useCallback(
    (message: string) => {
      setFlash(`${message} · change logged by ${adminName} at ${formatClock(new Date())}`);
      refresh();
    },
    [adminName, refresh],
  );

  const actions = useMemo<SettingsActions>(
    () => ({
      changed,
      setDirty: (value) => {
        dirty.current = value;
      },
      saveSections: async (sections): Promise<SaveOutcome> => {
        setConflict(false);
        try {
          await callApi({
            area: "admin",
            path: "/api/admin/settings",
            method: "PATCH",
            body: { version: settings.version, ...sections },
            response: adminSettingsSchema,
          });
          dirty.current = false;
          changed("Saved");
          return { saved: true };
        } catch (error) {
          if (handleAdminSignInError(error)) {
            return { saved: false, fields: {} };
          }
          if (error instanceof ApiError && error.code === "CONFLICT") {
            setConflict(true);
            return { saved: false, fields: {} };
          }
          return {
            saved: false,
            fields: error instanceof ApiError ? error.fields : {},
            problem: messageOf(error),
          };
        }
      },
    }),
    [changed, settings.version],
  );

  function open(next: SettingsTab) {
    if (next === tab) {
      return;
    }
    if (dirty.current) {
      setLeavingTo(next);
      return;
    }
    show(next);
  }

  function show(next: SettingsTab) {
    dirty.current = false;
    setLeavingTo(undefined);
    setTab(next);
    // The address keeps the tab, so a reload or a shared link opens it again.
    window.history.replaceState(null, "", next === "profile" ? "?" : `?tab=${next}`);
  }

  return (
    <SettingsContext value={actions}>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
        <h1 className="font-display text-h1 max-lg:sr-only">Settings</h1>
        <span className="text-caption text-ink-600">Changes are logged</span>
      </div>

      {conflict ? (
        <Alert
          tone="problem"
          title="Another admin saved settings after you opened this page"
          action={
            <Button
              size="sm"
              onClick={() => {
                dirty.current = false;
                setConflict(false);
                refresh();
              }}
            >
              Load their changes
            </Button>
          }
        >
          Your changes were not saved. Load the latest settings, then make your change again.
        </Alert>
      ) : null}

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-5">
        <nav aria-label="Settings" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
          <div
            role="tablist"
            aria-orientation="vertical"
            className="flex gap-2 lg:flex-col lg:gap-0.5 lg:rounded-lg lg:bg-surface lg:p-2.5 lg:shadow-sm"
          >
            {SETTINGS_TABS.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`settings-tab-${key}`}
                aria-selected={tab === key}
                aria-controls="settings-panel"
                onClick={() => {
                  open(key);
                }}
                className={cn(
                  "flex min-h-11 shrink-0 items-center rounded-full px-4 text-label whitespace-nowrap transition-colors lg:rounded-md lg:px-3",
                  tab === key
                    ? "bg-brand-100 font-extrabold text-brand-700"
                    : "bg-surface inset-ring inset-ring-line-200 hover:bg-brand-100 lg:bg-transparent lg:inset-ring-0",
                )}
              >
                {SETTINGS_TAB_NAMES[key]}
              </button>
            ))}
          </div>
        </nav>

        <Refreshing
          active={refreshing}
          role="tabpanel"
          id="settings-panel"
          aria-labelledby={`settings-tab-${tab}`}
        >
          <Panel
            key={`${tab}-${String(settings.version)}`}
            tab={tab}
            settings={settings}
            areas={areas}
            drafts={drafts}
          />
        </Refreshing>
      </div>

      <Dialog
        open={leavingTo !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setLeavingTo(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>Your changes on this tab have not been saved.</DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Keep editing</Button>
            </DialogClose>
            <Button
              variant="danger"
              onClick={() => {
                if (leavingTo) {
                  show(leavingTo);
                }
              }}
            >
              Discard changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {flash === undefined ? null : (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 py-1.5 pr-1.5 pl-5 text-caption font-bold text-white shadow-md lg:bottom-6"
        >
          <span>{flash}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              setFlash(undefined);
            }}
            className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </SettingsContext>
  );
}

interface PanelProps {
  tab: SettingsTab;
  settings: AdminSettings;
  areas: DeliveryAreaRecord[];
  drafts: SettingsScreenProps["drafts"];
}

function Panel({ tab, settings, areas, drafts }: PanelProps) {
  switch (tab) {
    case "profile":
      return <ProfileTab settings={settings} />;
    case "hours":
      return <HoursTab settings={settings} />;
    case "delivery":
      return <DeliveryTab settings={settings} areas={areas} />;
    case "rules":
      return <RulesTab settings={settings} />;
    case "policies":
      return <PoliciesTab settings={settings} drafts={drafts} />;
    case "data":
      return <DataTab settings={settings} />;
  }
}
