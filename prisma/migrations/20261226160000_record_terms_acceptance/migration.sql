-- When each person agreed to the terms of service, and which version. Accounts made before this stay empty: they
-- agree to the terms each time they place an order (the line above the order button).
ALTER TABLE "User" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "termsVersion" TEXT;
