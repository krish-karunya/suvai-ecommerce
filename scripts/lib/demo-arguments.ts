import { PRODUCTION_DATABASE } from "./backup";

/** Demo data belongs in test databases; the real shop's needs a clear yes (database §9.1). */
export function checkSeedTarget(database: string, args: readonly string[]): void {
  if (database === PRODUCTION_DATABASE && !args.includes("--confirm-prod")) {
    throw new Error(
      "This would put demo products in the real shop. Add --confirm-prod if it is not open yet.",
    );
  }
}

/** True when the command names the database it should clean: `--confirm suvai_dev`. */
export function isRemovalConfirmed(database: string, args: readonly string[]): boolean {
  const at = args.indexOf("--confirm");
  if (at === -1) {
    return false;
  }
  if (args[at + 1] !== database) {
    throw new Error(`The connected database is "${database}". Use: --confirm ${database}`);
  }
  return true;
}

/** One "name: count" line for each part that isn't empty. */
export function formatCounts(counts: Record<string, number>): string {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => `  ${name}: ${count}\n`)
    .join("");
}
