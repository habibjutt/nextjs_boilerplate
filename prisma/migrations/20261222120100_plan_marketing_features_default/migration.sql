-- Lists need a database default or a create without the list fails with a NOT NULL error.
ALTER TABLE "Plan" ALTER COLUMN "marketingFeatures" SET DEFAULT ARRAY[]::TEXT[];
