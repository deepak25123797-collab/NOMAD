-- The bag and favourites move from the browser into the account, so they survive signing out. Existing accounts start empty.
ALTER TABLE "User" ADD COLUMN "bag" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "User" ADD COLUMN "saved" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
