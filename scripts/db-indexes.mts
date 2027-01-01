import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";
import { ALL_MODELS } from "@/server/db/models";

/**
 * Creates the collections and brings their indexes in line with the models (database §9.2).
 * Indexes that are no longer in the models are removed. Safe to run again.
 */
async function main(): Promise<void> {
  const { connection } = await connectToDatabase();
  for (const model of ALL_MODELS) {
    await model.createCollection();
    const removed = await model.syncIndexes();
    const indexes = await model.listIndexes();
    const note = removed.length > 0 ? `, removed ${removed.join(", ")}` : "";
    process.stdout.write(`${model.collection.name}: ${indexes.length} indexes${note}\n`);
  }
  process.stdout.write(`Done: ${ALL_MODELS.length} collections in "${connection.name}".\n`);
}

try {
  await main();
} finally {
  await disconnectFromDatabase();
}
