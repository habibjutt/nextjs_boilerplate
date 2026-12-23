-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastSignInAt" TIMESTAMP(3);

-- Existing users: the newest session still in the table is the best we know
UPDATE "User" u
SET "lastSignInAt" = s.newest
FROM (SELECT "userId", MAX("createdAt") AS newest FROM "Session" GROUP BY "userId") s
WHERE s."userId" = u.id;
