// Imported first, so every other module sees the loaded environment.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

/**
 * The owner's computer keeps DATABASE_URL in a Windows-locked file instead of in .env.local: Windows encrypts it
 * with the owner's own Windows login (DPAPI), so a copy of the file is useless on any other computer or account.
 * It lives outside the project folder, so it can never be committed. Set or remove it with `npm run vault`.
 * Everything else secret is kept in the database itself (server/secrets.ts).
 * Render and the GitHub checks give DATABASE_URL in their own settings and never use this.
 */
export const vaultFolder = path.join(process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), 'NOMAD', 'vault');
export const vaultFile = (name: string) => path.join(vaultFolder, `${name}.locked`);

const dpapi = (action: 'Protect' | 'Unprotect') => `
Add-Type -AssemblyName System.Security
$in = [Console]::In.ReadToEnd()
$bytes = if ('${action}' -eq 'Protect') { [Text.Encoding]::UTF8.GetBytes($in) } else { [Convert]::FromBase64String($in) }
$out = [Security.Cryptography.ProtectedData]::${action}($bytes, $null, 'CurrentUser')
if ('${action}' -eq 'Protect') { [Console]::Out.Write([Convert]::ToBase64String($out)) } else { [Console]::Out.Write([Text.Encoding]::UTF8.GetString($out)) }`;

/** Runs Windows' own encryption. The value goes in and out through pipes, never on a command line. */
export function windowsLock(action: 'Protect' | 'Unprotect', input: string): string {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', dpapi(action)], {
    input, encoding: 'utf8', timeout: 20_000, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
  });
}

export function readVault(name: string): string | undefined {
  if (process.platform !== 'win32' || !existsSync(vaultFile(name))) return undefined;
  try {
    return windowsLock('Unprotect', readFileSync(vaultFile(name), 'utf8').trim()).trim() || undefined;
  } catch {
    console.warn(`[vault] Could not unlock ${name}. Was it locked by a different Windows account?`);
    return undefined;
  }
}

if (!process.env.DATABASE_URL) {
  const fromVault = readVault('DATABASE_URL');
  if (fromVault) process.env.DATABASE_URL = fromVault;
}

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
