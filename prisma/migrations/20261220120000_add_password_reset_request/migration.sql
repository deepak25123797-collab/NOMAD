-- Set when a customer says they forgot their password, and cleared once they have a new one. Existing accounts are unchanged.
ALTER TABLE "User" ADD COLUMN "passwordResetAskedAt" TIMESTAMP(3);
