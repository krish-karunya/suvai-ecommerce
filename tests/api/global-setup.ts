import { MongoMemoryReplSet } from "mongodb-memory-server-core";

import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    mongoServer: string;
  }
}

/**
 * Starts one temporary MongoDB for all database tests. It is a replica set, like Atlas,
 * because transactions need one. The program is downloaded on the first run and kept.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  project.provide("mongoServer", server.getUri());
  return async () => {
    await server.stop();
  };
}
