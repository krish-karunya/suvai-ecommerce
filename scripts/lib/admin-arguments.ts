import { parseArgs } from "node:util";

/** Reads `--login <id> --name <name>`; `name` only where the command needs it. */
export function parseAdminArguments(args: readonly string[]): { login: string; name?: string } {
  const { values } = parseArgs({
    args: [...args],
    options: { login: { type: "string" }, name: { type: "string" } },
  });
  if (!values.login) {
    throw new Error("Give the login ID, e.g. --login owner");
  }
  return { login: values.login, ...(values.name !== undefined && { name: values.name }) };
}
