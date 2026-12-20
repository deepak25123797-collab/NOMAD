/**
 * The addresses allowed to sign in and order. Render always sets RENDER_EXTERNAL_URL to its
 * own address, so APP_ORIGIN is only needed for your own domain. Separate several with commas.
 */
export function readOrigins(...settings: Array<string | undefined>): Set<string> {
  const addresses = settings
    .flatMap((setting) => (setting ?? '').split(','))
    .map((address) => address.trim())
    .filter(Boolean);
  return new Set(addresses.map((address) => new URL(address.includes('://') ? address : `https://${address}`).origin));
}

const tenMinutes = 10 * 60 * 1000;

/** Render's free plan sleeps after 15 quiet minutes. Visiting our own address keeps it open. */
export function keepAwake(address: string, every = tenMinutes) {
  const visit = async () => {
    try {
      await fetch(new URL('/api/health', address), { signal: AbortSignal.timeout(30_000) });
    } catch {
      // The next visit tries again.
    }
  };
  const timer = setInterval(visit, every);
  timer.unref();
  return () => clearInterval(timer);
}
