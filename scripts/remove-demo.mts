import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";
import { countDemoData, DemoDataInUseError, removeDemoData } from "@/server/services/demo-data";

import { formatCounts, isRemovalConfirmed } from "./lib/demo-arguments";

/** Removes all demo data (FR-045). Without `--confirm <database>` it only shows what would go. */
async function main(): Promise<void> {
  const { connection } = await connectToDatabase();
  const { name } = connection;
  const confirmed = isRemovalConfirmed(name, process.argv.slice(2));

  const counts = confirmed ? await removeDemoData({ type: "SYSTEM" }) : await countDemoData();
  const list = formatCounts(counts);
  if (list === "") {
    process.stdout.write(`"${name}" has no demo data.\n`);
  } else if (confirmed) {
    process.stdout.write(`Removed from "${name}":\n${list}`);
  } else {
    process.stdout.write(
      `Demo data in "${name}":\n${list}Nothing was removed. To remove it: npm run demo:remove -- --confirm ${name}\n`,
    );
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  if (error instanceof DemoDataInUseError) {
    for (const { what, names } of error.uses) {
      process.stderr.write(`  ${what}: ${names.join(", ")}\n`);
    }
    process.stderr.write("Nothing was removed. Change these first, then try again.\n");
  }
  process.exitCode = 1;
} finally {
  await disconnectFromDatabase();
}
