// TLC adapter for check.mjs. Checks the one model configuration in ../model/.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const VERSION = "1.7.4";
const JAR_SHA256 = "936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88";

export const toolVersion = `TLC ${VERSION}`;
export const JAR_URL = `https://github.com/tlaplus/tlaplus/releases/download/v${VERSION}/tla2tools.jar`;

export function isPinnedJar(bytes) {
  return createHash("sha256").update(bytes).digest("hex") === JAR_SHA256;
}

export function installedJarPath(skillDir) {
  return path.join(skillDir, ".tools", "tla2tools.jar");
}

// TLC checks a state predicate under PROPERTY only in the initial states, so the section matters.
const PROPERTY_SECTIONS = {
  INVARIANT: "INVARIANT",
  INVARIANTS: "INVARIANT",
  PROPERTY: "PROPERTY",
  PROPERTIES: "PROPERTY",
};
const OTHER_SECTIONS = [
  "ACTION_CONSTRAINT", "ACTION_CONSTRAINTS", "ALIAS", "CHECK_DEADLOCK", "CONSTANT", "CONSTANTS", "CONSTRAINT",
  "CONSTRAINTS", "INIT", "NEXT", "POSTCONDITION", "SPECIFICATION", "SYMMETRY", "TYPE", "TYPE_CONSTRAINT", "VIEW",
];

/** Reads entries such as "INVARIANT TypeOK" from a plain .cfg file. Rejects any text that TLC could read differently. */
function enabledProperties(config) {
  const text = config.replaceAll("\r\n", "\n");
  if (/[^\x20-\x7e\t\n]/.test(text)) throw new Error("the .cfg file must hold only printable ASCII, tabs, and newlines");

  // Words inside a string or a comment are not directives. The first match wins, so each hides the other.
  const directives = text.replace(/"(?:\\.|[^"\\\n])*"|\\\*.*/g, " ");
  if (directives.includes("(*")) throw new Error("the .cfg file must use \\* comments, not (* *) comments");

  const enabled = new Set();
  let section = null;
  for (const word of directives.match(/\S+/g) ?? []) {
    if (Object.hasOwn(PROPERTY_SECTIONS, word)) section = PROPERTY_SECTIONS[word];
    else if (OTHER_SECTIONS.includes(word)) section = null;
    else if (section && !/^\w+$/.test(word)) throw new Error(`${word} is not a property name in the .cfg file`);
    else if (section) enabled.add(`${section} ${word}`);
  }
  return enabled;
}

export function prepare({ skillDir, evidenceDir, coverage }) {
  const modelDir = path.join(skillDir, "model");
  const configs = fs.readdirSync(modelDir).filter((name) => name.endsWith(".cfg"));
  if (configs.length !== 1) throw new Error(`model/ must hold exactly one .cfg file, found ${configs.length}`);

  // Without this check, TLC passes a configuration that no longer checks the promised property.
  const required = coverage.modelProperties;
  if (!Array.isArray(required) || required.length === 0) {
    throw new Error("coverage.json must list the promised properties in modelProperties, such as INVARIANT TypeOK");
  }
  const enabled = enabledProperties(fs.readFileSync(path.join(modelDir, configs[0]), "utf8"));
  const disabled = required.filter((entry) => !enabled.has(entry));
  if (disabled.length > 0) throw new Error(`${configs[0]} does not enable ${disabled.join(", ")}`);

  const jar = path.resolve(process.env.TLA2TOOLS_JAR || installedJarPath(skillDir));
  if (!fs.existsSync(jar)) {
    throw new Error(`${toolVersion} is not installed at ${jar}. Run scripts/install-tool.mjs or set TLA2TOOLS_JAR`);
  }
  if (!isPinnedJar(fs.readFileSync(jar))) throw new Error(`${jar} is not the pinned ${toolVersion} jar`);

  return {
    command: "java",
    args: [
      "-XX:+UseParallelGC",
      "-cp", jar,
      "tlc2.TLC",
      "-workers", "1", // One worker keeps the reported counterexample repeatable.
      "-metadir", path.join(evidenceDir, "states"),
      "-config", configs[0],
      path.basename(configs[0], ".cfg"),
    ],
    cwd: modelDir,
  };
}

// Exit codes come from tlc2.output.EC.ExitStatus in TLC 1.7.4.
const VIOLATIONS = {
  11: "TLC reached a deadlock",
  12: "TLC found a safety violation",
  13: "TLC found a temporal property violation",
  14: "TLC found an assertion violation",
};

export function classify({ exitCode, output }) {
  if (VIOLATIONS[exitCode]) return { outcome: "fail", reason: VIOLATIONS[exitCode] };
  if (exitCode !== 0) return { outcome: "inconclusive", reason: `TLC stopped with exit code ${exitCode}` };

  // Exit code 0 alone does not show that the search visited every state.
  const stats = output.match(/^\d+ states generated, (\d+) distinct states found, (\d+) states left on queue\./m);
  if (!output.includes("Model checking completed. No error has been found.") || !stats) {
    return { outcome: "inconclusive", reason: "TLC did not report a completed search" };
  }
  const [distinct, queued] = [Number(stats[1]), Number(stats[2])];
  if (queued > 0) return { outcome: "inconclusive", reason: `TLC left ${queued} states unexplored` };
  if (distinct === 0) return { outcome: "inconclusive", reason: "the model has no initial state" };
  return { outcome: "pass", reason: `TLC explored all ${distinct} distinct states of the model` };
}
