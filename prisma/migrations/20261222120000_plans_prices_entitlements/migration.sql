-- Plans become admin-managed: one Plan owns up to two PlanPrice rows (month, year),
-- plus per-plan feature values (entitlements) and trial settings.
-- Existing rows are converted: old Plan rows that share a Stripe product are merged into one plan.

-- 1. Plan: new columns
ALTER TABLE "Plan"
  ADD COLUMN "slug" TEXT,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "isFree" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "trialDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "marketingFeatures" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "entitlements" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "trialEntitlements" JSONB;

UPDATE "Plan" SET "marketingFeatures" = "features";

-- 2. PlanPrice: one row per old Plan row
CREATE TABLE "PlanPrice" (
  "id" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "interval" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'usd',
  "stripePriceId" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlanPrice_pkey" PRIMARY KEY ("id")
);

INSERT INTO "PlanPrice" ("id", "planId", "interval", "amount", "currency", "stripePriceId", "isActive", "updatedAt")
SELECT 'pp_' || "id", "id", "interval", "amount", "currency", "stripePriceId", "isActive", CURRENT_TIMESTAMP FROM "Plan";

-- 3. Subscription: keep pointing at the exact price it was bought on
ALTER TABLE "Subscription"
  ADD COLUMN "planPriceId" TEXT,
  ADD COLUMN "trialEnd" TIMESTAMP(3),
  ADD COLUMN "canceledAt" TIMESTAMP(3);

UPDATE "Subscription" SET "planPriceId" = 'pp_' || "planId";

-- 4. Merge old Plan rows that share a Stripe product (monthly + yearly) into the one with the lowest id
UPDATE "PlanPrice" SET "planId" = k."keep"
FROM (SELECT "id", MIN("id") OVER (PARTITION BY "stripeProductId") AS "keep" FROM "Plan") k
WHERE "PlanPrice"."planId" = k."id" AND k."id" <> k."keep";

UPDATE "Subscription" SET "planId" = k."keep"
FROM (SELECT "id", MIN("id") OVER (PARTITION BY "stripeProductId") AS "keep" FROM "Plan") k
WHERE "Subscription"."planId" = k."id" AND k."id" <> k."keep";

DELETE FROM "Plan" WHERE "id" NOT IN (SELECT MIN("id") FROM "Plan" GROUP BY "stripeProductId");

-- 5. slug (unique) and sortOrder (by cheapest monthly equivalent, 1 = smallest; 0 is reserved for Free)
UPDATE "Plan" SET "slug" = s."slug"
FROM (
  SELECT "id",
    CASE WHEN row_number() OVER (PARTITION BY "base" ORDER BY "createdAt", "id") = 1
         THEN "base"
         ELSE "base" || '-' || row_number() OVER (PARTITION BY "base" ORDER BY "createdAt", "id") END AS "slug"
  FROM (
    SELECT "id", "createdAt",
      COALESCE(NULLIF(trim(both '-' from lower(regexp_replace("name", '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'plan') AS "base"
    FROM "Plan"
  ) b
) s
WHERE "Plan"."id" = s."id";

UPDATE "Plan" SET "sortOrder" = r."rn"
FROM (
  SELECT "planId", row_number() OVER (ORDER BY "monthly", "planId") AS "rn"
  FROM (
    SELECT "planId", MIN(CASE WHEN "interval" = 'year' THEN "amount" / 12 ELSE "amount" END) AS "monthly"
    FROM "PlanPrice" GROUP BY "planId"
  ) m
) r
WHERE "Plan"."id" = r."planId";

-- 6. Drop the old per-interval columns, tighten constraints
ALTER TABLE "Plan"
  DROP COLUMN "stripePriceId",
  DROP COLUMN "amount",
  DROP COLUMN "currency",
  DROP COLUMN "interval",
  DROP COLUMN "features",
  ALTER COLUMN "stripeProductId" DROP NOT NULL,
  ALTER COLUMN "slug" SET NOT NULL,
  ALTER COLUMN "marketingFeatures" DROP DEFAULT;

ALTER TABLE "Subscription" ALTER COLUMN "planPriceId" SET NOT NULL;

CREATE UNIQUE INDEX "Plan_slug_key" ON "Plan"("slug");
CREATE UNIQUE INDEX "Plan_stripeProductId_key" ON "Plan"("stripeProductId");
CREATE INDEX "Plan_sortOrder_idx" ON "Plan"("sortOrder");
CREATE UNIQUE INDEX "PlanPrice_stripePriceId_key" ON "PlanPrice"("stripePriceId");
CREATE INDEX "PlanPrice_planId_interval_isActive_idx" ON "PlanPrice"("planId", "interval", "isActive");
CREATE INDEX "Subscription_planPriceId_idx" ON "Subscription"("planPriceId");

ALTER TABLE "PlanPrice" ADD CONSTRAINT "PlanPrice_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planPriceId_fkey"
  FOREIGN KEY ("planPriceId") REFERENCES "PlanPrice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7. The Free plan: applies to anyone without a paid subscription. Admin sets its feature values.
INSERT INTO "Plan" ("id", "name", "slug", "description", "sortOrder", "isFree", "marketingFeatures", "updatedAt")
VALUES ('plan_free', 'Free', 'free', 'For getting started', 0, true, ARRAY[]::TEXT[], CURRENT_TIMESTAMP);

-- 8. Users: one trial per customer
ALTER TABLE "User" ADD COLUMN "trialUsedAt" TIMESTAMP(3);

-- 9. Stripe webhook events (dedupe key = Stripe event id)
CREATE TABLE "StripeEvent" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "error" TEXT,
  CONSTRAINT "StripeEvent_pkey" PRIMARY KEY ("id")
);
