ALTER TABLE "User" ADD COLUMN "username" TEXT;

-- Existing accounts receive a stable username derived from their id.
UPDATE "User"
SET "username" = 'user_' || LOWER(REPLACE(SUBSTRING("id" FROM 1 FOR 12), '-', ''))
WHERE "username" IS NULL;

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
