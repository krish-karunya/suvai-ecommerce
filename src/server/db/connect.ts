import mongoose, { type ClientSession } from "mongoose";

import { getEnv } from "@/server/env";

/** Small pool: each serverless instance handles few requests at once, and the free cluster allows 500. */
const MAX_CONNECTIONS = 5;
/** Give up on an unreachable database well before the hosting time limit of a request. */
const CONNECT_TIMEOUT_MS = 8_000;

/**
 * The connection promise lives on `globalThis`, so warm serverless instances and
 * development reloads reuse one connection instead of opening new ones (SPIKE-3).
 */
const store = globalThis as typeof globalThis & { suvaiDatabase?: Promise<typeof mongoose> | undefined };

/** Connects on first use and reuses that connection afterwards. */
export async function connectToDatabase(): Promise<typeof mongoose> {
  store.suvaiDatabase ??= openConnection();
  return store.suvaiDatabase;
}

async function openConnection(): Promise<typeof mongoose> {
  const env = getEnv();
  const isDevelopment = env.NODE_ENV === "development";
  try {
    return await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: MAX_CONNECTIONS,
      serverSelectionTimeoutMS: CONNECT_TIMEOUT_MS,
      // Fail at once instead of queueing queries while there is no connection.
      bufferCommands: false,
      // Outside development, collections and indexes are made only by `npm run db:indexes`
      // (database §9.2), so a cold start does not repeat that work.
      autoCreate: isDevelopment,
      autoIndex: isDevelopment,
    });
  } catch (error) {
    // Let the next request try again.
    store.suvaiDatabase = undefined;
    throw error;
  }
}

export async function disconnectFromDatabase(): Promise<void> {
  store.suvaiDatabase = undefined;
  await mongoose.disconnect();
}

/**
 * Runs several writes as one: all are saved or none (database §8.2).
 * Pass `session` to every query inside. MongoDB may run `work` again after a
 * temporary conflict, so it must not do anything outside the database.
 */
export async function inTransaction<Result>(
  work: (session: ClientSession) => Promise<Result>,
): Promise<Result> {
  const { connection } = await connectToDatabase();
  return connection.transaction(work, {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
  });
}
