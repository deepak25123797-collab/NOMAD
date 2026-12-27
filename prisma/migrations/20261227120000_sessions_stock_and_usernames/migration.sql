-- Signed-in devices, so signing out ends the session on the server too.
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Usernames are unique whatever the capitals. Existing accounts get theirs filled in from the username.
ALTER TABLE "User" ADD COLUMN "usernameKey" TEXT;
UPDATE "User" SET "usernameKey" = lower("username");
ALTER TABLE "User" ALTER COLUMN "usernameKey" SET NOT NULL;
CREATE UNIQUE INDEX "User_usernameKey_key" ON "User"("usernameKey");

-- A password made by the owner is changed by the customer at their next sign-in.
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- Where each order's stock stands. Orders placed before this have no stock record in Sanity: open ones count as
-- taken and cancelled ones as already returned.
CREATE TYPE "StockState" AS ENUM ('TAKING', 'TAKEN', 'RETURNING', 'RETURNED');
ALTER TABLE "Order" ADD COLUMN "stockState" "StockState" NOT NULL DEFAULT 'TAKEN';
ALTER TABLE "Order" ADD COLUMN "stockHeld" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Order" SET "stockState" = 'RETURNED' WHERE "status" = 'CANCELLED';
CREATE INDEX "Order_stockState_updatedAt_idx" ON "Order"("stockState", "updatedAt");
