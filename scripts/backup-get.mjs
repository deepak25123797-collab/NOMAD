/**
 * Downloads the newest nightly backup from GitHub (.github/workflows/backup.yml) and unlocks it into
 * Documents/NOMAD backups, next to the local daily copies. Needs the GitHub CLI signed in (`gh auth login`)
 * BACKUP_PASSPHRASE is read from the shop database (AppSecret table), or from the environment if set there.
 *
 *   npm run db:backup:get
 *
 * The result is a PostgreSQL custom-format file. To restore it into an empty database:
 *   pg_restore --no-owner --no-privileges -d "<connection string>" nomad-YYYY-MM-DD.dump
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../server/env.ts';
import { readNamedSecret } from '../server/secrets.ts';
import { unlock } from './backup-crypt.mjs';

const passphrase = process.env.BACKUP_PASSPHRASE || (await readNamedSecret('BACKUP_PASSPHRASE')) || '';
if (passphrase.length < 20) throw new Error('BACKUP_PASSPHRASE is not in the database (AppSecret table) or the environment.');

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const runs = JSON.parse(gh('run', 'list', '--workflow', 'backup.yml', '--status', 'success', '--limit', '1', '--json', 'databaseId,createdAt'));
if (!runs.length) throw new Error('No finished backup on GitHub yet. Start one under Actions > Database backup > Run workflow.');

const temp = mkdtempSync(path.join(os.tmpdir(), 'nomad-backup-'));
try {
  gh('run', 'download', String(runs[0].databaseId), '--name', 'nomad-database-backup', '--dir', temp);
  const locked = readdirSync(temp).find((name) => name.endsWith('.dump.locked'));
  if (!locked) throw new Error('The backup run has no backup file.');
  const folder = process.env.BACKUP_DIR ?? path.join(os.homedir(), 'Documents', 'NOMAD backups');
  mkdirSync(folder, { recursive: true });
  const target = path.join(folder, locked.replace(/\.locked$/, ''));
  writeFileSync(target, unlock(readFileSync(path.join(temp, locked)), passphrase));
  console.log(`Saved the backup from ${runs[0].createdAt} to ${target}`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
