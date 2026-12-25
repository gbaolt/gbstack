// Stands in for a test that needs exclusive use of a database. It fails if another test holds the lock.
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const lock = path.join(process.argv[2], "database.lock");
try {
  fs.closeSync(fs.openSync(lock, "wx"));
  await sleep(200);
  fs.unlinkSync(lock);
} catch {
  process.exitCode = 1;
}
