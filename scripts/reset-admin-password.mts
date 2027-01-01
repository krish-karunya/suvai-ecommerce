import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";
import { resetAdminPassword } from "@/server/services/admin-accounts";

import { parseAdminArguments } from "./lib/admin-arguments";

/** For when no other admin can help (FR-021, P-19): `npm run admin:reset-password -- --login owner`. */
async function main(): Promise<void> {
  const { login } = parseAdminArguments(process.argv.slice(2));
  const { connection } = await connectToDatabase();
  const temporaryPassword = await resetAdminPassword({ loginId: login }, { adminId: null });
  process.stdout.write(
    `New temporary password for "${login}" in "${connection.name}" (shown only now): ${temporaryPassword}\n` +
      "It has to be changed at the next sign-in. All devices of this admin were signed out.\n",
  );
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  await disconnectFromDatabase();
}
