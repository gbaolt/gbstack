// A formal check adapter whose search never ends within the one-second budget of the test.
export const toolVersion = "slow-solver 1.0.0";

export function prepare({ root }) {
  return { command: process.execPath, args: ["-e", "setTimeout(() => {}, 60_000)"], cwd: root };
}

export function classify() {
  return { outcome: "pass", reason: "the search finished" };
}
