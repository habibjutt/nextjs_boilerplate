// Keeps .env and .env.example listing the same variables, so you can see everything the app can use.
// Usage: npm run env:check        (report only, exit 1 when they differ)
//        npm run env:check -- --fix   (add the missing ones to .env, copying the example line)
// Only names are printed, never values.
import { readFileSync, appendFileSync, existsSync } from "node:fs";

const KEY = /^\s*([A-Z][A-Z0-9_]*)\s*=/;
const read = (f: string) => readFileSync(f, "utf8").replace(/^﻿/, "").split(/\r?\n/);
const keysOf = (lines: string[]) => new Set(lines.map((l) => l.match(KEY)?.[1]).filter((k): k is string => !!k));

if (!existsSync(".env")) {
  console.log("No .env file: copy .env.example to .env first.");
  process.exit(1);
}
const exampleLines = read(".env.example");
const envLines = read(".env");
const inExample = keysOf(exampleLines);
const inEnv = keysOf(envLines);
const missing = [...inExample].filter((k) => !inEnv.has(k));
const extra = [...inEnv].filter((k) => !inExample.has(k));

if (missing.length && process.argv.includes("--fix")) {
  const lines = exampleLines.filter((l) => missing.includes(l.match(KEY)?.[1] ?? ""));
  const eol = readFileSync(".env", "utf8").includes("\r\n") ? "\r\n" : "\n";
  appendFileSync(".env", `${eol}# Added from .env.example by npm run env:check -- --fix${eol}${lines.join(eol)}${eol}`);
  console.log(`Added ${missing.length} to .env: ${missing.join(", ")}`);
  missing.length = 0;
}
if (missing.length) console.log(`Missing in .env (${missing.length}): ${missing.join(", ")}`);
if (extra.length) console.log(`Missing in .env.example (${extra.length}): ${extra.join(", ")}`);
if (!missing.length && !extra.length) console.log(`In sync: ${inExample.size} variables in both files.`);
process.exit(missing.length || extra.length ? 1 : 0);
