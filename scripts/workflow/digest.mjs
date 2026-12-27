import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function listFiles(target) {
  if (!fs.statSync(target).isDirectory()) return [target];
  return fs
    .readdirSync(target, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      // A link can change its target while this directory looks the same.
      if (!entry.isFile()) throw new Error(`${file} must be a regular file`);
      return file;
    });
}

export function digestPaths(baseDir, targets) {
  const files = new Map();
  for (const target of targets) {
    for (const file of listFiles(path.resolve(baseDir, target))) {
      files.set(path.relative(baseDir, file).split(path.sep).join("/"), file);
    }
  }
  if (files.size === 0) throw new Error("no files to digest");

  const hash = createHash("sha256");
  for (const name of [...files.keys()].sort()) {
    const content = fs.readFileSync(files.get(name));
    hash.update(`${name}\0${content.length}\0`);
    hash.update(content);
  }
  return `sha256:${hash.digest("hex")}`;
}
