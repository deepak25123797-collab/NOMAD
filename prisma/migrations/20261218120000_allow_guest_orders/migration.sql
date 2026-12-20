-- Orders placed without an account have no user. Existing orders are unchanged.
ALTER TABLE "Order" ALTER COLUMN "userId" DROP NOT NULL;
