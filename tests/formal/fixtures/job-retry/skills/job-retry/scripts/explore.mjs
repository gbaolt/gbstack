// Runs two real workers on one job under every order of their atomic steps.
// Usage: node explore.mjs <path to job-queue.mjs> <maxSchedules>
import path from "node:path";
import { pathToFileURL } from "node:url";

const WORKERS = ["w1", "w2"];
const [modulePath, maxSchedules] = [process.argv[2], Number(process.argv[3])];
const { runWorker } = await import(pathToFileURL(path.resolve(modulePath)));

/** Replays `prefix`, then takes the first option at every later choice. */
async function runSchedule(prefix) {
  let job = { status: "ready", attempts: 0 };
  let successes = 0;
  const pending = [];
  const choices = [];
  const trace = [];

  const step = (worker, name, outcomes) =>
    new Promise((resolve) => {
      for (const { label, apply } of outcomes) pending.push({ worker, name, label, apply, resolve });
    });

  const startWorker = (worker) => {
    const store = {
      read: () => step(worker, "read", [{ label: "", apply: () => ({ ...job }) }]),
      write: (next) => step(worker, "write", [{ label: next.status, apply: () => void (job = { ...next }) }]),
      compareAndSet: (expected, next) =>
        step(worker, "compareAndSet", [
          {
            label: next.status,
            apply: () => {
              const matches = job.status === expected.status && job.attempts === expected.attempts;
              if (matches) job = { ...next };
              return matches;
            },
          },
        ]),
    };
    const handleJob = () =>
      step(worker, "handleJob", [
        { label: "succeeds", apply: () => ((successes += 1), true) },
        { label: "fails", apply: () => false },
      ]);
    return runWorker(store, handleJob);
  };

  let returned = 0;
  let workerError = null;
  for (const worker of WORKERS) {
    startWorker(worker).then(
      () => (returned += 1),
      (error) => (workerError = error),
    );
  }

  while (true) {
    // Let every worker run until it waits for its next atomic step.
    await new Promise((resolve) => setImmediate(resolve));
    if (workerError) throw workerError;
    if (returned + new Set(pending.map(({ worker }) => worker)).size !== WORKERS.length) {
      throw new Error("a worker is waiting for something other than a controlled step");
    }
    if (successes > 1 || pending.length === 0) return { choices, trace, violated: successes > 1 };

    const chosen = prefix[choices.length] ?? 0;
    choices.push({ chosen, options: pending.length });
    const { worker, name, label, apply, resolve } = pending[chosen];
    trace.push(`${worker} ${name} ${label}`.trim());
    // Taking one outcome of a step discards the step's other outcomes.
    pending.splice(0, pending.length, ...pending.filter((option) => option.resolve !== resolve));
    resolve(apply());
  }
}

function nextPrefix(choices) {
  const last = choices.findLastIndex(({ chosen, options }) => chosen + 1 < options);
  if (last === -1) return null;
  return [...choices.slice(0, last).map(({ chosen }) => chosen), choices[last].chosen + 1];
}

let schedules = 0;
let prefix = [];
while (prefix && schedules < maxSchedules) {
  const { choices, trace, violated } = await runSchedule(prefix);
  schedules += 1;
  if (violated) {
    console.log(`VIOLATED after ${schedules} schedules\n${trace.join("\n")}`);
    process.exit(10);
  }
  prefix = nextPrefix(choices);
}

console.log(prefix ? `EXHAUSTED after ${schedules} schedules` : `EXPLORED all ${schedules} schedules`);
process.exit(prefix ? 20 : 0);
