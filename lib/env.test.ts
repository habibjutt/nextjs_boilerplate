import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { envSchema, parseEnv } from "./env";

const ok = { DATABASE_URL: "postgresql://u:p@localhost:5432/db", BETTER_AUTH_SECRET: "x".repeat(32) };

// Only used by docker-compose, the app never reads them
const COMPOSE_ONLY = ["PROJECT_NAME", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB", "DB_PORT", "APP_PORT", "MAIL_UI_PORT"];

test("schema and .env.example list the same variables", () => {
  const example = new Set(
    readFileSync(".env.example", "utf8").split(/\r?\n/).map((l) => l.match(/^\s*#?\s*([A-Z][A-Z0-9_]*)\s*=/)?.[1]).filter((k): k is string => !!k)
  );
  COMPOSE_ONLY.forEach((k) => example.delete(k));
  const schema = new Set(Object.keys(envSchema.shape).filter((k) => k !== "NODE_ENV"));
  assert.deepEqual([...example].filter((k) => !schema.has(k)), [], "in .env.example but not in lib/env.ts");
  assert.deepEqual([...schema].filter((k) => !example.has(k)), [], "in lib/env.ts but not in .env.example");
});

test("valid env passes and empty values count as unset", () => {
  const env = parseEnv({ ...ok, BETTER_AUTH_URL: "", S3_ENDPOINT: "", SMTP_PORT: "" });
  assert.equal(env.NEXT_PUBLIC_APP_URL, "http://localhost:3000");
});

test("missing database, short secret and bad URLs are all reported at once", () => {
  assert.throws(
    () => parseEnv({ BETTER_AUTH_SECRET: "short", NEXT_PUBLIC_APP_URL: "nope" }),
    (e: Error) => /DATABASE_URL/.test(e.message) && /BETTER_AUTH_SECRET/.test(e.message) && /NEXT_PUBLIC_APP_URL/.test(e.message)
  );
});

test("TRUSTED_ORIGINS must be a comma list of URLs", () => {
  assert.doesNotThrow(() => parseEnv({ ...ok, TRUSTED_ORIGINS: "https://www.example.com, https://preview.example.com/" }));
  assert.throws(() => parseEnv({ ...ok, TRUSTED_ORIGINS: "www.example.com" }), /TRUSTED_ORIGINS/);
});
