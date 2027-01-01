"use client";

import { MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import {
  ADDRESS_LABEL_NAMES,
  MAX_SAVED_ADDRESSES,
  type AreaOption,
  type SavedAddress,
} from "@/shared/schemas/account";
import { Alert } from "@/ui/components/alert";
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
import { EmptyState } from "@/ui/components/empty-state";
import { callApi, messageOf } from "@/ui/lib/api";

import { handleShopSignInError } from "../shop-session";
import { AddressDialog } from "./address-dialog";

interface AddressesPanelProps {
  addresses: SavedAddress[];
  areas: AreaOption[];
  onChanged: (message: string) => void;
}

type Editing = { mode: "add" } | { mode: "edit"; address: SavedAddress };

/** Saved addresses: up to 5, one default (C18 Addresses, FR-049, P-50). */
export function AddressesPanel({ addresses, areas, onChanged }: AddressesPanelProps) {
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<SavedAddress>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const isFull = addresses.length >= MAX_SAVED_ADDRESSES;

  async function remove(address: SavedAddress) {
    setProblem(undefined);
    setBusy(true);
    try {
      await callApi({
        area: "shop",
        path: `/api/account/addresses/${address.id}`,
        method: "DELETE",
        response: z.undefined(),
      });
      setDeleting(undefined);
      onChanged(`${ADDRESS_LABEL_NAMES[address.label]} address deleted`);
    } catch (error) {
      if (!handleShopSignInError(error, "/account")) {
        setProblem(messageOf(error));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="addresses-title" className="flex flex-col gap-3">
      <h2 id="addresses-title" className="sr-only">
        Saved addresses
      </h2>
      {addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No saved addresses yet"
          text="Save your home address once, and checkout fills it in for you."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {addresses.map((address) => (
            <li key={address.id} className="flex flex-col gap-1.5 rounded-lg bg-surface p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="font-extrabold">{ADDRESS_LABEL_NAMES[address.label]}</span>
                {address.isDefault ? <Chip tone="green">Default</Chip> : null}
                <div className="ml-auto flex">
                  <Button
                    size="sm"
                    variant="text"
                    aria-label={`Edit ${ADDRESS_LABEL_NAMES[address.label]} address`}
                    onClick={() => {
                      setEditing({ mode: "edit", address });
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="text"
                    className="text-tomato-600 hover:text-tomato-700"
                    aria-label={`Delete ${ADDRESS_LABEL_NAMES[address.label]} address`}
                    onClick={() => {
                      setProblem(undefined);
                      setDeleting(address);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              <p>
                {address.line}, {address.deliveryArea.name}
              </p>
              <p className="text-label font-normal text-ink-600">Landmark: {address.landmark}</p>
              {address.note === null ? null : (
                <p className="text-label font-normal text-ink-600">Note: {address.note}</p>
              )}
              {address.deliveryArea.active ? null : (
                <Alert tone="notice" title={`We no longer deliver to ${address.deliveryArea.name}`}>
                  Edit this address to choose another area. It can&apos;t be used at checkout.
                </Alert>
              )}
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        disabled={isFull || areas.length === 0}
        onClick={() => {
          setEditing({ mode: "add" });
        }}
      >
        <Plus aria-hidden />
        Add address
      </Button>
      <p className="text-caption text-ink-600">
        {isFull
          ? "You can save up to 5 addresses. Delete one to add another."
          : areas.length === 0
            ? "The shop isn't delivering to any area right now."
            : `Up to ${MAX_SAVED_ADDRESSES} addresses · delivery areas: ${areas.map(({ name }) => name).join(", ")}`}
      </p>

      {editing ? (
        <AddressDialog
          key={editing.mode === "edit" ? editing.address.id : "new"}
          address={editing.mode === "edit" ? editing.address : undefined}
          areas={areas}
          isFirst={addresses.length === 0}
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(undefined);
            }
          }}
          onSaved={() => {
            setEditing(undefined);
            onChanged("Address saved");
          }}
        />
      ) : null}

      <Dialog
        open={deleting !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Delete this address?</DialogTitle>
          <DialogDescription>
            {deleting ? `${deleting.line}, ${deleting.deliveryArea.name}. ` : ""}Orders already placed keep
            their address.
          </DialogDescription>
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Keep it</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (deleting) {
                  void remove(deleting);
                }
              }}
            >
              {busy ? "Deleting…" : "Delete address"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
