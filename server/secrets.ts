/**
 * Secrets kept in the shop database (table "AppSecret") instead of in files.
 *
 * Only the database address itself has to be given to the server (DATABASE_URL), because it is the key that
 * opens the database. Everything else the server needs to keep secret is read from here when it starts:
 *
 *   AUTH_SECRET        signs the sign-in cookie
 *   SANITY_API_TOKEN   lets the server change stock and settings in Sanity
 *
 * The table also keeps BACKUP_PASSPHRASE, for the owner's backup download (scripts/backup-get.mjs). The server
 * never loads that one.
 *
 * A value set in the environment (Render's settings, the GitHub checks) is used first, so a test run never
 * needs the table. The local and nightly backups leave this table's rows out.
 */
import pg from 'pg';
import { verifiedDatabaseUrl } from './env.js';

export const STORED_SECRETS = ['AUTH_SECRET', 'SANITY_API_TOKEN'] as const;
export type StoredSecret = (typeof STORED_SECRETS)[number];

async function withDatabase<T>(job: (client: pg.Client) => Promise<T>): Promise<T> {
  const address = process.env.DATABASE_URL;
  if (!address) throw new Error('DATABASE_URL must be configured.');
  const client = new pg.Client({ connectionString: verifiedDatabaseUrl(address), connectionTimeoutMillis: 15_000, query_timeout: 15_000 });
  await client.connect();
  try {
    return await job(client);
  } finally {
    await client.end().catch(() => undefined);
  }
}

const missingTable = (error: unknown) => (error as { code?: string }).code === '42P01';

/** The stored values, by name. Empty when the table does not exist yet (a database without the update). */
export async function readStoredSecrets(): Promise<Partial<Record<StoredSecret, string>>> {
  return withDatabase(async (client) => {
    try {
      const { rows } = await client.query<{ name: StoredSecret; value: string }>(
        'select name, value from "AppSecret" where name = any($1)', [STORED_SECRETS as unknown as string[]]);
      return Object.fromEntries(rows.filter((row) => row.value).map((row) => [row.name, row.value]));
    } catch (error) {
      if (missingTable(error)) return {};
      throw error;
    }
  });
}

export async function readStoredSecret(name: StoredSecret): Promise<string | undefined> {
  return (await readStoredSecrets())[name];
}

/** Any row by name, for the owner's scripts. */
export async function readNamedSecret(name: string): Promise<string | undefined> {
  return withDatabase(async (client) => {
    try {
      return (await client.query<{ value: string }>('select value from "AppSecret" where name = $1', [name])).rows[0]?.value || undefined;
    } catch (error) {
      if (missingTable(error)) return undefined;
      throw error;
    }
  });
}

export const saveStoredSecret = (name: StoredSecret, value: string) => saveNamedSecret(name, value);

export async function saveNamedSecret(name: string, value: string) {
  await withDatabase((client) => client.query(
    `insert into "AppSecret" (name, value, "updatedAt") values ($1, $2, now())
     on conflict (name) do update set value = excluded.value, "updatedAt" = now()`, [name, value]));
}

/**
 * Puts the stored secrets into process.env before the server is loaded. Neon can take a few seconds to wake,
 * so it tries a few times. Returns the names it loaded, for the start-up log (never the values).
 */
export async function loadStoredSecrets(tries = 5): Promise<StoredSecret[]> {
  const wanted = STORED_SECRETS.filter((name) => !process.env[name]);
  if (wanted.length === 0) return [];
  for (let attempt = 1; ; attempt++) {
    try {
      const stored = await readStoredSecrets();
      const loaded = wanted.filter((name) => stored[name]);
      for (const name of loaded) process.env[name] = stored[name];
      return loaded;
    } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
  }
}
