#!/usr/bin/env node
// Downloads the TLC jar that tool.mjs pins into this skill's ignored .tools/ directory.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installedJarPath, isPinnedJar, JAR_URL, toolVersion } from "./tool.mjs";

const jarPath = installedJarPath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));

const response = await fetch(JAR_URL);
if (!response.ok) throw new Error(`${JAR_URL} returned HTTP ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
if (!isPinnedJar(bytes)) throw new Error(`${JAR_URL} does not match the SHA-256 digest that tool.mjs pins`);

fs.mkdirSync(path.dirname(jarPath), { recursive: true });
fs.writeFileSync(path.join(path.dirname(jarPath), ".gitignore"), "*\n");
fs.writeFileSync(jarPath, bytes);
console.log(JSON.stringify({ ok: true, toolVersion, jarPath }));
