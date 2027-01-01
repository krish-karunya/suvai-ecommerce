import { afterAll, beforeAll, beforeEach, inject, vi } from "vitest";

import { connectToDatabase, disconnectFromDatabase } from "@/server/db/connect";
import { ALL_MODELS } from "@/server/db/models";

/** Gives a test file its own empty database with the real indexes. Call it once at the top. */
export function setUpTestDatabase(name: string): void {
  beforeAll(async () => {
    const uri = new URL(inject("mongoServer"));
    uri.pathname = `/suvai_test_${name}`;
    vi.stubEnv("MONGODB_URI", uri.toString());
    await connectToDatabase();
    for (const model of ALL_MODELS) {
      await model.createCollection();
      await model.syncIndexes();
    }
  });

  beforeEach(async () => {
    await Promise.all(ALL_MODELS.map((model) => model.collection.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectFromDatabase();
    vi.unstubAllEnvs();
  });
}
