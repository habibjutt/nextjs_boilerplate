// Keeps .env and .env.example listing the same variables, so you can see everything the app can use.
// Usage: npm run env:check        (report only, exit 1 when they differ)
//        npm run env:check -- --fix   (rewrite .env in the layout of .env.example: your values stay,
//        missing variables are added in their section, the old file is saved as .env.backup)
// Only names are printed, never values.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";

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

if (process.argv.includes("--fix")) {
  // Every line must be blank, a comment or KEY=value. Anything else (a multi-line value) would be lost, so stop.
  const odd = envLines.findIndex((l) => l.trim() && !l.trim().startsWith("#") && !KEY.test(l));
  if (odd !== -1) {
    console.log(`.env line ${odd + 1} is not a comment or KEY=value. Fix it by hand first, nothing was changed.`);
    process.exit(1);
  }
  // A key that is set twice keeps its last line, which is the one dotenv uses
  const mine = new Map(envLines.flatMap((l) => (KEY.test(l) ? [[l.match(KEY)![1], l] as const] : [])));
  const out = exampleLines.map((l) => mine.get(l.match(KEY)?.[1] ?? "") ?? l);
  if (extra.length) out.push("# Only in this .env, not in .env.example", ...extra.map((k) => mine.get(k)!), "");

  const raw = readFileSync(".env", "utf8");
  const next = out.join(raw.includes("\r\n") ? "\r\n" : "\n");
  if (next !== raw) {
    copyFileSync(".env", ".env.backup");
    writeFileSync(".env", next);
    console.log("Rewrote .env in the layout of .env.example. The old file is .env.backup.");
  }
  if (missing.length) console.log(`Added ${missing.length} to .env: ${missing.join(", ")}`);
  missing.length = 0;
}
if (missing.length) console.log(`Missing in .env (${missing.length}): ${missing.join(", ")}`);
if (extra.length) console.log(`Missing in .env.example (${extra.length}): ${extra.join(", ")}`);
if (!missing.length && !extra.length) console.log(`In sync: ${inExample.size} variables in both files.`);
process.exit(missing.length || extra.length ? 1 : 0);
