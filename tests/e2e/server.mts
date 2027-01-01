import { spawn } from "node:child_process";

import { MongoMemoryReplSet } from "mongodb-memory-server-core";

import { E2E_ADMIN, E2E_NEWCOMER, E2E_RESETTABLE, E2E_SIGN_IN } from "./accounts";

/**
 * Starts the production build with a temporary database for the end-to-end tests.
 * Playwright runs it as `server.mts <port>`.
 */
const port = process.argv[2] ?? "3100";

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const uri = new URL(mongo.getUri());
uri.pathname = "/suvai_e2e";
process.env.MONGODB_URI = uri.toString();

await prepareDatabase();

const server = spawn("npx", ["next", "start", "--port", port], { stdio: "inherit", detached: true });
let stopping = false;

async function stop(): Promise<void> {
  if (stopping) {
    return;
  }
  stopping = true;
  if (server.pid !== undefined && server.exitCode === null) {
    // The whole group: npx and the server it started.
    process.kill(-server.pid, "SIGTERM");
  }
  await mongo.stop();
  process.exit();
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
server.on("exit", () => void stop());

async function prepareDatabase(): Promise<void> {
  // Loaded only now, because the settings are read when these files are first used.
  const { connectToDatabase, disconnectFromDatabase } = await import("@/server/db/connect");
  const { hashPassword } = await import("@/server/auth/passwords");
  const { ALL_MODELS, AdminUserModel, AuthSessionModel, DeliveryAreaModel } =
    await import("@/server/db/models");

  await connectToDatabase();
  for (const model of ALL_MODELS) {
    await model.createCollection();
    await model.syncIndexes();
  }

  const passwordHash = await hashPassword(E2E_SIGN_IN.password);
  await AdminUserModel.create({
    _id: E2E_ADMIN.id,
    loginId: E2E_ADMIN.loginId,
    name: E2E_ADMIN.name,
    passwordHash,
    mustChangePassword: false,
  });
  for (const { loginId, name } of [E2E_SIGN_IN, E2E_NEWCOMER, E2E_RESETTABLE]) {
    const mustChangePassword = loginId === E2E_NEWCOMER.loginId;
    await AdminUserModel.create({ loginId, name, passwordHash, mustChangePassword });
  }
  // For saved addresses (FR-049).
  await DeliveryAreaModel.create([
    { name: "Gandhi Nagar", chargePaise: 3000 },
    { name: "Kosapalayam", chargePaise: 4000 },
  ]);
  const inOneDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await AuthSessionModel.create({
    _id: E2E_ADMIN.sessionId,
    accountType: "ADMIN",
    accountId: E2E_ADMIN.id,
    currentTokenHash: "0".repeat(64),
    lastUsedAt: new Date(),
    idleExpiresAt: inOneDay,
    absoluteExpiresAt: inOneDay,
    expiresAt: inOneDay,
  });
  await disconnectFromDatabase();
}
