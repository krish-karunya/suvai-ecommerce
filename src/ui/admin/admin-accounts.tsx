"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

import {
  adminAccountSchema,
  MAX_ADMINS,
  temporaryPasswordSchema,
  type AdminAccount,
} from "@/shared/schemas/admin";
import { Alert } from "@/ui/components/alert";
import { Avatar } from "@/ui/components/avatar";
import { Button } from "@/ui/components/button";
import { Chip } from "@/ui/components/chip";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/ui/components/dialog";
import { Spinner } from "@/ui/components/loading";
import { Refreshing } from "@/ui/components/refreshing";
import { Switch } from "@/ui/components/switch";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { useRefresh } from "@/ui/lib/use-refresh";

import { AddAdminPanel } from "./add-admin-panel";
import { ADMIN_PASSWORD, handleAdminSignInError } from "./admin-session";
import { CopyPassword } from "./copy-password";

/** `lastSignIn` is ready to show, in India time; null before the first sign-in. */
type Account = AdminAccount & { lastSignIn: string | null };

/** The list, with switches, password resets and the form for a new admin (A17, FR-022). */
export function AdminAccounts({ accounts }: { accounts: Account[] }) {
  const { refreshing, refresh } = useRefresh();
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string>();
  // The switch moves at once, and back again if the change is refused.
  const [, startSwitching] = useTransition();
  const [switching, setSwitching] = useOptimistic<{ id: string; active: boolean } | null>(null);
  const [resetting, setResetting] = useState<Account>();
  const placesLeft = MAX_ADMINS - accounts.length;

  function setActive(account: Account, active: boolean) {
    setProblem(undefined);
    startSwitching(async () => {
      setSwitching({ id: account.id, active });
      await saveActive(account, active);
      refresh();
    });
  }

  async function saveActive(account: Account, active: boolean) {
    try {
      await callApi({
        area: "admin",
        path: `/api/admin/admins/${account.id}`,
        method: "PATCH",
        body: { active, version: account.version },
        response: adminAccountSchema,
      });
    } catch (error) {
      if (!handleAdminSignInError(error)) {
        const othersActive = accounts.some((other) => other.active && !other.isYou);
        setProblem(
          error instanceof ApiError && error.code === "LAST_ADMIN" && othersActive
            ? "You can't disable your own account while signed in"
            : messageOf(error),
        );
      }
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-label font-normal text-ink-600">
          Up to {MAX_ADMINS} admins · all have full access
        </p>
        <Button
          size="sm"
          className="ml-auto"
          disabled={placesLeft <= 0 || adding}
          onClick={() => {
            setAdding(true);
          }}
        >
          <Plus aria-hidden />
          Add admin
        </Button>
      </div>

      {problem === undefined ? null : <Alert tone="problem" title={problem} />}

      <div className="flex flex-col gap-5 xl:flex-row-reverse xl:items-start">
        {adding ? (
          <AddAdminPanel
            placesLeft={placesLeft}
            onClose={() => {
              setAdding(false);
            }}
            onCreated={refresh}
          />
        ) : null}
        <Refreshing active={refreshing} className="grid flex-1 gap-4 lg:grid-cols-2">
          {accounts.map((account) => (
            <AccountCard
              key={account.id}
              account={switching?.id === account.id ? { ...account, active: switching.active } : account}
              busy={switching !== null}
              switching={switching?.id === account.id}
              onActiveChange={(active) => {
                setActive(account, active);
              }}
              onReset={() => {
                setResetting(account);
              }}
            />
          ))}
          <p className="rounded-lg bg-surface px-4 py-3.5 text-label font-normal text-ink-600 inset-ring inset-ring-line-200 lg:col-span-2">
            Passwords have at least 10 characters. After 5 wrong tries an account locks for 15 minutes.
            Sessions end after 12 hours without use.
          </p>
        </Refreshing>
      </div>

      {resetting ? (
        <ResetPasswordDialog
          account={resetting}
          onClose={() => {
            setResetting(undefined);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}

interface AccountCardProps {
  account: Account;
  busy: boolean;
  /** This is the account whose switch was just used. */
  switching: boolean;
  onActiveChange: (active: boolean) => void;
  onReset: () => void;
}

function AccountCard({ account, busy, switching, onActiveChange, onReset }: AccountCardProps) {
  const { id, name, loginId, active, isYou, mustChangePassword, lastSignIn } = account;
  return (
    <section
      aria-labelledby={`admin-${id}`}
      className="flex flex-col gap-3 rounded-xl bg-surface p-4.5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <Avatar name={name} className="size-11.5 text-h2" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 id={`admin-${id}`} className="min-w-0 font-display text-h2 wrap-anywhere">
              {name}
            </h2>
            {isYou ? <Chip tone="green">You</Chip> : null}
          </div>
          <p className="text-label font-normal wrap-anywhere text-ink-600">Login ID: {loginId}</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 pt-1.5 text-label font-bold">
          {switching ? <Spinner className="text-brand-700" /> : null}
          <Switch
            checked={active}
            disabled={busy}
            onCheckedChange={onActiveChange}
            aria-label={`${name} is active`}
          />
          {active ? "Active" : "Disabled"}
        </label>
      </div>
      <p className="text-label font-normal text-ink-600">
        {lastSignIn === null ? "Not signed in yet" : `Last sign-in: ${lastSignIn}`}
        {mustChangePassword ? " · has a temporary password" : ""}
      </p>
      {isYou ? (
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href={ADMIN_PASSWORD}>Change password</Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" className="self-start" onClick={onReset}>
          Reset password
        </Button>
      )}
    </section>
  );
}

function ResetPasswordDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const [password, setPassword] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    setProblem(undefined);
    try {
      const { temporaryPassword } = await callApi({
        area: "admin",
        path: `/api/admin/admins/${account.id}/reset-password`,
        method: "POST",
        response: temporaryPasswordSchema,
      });
      setPassword(temporaryPassword);
    } catch (error) {
      if (!handleAdminSignInError(error)) {
        setProblem(messageOf(error));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        {password === undefined ? (
          <>
            <DialogTitle>Reset the password of {account.name}?</DialogTitle>
            <DialogDescription>
              They are signed out everywhere and get a temporary password, which they change at the next
              sign-in.
            </DialogDescription>
            {problem === undefined ? null : <Alert tone="problem" title={problem} />}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="text">Cancel</Button>
              </DialogClose>
              <Button
                busy={busy}
                onClick={() => {
                  void reset();
                }}
              >
                {busy ? "Resetting…" : "Reset password"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>Give it to {account.name} now. It is shown only once.</DialogDescription>
            <CopyPassword password={password} />
            <DialogFooter>
              <DialogClose asChild>
                <Button>Done</Button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
