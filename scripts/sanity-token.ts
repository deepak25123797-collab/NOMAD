/**
 * Runs before `npm run dev` (and as `npm run sanity:token`): makes sure the shop database holds a working Sanity
 * token, making a new one on this computer if needed. The running server keeps checking after that.
 * The work is in server/localToken.ts; the token is kept by server/secrets.ts, never in a file.
 */
import '../server/env.ts';
import { ensureLocalToken, isOwnComputer } from '../server/localToken.ts';

if (isOwnComputer()) {
  // Never stops the shop from starting.
  await ensureLocalToken(process.env.SANITY_API_TOKEN).catch((error: unknown) =>
    console.warn('[sanity-token] Skipped:', error instanceof Error ? error.message : error));
}
