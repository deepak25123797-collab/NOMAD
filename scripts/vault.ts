/**
 * The owner's Windows-locked store for DATABASE_URL (see server/env.ts). Nothing here prints a value.
 *
 *   npm run vault -- set DATABASE_URL      paste the value when asked (or pipe it in), then press Enter
 *   npm run vault -- check DATABASE_URL    says whether it is stored and unlocks on this Windows account
 *   npm run vault -- remove DATABASE_URL
 */
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { readVault, vaultFile, vaultFolder, windowsLock } from '../server/env.ts';

const [action, name] = process.argv.slice(2);
if (!['set', 'check', 'remove'].includes(action ?? '') || !/^[A-Z_]+$/.test(name ?? '')) {
  console.error('Use: npm run vault -- set|check|remove DATABASE_URL');
  process.exit(2);
}
if (process.platform !== 'win32') throw new Error('The vault uses Windows encryption, so it only works on Windows.');

if (action === 'set') {
  const value = process.stdin.isTTY
    ? await new Promise<string>((resolve) => {
      const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
      // Hide what is pasted.
      (rl as unknown as { _writeToOutput: (text: string) => void })._writeToOutput = () => undefined;
      process.stdout.write(`Paste ${name} and press Enter: `);
      rl.question('', (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
    })
    : await new Promise<string>((resolve) => { let data = ''; process.stdin.on('data', (chunk) => { data += chunk; }).on('end', () => resolve(data)); });
  const clean = value.trim().replace(/^["']|["']$/g, '');
  if (!clean) throw new Error('Nothing was pasted.');
  mkdirSync(vaultFolder, { recursive: true });
  writeFileSync(vaultFile(name), windowsLock('Protect', clean));
  if (readVault(name) !== clean) throw new Error('Stored, but it did not unlock to the same value. Try again.');
  console.log(`${name} is locked to this Windows account in ${vaultFile(name)}`);
} else if (action === 'check') {
  const value = readVault(name);
  console.log(value ? `${name} is stored and unlocks (${value.length} characters).` : `${name} is not stored${existsSync(vaultFile(name)) ? ', or does not unlock on this account' : ''}.`);
} else {
  rmSync(vaultFile(name), { force: true });
  console.log(`${name} removed from the vault.`);
}
