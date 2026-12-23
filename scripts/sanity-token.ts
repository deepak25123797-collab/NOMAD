/**
 * Runs before `npm run dev` (and as `npm run sanity:token`): makes sure .env.local has a working Sanity token
 * on this computer, making a new one if needed. The running server keeps checking after that.
 * The work is in server/localToken.ts.
 */
import dotenv from 'dotenv';
import { ensureLocalToken, isOwnComputer } from '../server/localToken.ts';

if (isOwnComputer()) {
  dotenv.config({ path: process.env.SANITY_TOKEN_ENV_FILE ?? '.env.local', quiet: true });
  // Never stops the shop from starting.
  await ensureLocalToken(process.env.SANITY_API_TOKEN).catch((error: unknown) =>
    console.warn('[sanity-token] Skipped:', error instanceof Error ? error.message : error));
}
