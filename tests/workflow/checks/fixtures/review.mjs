// Stands in for a code review. It leaves a file that slow-fixture.mjs waits for.
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

await sleep(100);
fs.writeFileSync(path.join(process.argv[2], "reviewed"), "");
