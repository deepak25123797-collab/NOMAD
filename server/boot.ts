/**
 * The server's starting point. It reads the secrets kept in the database (server/secrets.ts) into the
 * environment first, and only then loads the server, which reads them once when it is loaded.
 */
import './env.js';
import { loadStoredSecrets } from './secrets.js';

try {
  const loaded = await loadStoredSecrets();
  if (loaded.length) console.log(`[secrets] Read from the database: ${loaded.join(', ')}`);
} catch (error) {
  // The server's own checks then say clearly which setting is missing.
  console.error('[secrets] Could not read secrets from the database:', error instanceof Error ? error.message : error);
}

await import('./index.js');
