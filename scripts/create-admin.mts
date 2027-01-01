import { z } from "zod";

import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";
import { createAdmin } from "@/server/services/admin-accounts";
import { createAdminSchema } from "@/shared/schemas/admin";
import { createTemporaryPassword } from "@/shared/temporary-password";

import { parseAdminArguments } from "./lib/admin-arguments";

/** Creates an admin account (FR-022): `npm run admin:create -- --login owner --name "Owner"`. */
async function main(): Promise<void> {
  const { login, name } = parseAdminArguments(process.argv.slice(2));
  const input = createAdminSchema.safeParse({
    loginId: login,
    name: name ?? "",
    temporaryPassword: createTemporaryPassword(),
  });
  if (!input.success) {
    throw new Error(z.prettifyError(input.error));
  }
  const { connection } = await connectToDatabase();
  await createAdmin(input.data, { adminId: null });
  process.stdout.write(
    `Admin "${input.data.loginId}" created in "${connection.name}".\n` +
      `Temporary password (shown only now): ${input.data.temporaryPassword}\n` +
      "It has to be changed at the first sign-in.\n",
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
