// Stands in for a slow test. It passes only after the review has finished, so a serial run times out.
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const reviewed = path.join(process.argv[2], "reviewed");
const deadline = Date.now() + 20_000;
while (!fs.existsSync(reviewed) && Date.now() < deadline) await sleep(20);
process.exitCode = fs.existsSync(reviewed) ? 0 : 1;
