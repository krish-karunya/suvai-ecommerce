import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";

import { DEMO_CUSTOMERS } from "./demo/shop";
import { checkSeedTarget, formatCounts } from "./lib/demo-arguments";
import { seedDemoData } from "./lib/seed-demo";

/** Loads the demo shop (FR-045). `npm run demo:remove` takes it out again. */
async function main(): Promise<void> {
  const { connection } = await connectToDatabase();
  checkSeedTarget(connection.name, process.argv.slice(2));
  const { created, settingsCreated, customerPassword } = await seedDemoData();
  process.stdout.write(`Demo data loaded into "${connection.name}":\n${formatCounts(created)}`);
  process.stdout.write(
    settingsCreated ? "Shop settings created.\n" : "Your existing shop settings were kept.\n",
  );
  const mobiles = DEMO_CUSTOMERS.map(({ mobile }) => mobile.replace("+91", "")).join(" or ");
  process.stdout.write(
    `To log in as a demo customer, use ${mobiles} with this password (shown only now): ${customerPassword}\n`,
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
