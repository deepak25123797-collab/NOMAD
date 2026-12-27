-- Secrets the server reads when it starts, instead of from files (server/secrets.ts).
CREATE TABLE "AppSecret" (
    "name" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSecret_pkey" PRIMARY KEY ("name")
);

-- The shop's limited login reads them, and the owner's computer saves a renewed Sanity token.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nomad_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "AppSecret" TO nomad_app;
  END IF;
END $$;
