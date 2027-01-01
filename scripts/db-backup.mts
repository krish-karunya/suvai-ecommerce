import { mkdir } from "node:fs/promises";
import path from "node:path";

import { getEnv } from "@/server/env";

import { backupFileName, runMongoTool, splitUri } from "./lib/backup";

/** Saves the whole database to one file in backups/ (database §9.4, DEC-55). */
const uri = getEnv().MONGODB_URI;
const file = path.join("backups", backupFileName(splitUri(uri).database, new Date()));

await mkdir("backups", { recursive: true });
await runMongoTool("mongodump", uri, [`--archive=${file}`, "--gzip"]);
process.stdout.write(`Saved ${file}. It holds personal data: keep it private.\n`);
