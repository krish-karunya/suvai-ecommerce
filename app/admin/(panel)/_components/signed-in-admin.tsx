import Link from "next/link";

import { currentAdmin } from "@/server/auth/current-admin";
import { ADMIN_ACCOUNTS } from "@/ui/admin/admin-nav";
import { SignOutButton } from "@/ui/admin/sign-out-button";
import { Avatar } from "@/ui/components/avatar";

/** Bottom of the laptop menu: who is signed in, with a link to the accounts (A17). */
export async function SignedInAdmin() {
  const { name, loginId } = await currentAdmin();
  return (
    <div className="flex items-center gap-2 border-t border-white/14 pt-3.5">
      <Link
        href={ADMIN_ACCOUNTS}
        aria-label={`${name}, admin accounts`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 hover:bg-white/8"
      >
        <Avatar name={name} />
        <span className="min-w-0">
          <span className="block truncate font-bold text-white">{name}</span>
          <span className="block truncate text-caption font-normal">{loginId} · Admin</span>
        </span>
      </Link>
      <SignOutButton className="min-h-11 shrink-0 px-1 text-label font-bold text-white hover:underline" />
    </div>
  );
}
