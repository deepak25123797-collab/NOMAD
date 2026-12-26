// Imported first, so every other module sees the loaded environment.
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

/**
 * The database address with the server's certificate always checked. Today the pg library already treats
 * sslmode=require as verify-full, but its next major version will treat it as "encrypt only", which lets someone
 * on the network pose as the database. Spelling out verify-full keeps the check through that upgrade. Addresses
 * without SSL (the CI database on localhost) are left alone.
 */
export function verifiedDatabaseUrl(address: string): string {
  const url = new URL(address);
  const mode = url.searchParams.get('sslmode');
  if (mode === 'require' || mode === 'prefer' || mode === 'verify-ca') url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}
