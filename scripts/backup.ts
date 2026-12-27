/**
 * Saves a copy of every table in the shop database to a .json.gz file on this computer, in
 * Documents/NOMAD backups (outside the project, so it can never be pushed to GitHub). It keeps the newest 14.
 *
 *   npm run db:backup             makes a copy now
 *   tsx scripts/backup.ts --daily only if the newest copy is over a day old (runs before `npm run dev`)
 *
 * The files hold customers' names, phone numbers and addresses: keep that folder private.
 * To bring a copy back, open it with any gzip tool; each table is a list of rows.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import dotenv from 'dotenv';
import pg from 'pg';
import { verifiedDatabaseUrl } from '../server/env.ts';

const KEEP = 14;
const DAY = 24 * 60 * 60 * 1000;
const folder = process.env.BACKUP_DIR ?? path.join(os.homedir(), 'Documents', 'NOMAD backups');
const daily = process.argv.includes('--daily');

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

const copies = () => fs.existsSync(folder)
  ? fs.readdirSync(folder).filter((name) => /^nomad-\d{4}-.*\.json\.gz$/.test(name)).sort()
  : [];

async function backUp() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
  const newest = copies().at(-1);
  if (daily && newest && Date.now() - fs.statSync(path.join(folder, newest)).mtimeMs < DAY) return;

  const client = new pg.Client({ connectionString: verifiedDatabaseUrl(process.env.DATABASE_URL), connectionTimeoutMillis: 15_000, query_timeout: 60_000 });
  await client.connect();
  try {
    // One snapshot, so rows that point at each other (orders and their items) always match.
    await client.query('begin transaction isolation level repeatable read read only');
    const { rows: tables } = await client.query<{ name: string }>(
      `select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`
    );
    const data: Record<string, unknown[]> = {};
    // The secrets table is left out, so no backup file ever holds a token (server/secrets.ts).
    for (const { name } of tables) {
      if (name === 'AppSecret') continue;
      data[name] = (await client.query(`select * from "${name.replaceAll('"', '""')}"`)).rows;
    }
    await client.query('commit');

    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `nomad-${new Date().toISOString().replace(/[:.]/g, '-')}.json.gz`);
    fs.writeFileSync(`${file}.part`, zlib.gzipSync(JSON.stringify({ madeAt: new Date().toISOString(), tables: data })));
    fs.renameSync(`${file}.part`, file);
    for (const old of copies().slice(0, -KEEP)) fs.rmSync(path.join(folder, old));
    const rows = Object.values(data).reduce((sum, list) => sum + list.length, 0);
    console.log(`[backup] Saved ${rows} rows from ${tables.length} tables to ${file}`);
  } finally {
    await client.end();
  }
}

// A backup problem is reported but never stops the shop from starting.
setTimeout(() => { console.warn('[backup] Took too long, skipped this time.'); process.exit(0); }, 90_000).unref();
await backUp().catch((error: unknown) => {
  console.warn('[backup] Skipped:', error instanceof Error ? error.message : error);
  if (!daily) process.exitCode = 1;
});
