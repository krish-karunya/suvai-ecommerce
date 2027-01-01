import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";

import { initSettings } from "./lib/init-settings";

/** Creates the shop settings with their starting values. Existing settings stay as they are. */
try {
  await connectToDatabase();
  const created = await initSettings();
  process.stdout.write(
    created ? "Shop settings created.\n" : "Shop settings exist already; nothing was changed.\n",
  );
} finally {
  await disconnectFromDatabase();
}
