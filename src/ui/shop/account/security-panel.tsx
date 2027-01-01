"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { GOOGLE_START_PATH } from "@/shared/paths";
import type { Account } from "@/shared/schemas/account";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/ui/components/dialog";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { handleShopSignInError } from "../shop-session";
import { PasswordForm } from "./password-form";

interface SecurityPanelProps {
  account: Account;
  onChanged: (message: string) => void;
}

const CARD = "flex flex-col gap-3 rounded-lg bg-surface p-4 shadow-sm lg:p-6";

/** Password, log out of all devices, delete account (C18 Security, FR-048, FR-049, FR-051). */
export function SecurityPanel({ account, onChanged }: SecurityPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="password-title" className={CARD}>
        <h2 id="password-title" className="font-display text-h3">
          {account.hasPassword ? "Change password" : "Set a password"}
        </h2>
        {account.hasPassword ? null : (
          <p className="text-ink-600">Then you can also log in with your mobile number and this password.</p>
        )}
        <PasswordForm
          hasPassword={account.hasPassword}
          page="/account?tab=security"
          onDone={() => {
            onChanged(
              account.hasPassword
                ? "Password changed. Your other devices are logged out"
                : "Password set. You can now log in with your mobile number",
            );
          }}
        />
      </section>
      <LogOutEverywhere />
      <DeleteAccount account={account} />
    </div>
  );
}

function LogOutEverywhere() {
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function logOutAll() {
    setBusy(true);
    try {
      await callApi({
        area: "shop",
        path: "/api/account/logout-all",
        method: "POST",
        response: z.undefined(),
      });
      openFresh("/login");
    } catch (error) {
      if (!handleShopSignInError(error, "/account?tab=security")) {
        setProblem(messageOf(error));
        setBusy(false);
      }
    }
  }

  return (
    <section aria-labelledby="devices-title" className={CARD}>
      <h2 id="devices-title" className="font-display text-h3">
        Log out of all devices
      </h2>
      <p className="text-ink-600">Logs you out on every phone and computer, this one included.</p>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" className="self-start">
            Log out all
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Log out of all devices?</DialogTitle>
          <DialogDescription>
            You&apos;ll need to log in again on each phone and computer, this one too.
          </DialogDescription>
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Cancel</Button>
            </DialogClose>
            <Button
              busy={busy}
              onClick={() => {
                void logOutAll();
              }}
            >
              {busy ? "Logging out…" : "Log out all"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** The proof of a fresh Google sign-in comes back in the page's fragment (API-018). */
interface Reauth {
  token: string | null;
  failed: boolean;
}
const NO_REAUTH: Reauth = { token: null, failed: false };

function useGoogleReauth(): [Reauth, () => void] {
  const [reauth, setReauth] = useState<Reauth>(NO_REAUTH);
  useEffect(() => {
    const match = /^#reauth=(.+)$/.exec(window.location.hash);
    if (!match?.[1]) {
      return;
    }
    // Out of the address bar and the history at once.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    const value = match[1];
    queueMicrotask(() => {
      setReauth(value === "failed" ? { token: null, failed: true } : { token: value, failed: false });
    });
  }, []);
  return [
    reauth,
    () => {
      setReauth(NO_REAUTH);
    },
  ];
}

function DeleteAccount({ account }: { account: Account }) {
  const [reauth, clearReauth] = useGoogleReauth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const confirmsWithGoogle = !account.hasPassword;
  const isOpen = open || reauth.token !== null || reauth.failed;
  const googleHref = `${GOOGLE_START_PATH}?returnTo=${encodeURIComponent("/account?tab=security")}&reauth=1`;

  async function remove() {
    setProblem(undefined);
    setBusy(true);
    try {
      await callApi({
        area: "shop",
        path: "/api/account",
        method: "DELETE",
        body: confirmsWithGoogle
          ? { confirmText, ...(reauth.token !== null && { reauthToken: reauth.token }) }
          : { confirmText, password },
        response: z.undefined(),
      });
      openFresh("/?account=deleted");
    } catch (error) {
      setBusy(false);
      if (handleShopSignInError(error, "/account?tab=security")) {
        return;
      }
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        setProblem(confirmsWithGoogle ? "Please confirm with Google again" : "This password is not right");
      } else {
        setProblem(messageOf(error));
      }
    }
  }

  const canDelete =
    confirmText === "DELETE" && (confirmsWithGoogle ? reauth.token !== null : password.length > 0);

  return (
    <section aria-labelledby="delete-title" className={CARD}>
      <h2 id="delete-title" className="font-display text-h3 text-tomato-600">
        Delete account
      </h2>
      <p className="text-ink-600">
        Deleting removes your account and saved addresses. Past orders keep only the amounts, for the
        shop&apos;s records.
      </p>
      <Button
        variant="outline"
        className="self-start text-tomato-600 inset-ring-tomato-600 hover:bg-tomato-100"
        onClick={() => {
          setOpen(true);
        }}
      >
        Delete my account
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            clearReauth();
            setProblem(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This can&apos;t be undone. Your orders in progress must be delivered or cancelled first.
          </DialogDescription>
          {confirmsWithGoogle ? (
            reauth.token === null ? (
              <>
                {reauth.failed ? (
                  <Alert tone="problem" title="That Google account isn't linked to this account" />
                ) : null}
                <p>First confirm it&apos;s you with Google.</p>
                <Button asChild variant="outline">
                  <a href={googleHref}>Confirm with Google</a>
                </Button>
              </>
            ) : (
              <Alert tone="success" title="Confirmed with Google" />
            )
          ) : (
            <Field id="delete-password" label="Your password">
              {(control) => (
                <PasswordInput
                  {...control}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                  }}
                  autoComplete="current-password"
                />
              )}
            </Field>
          )}
          <Field id="delete-confirm" label="Type DELETE to confirm">
            {(control) => (
              <Input
                {...control}
                value={confirmText}
                onChange={(event) => {
                  setConfirmText(event.target.value);
                }}
                autoCapitalize="characters"
                autoComplete="off"
              />
            )}
          </Field>
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Keep my account</Button>
            </DialogClose>
            <Button
              variant="danger"
              busy={busy}
              disabled={!canDelete}
              onClick={() => {
                void remove();
              }}
            >
              {busy ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
