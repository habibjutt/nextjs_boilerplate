import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { eraseEmailKeyedData } from "./privacy";

// Database only, no Stripe calls.
const domain = `privacy-${Date.now()}.example.com`;
const log = (email: string) => prisma.log.create({ data: { message: domain, metadata: JSON.stringify({ email }) } });
const code = (email: string) =>
  prisma.verification.create({ data: { identifier: `email-verification-otp-${email}`, value: "x", expiresAt: new Date() } });

after(async () => {
  await prisma.log.deleteMany({ where: { message: domain } });
  await prisma.verification.deleteMany({ where: { identifier: { endsWith: domain } } });
  await prisma.$disconnect();
});

test("erasing one address keeps the data of addresses that look like it", async () => {
  const others = [`jo.a_n@${domain}`, `axn@${domain}`]; // contains the address, and matches "_" as a wildcard
  for (const email of [`a_n@${domain}`, ...others]) await Promise.all([log(email), code(email)]);

  await eraseEmailKeyedData(`A_n@${domain}`);

  const logs = await prisma.log.findMany({ where: { message: domain } });
  assert.deepEqual(logs.map((l) => JSON.parse(l.metadata!).email).sort(), [...others].sort());
  const codes = await prisma.verification.findMany({ where: { identifier: { endsWith: domain } } });
  assert.deepEqual(codes.map((c) => c.identifier.replace("email-verification-otp-", "")).sort(), [...others].sort());
});
