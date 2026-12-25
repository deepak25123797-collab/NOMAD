/**
 * Locks and unlocks database backups with BACKUP_PASSPHRASE, so a copy stored on GitHub (this repo is public)
 * is useless to anyone without the passphrase. AES-256-GCM, with the key made from the passphrase by scrypt.
 * Uses only Node itself, so it runs the same on GitHub and on the owner's computer.
 *
 *   node scripts/backup-crypt.mjs lock   <plain file> <locked file>
 *   node scripts/backup-crypt.mjs unlock <locked file> <plain file>
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const MAGIC = Buffer.from('NOMADBK1');
const key = (passphrase, salt) => scryptSync(passphrase, salt, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });

export function lock(plain, passphrase) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(passphrase, salt), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

export function unlock(locked, passphrase) {
  if (!locked.subarray(0, 8).equals(MAGIC)) throw new Error('This is not a NOMAD backup file.');
  const salt = locked.subarray(8, 24);
  const iv = locked.subarray(24, 36);
  const tag = locked.subarray(36, 52);
  const decipher = createDecipheriv('aes-256-gcm', key(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(locked.subarray(52)), decipher.final()]);
  } catch {
    throw new Error('Wrong BACKUP_PASSPHRASE, or the file is damaged.');
  }
}

if (process.argv[1]?.endsWith('backup-crypt.mjs')) {
  const [action, from, to] = process.argv.slice(2);
  const passphrase = process.env.BACKUP_PASSPHRASE ?? '';
  if (!['lock', 'unlock'].includes(action) || !from || !to) {
    console.error('Use: node scripts/backup-crypt.mjs lock|unlock <from> <to>');
    process.exit(2);
  }
  if (passphrase.length < 20) {
    console.error('Set BACKUP_PASSPHRASE (at least 20 characters).');
    process.exit(2);
  }
  writeFileSync(to, (action === 'lock' ? lock : unlock)(readFileSync(from), passphrase));
  console.log(`${action === 'lock' ? 'Locked' : 'Unlocked'} ${from} -> ${to}`);
}
