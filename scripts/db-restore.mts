import { getEnv } from "@/server/env";

import { parseRestoreArguments, runMongoTool, sourceDatabaseOf, splitUri } from "./lib/backup";

/** Puts a backup file into the named database, replacing what is there (database §9.4). */
const { file, target } = parseRestoreArguments(process.argv.slice(2));
const source = sourceDatabaseOf(file);
const { server, options } = splitUri(getEnv().MONGODB_URI);

await runMongoTool("mongorestore", `${server}/${options}`, [
  `--archive=${file}`,
  "--gzip",
  "--drop",
  `--nsInclude=${source}.*`,
  `--nsFrom=${source}.*`,
  `--nsTo=${target}.*`,
]);
process.stdout.write(`Restored ${file} into "${target}".\n`);
