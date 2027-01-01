import { readFile } from "node:fs/promises";
import path from "node:path";

import { hash, verify } from "@node-rs/argon2";

/**
 * argon2id with the OWASP parameters (BR-043, architecture §6.2). argon2id is the library's
 * default, and the parameters are saved inside each hash, so raising them later is safe.
 */
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(normalise(password), ARGON2_OPTIONS);
}

export function isCorrectPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, normalise(password));
}

/** Phones and laptops can send the same Tamil or accented letter in two forms. */
function normalise(password: string): string {
  return password.normalize("NFC");
}

let decoyHash: Promise<string> | undefined;

/**
 * Takes as long as a real check. Without it, a quick refusal would tell a stranger that
 * a mobile number has no account here (FR-048).
 */
export async function pretendToCheckPassword(password: string): Promise<void> {
  decoyHash ??= hashPassword("no account uses this password");
  await isCorrectPassword(await decoyHash, password);
}

let commonPasswords: Promise<ReadonlySet<string>> | undefined;

async function loadCommonPasswords(): Promise<ReadonlySet<string>> {
  const file = path.join(process.cwd(), "data", "common-passwords.txt");
  return new Set((await readFile(file, "utf8")).split("\n").filter(Boolean));
}

/** On the list of the 10,000 most used passwords, in any mix of capitals (P-47). */
export async function isCommonPassword(password: string): Promise<boolean> {
  commonPasswords ??= loadCommonPasswords();
  return (await commonPasswords).has(password.toLowerCase());
}
