import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export const PRODUCTION_DATABASE = "suvai_prod";

const DATABASE_PREFIX = "suvai_";
const FILE_NAME = /^suvai-([a-z0-9_]+)-\d{8}-\d{4}\.archive\.gz$/;
const DATABASE_NAME = /^[A-Za-z0-9_-]{1,63}$/;
const URI_PARTS = /^(mongodb(?:\+srv)?:\/\/[^/]+)\/([^/?]+)(\?.*)?$/;

/** "suvai_dev" at 1 Jan 2027, 6:05 PM in India → "suvai-dev-20270101-1805.archive.gz" (database §9.4). */
export function backupFileName(database: string, now: Date): string {
  const environment = database.startsWith(DATABASE_PREFIX)
    ? database.slice(DATABASE_PREFIX.length)
    : database;
  // The Swedish format is the one that reads YYYY-MM-DD HH:mm.
  const stamp = new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(now);
  return `suvai-${environment}-${stamp.replace(/[-:]/g, "").replace(" ", "-")}.archive.gz`;
}

/** The database a backup file was made from. */
export function sourceDatabaseOf(file: string): string {
  const environment = FILE_NAME.exec(path.basename(file))?.[1];
  if (environment === undefined) {
    throw new Error("Expected a file made by db:backup, like suvai-dev-20270101-1805.archive.gz");
  }
  return DATABASE_PREFIX + environment;
}

export function splitUri(uri: string): { server: string; database: string; options: string } {
  const match = URI_PARTS.exec(uri);
  if (!match?.[1] || !match[2]) {
    throw new Error("MONGODB_URI needs a database name");
  }
  return { server: match[1], database: match[2], options: match[3] ?? "" };
}

export interface RestoreRequest {
  file: string;
  target: string;
}

/** Reads `<file> --target <database> [--confirm-prod]` and refuses production without the flag. */
export function parseRestoreArguments(args: readonly string[]): RestoreRequest {
  const rest = [...args];
  const confirmed = take(rest, "--confirm-prod");
  const targetAt = rest.indexOf("--target");
  const target = targetAt === -1 ? undefined : rest.splice(targetAt, 2)[1];
  const [file, ...extra] = rest;

  if (!file || !target || extra.length > 0) {
    throw new Error("Use: npm run db:restore -- <file> --target <database>");
  }
  if (!DATABASE_NAME.test(target)) {
    throw new Error("The target must be a plain database name, like suvai_scratch");
  }
  if (target === PRODUCTION_DATABASE && !confirmed) {
    throw new Error("This would overwrite the real shop's data. Add --confirm-prod if you are sure.");
  }
  return { file, target };
}

function take(args: string[], flag: string): boolean {
  const at = args.indexOf(flag);
  if (at === -1) {
    return false;
  }
  args.splice(at, 1);
  return true;
}

/**
 * Runs mongodump or mongorestore. The connection string holds the password, so it goes
 * through a private temporary file instead of the command line, where other programs see it.
 */
export async function runMongoTool(tool: string, uri: string, args: readonly string[]): Promise<void> {
  const folder = await mkdtemp(path.join(tmpdir(), "suvai-"));
  const config = path.join(folder, "connection.yaml");
  try {
    await writeFile(config, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600 });
    await run(tool, ["--config", config, ...args]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function run(tool: string, args: readonly string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(tool, args, { stdio: "inherit" });
    child.on("error", (error: NodeJS.ErrnoException) => {
      reject(
        error.code === "ENOENT"
          ? new Error(`${tool} was not found. Install the free "MongoDB Database Tools" and try again.`)
          : error,
      );
    });
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${tool} stopped with an error (code ${String(code)})`));
      }
    });
  });
}
