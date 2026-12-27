/**
 * Keeps SANITY_API_TOKEN working on the owner's own computer, so Sanity and the shop stay connected.
 *
 * Used twice: before `npm run dev` starts (scripts/sanity-token.ts), and inside the running server, which
 * checks every ten minutes and whenever Sanity refuses the token, then switches to a new one without a restart.
 * A new Editor token is made with the Sanity CLI, which must be logged in on this computer once
 * (`npx sanity login` in studio/), and saved in the shop database (server/secrets.ts), never in a file.
 * The live server reads the same saved token, and reads it again whenever Sanity refuses the one it has.
 *
 * Only tokens labelled "NOMAD local dev" are ever made or deleted. Making them only happens on this computer.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createClient } from '@sanity/client';
import { readStoredSecret, saveStoredSecret } from './secrets.js';

const LABEL = 'NOMAD local dev';
const projectId = process.env.SANITY_PROJECT_ID ?? 'mivmcb1n';
const dataset = process.env.SANITY_DATASET ?? 'production';
const root = process.cwd();
const studio = path.join(root, 'studio');

export const isOwnComputer = () => process.env.NODE_ENV !== 'production' && !process.env.RENDER;

export type Verdict = 'working' | 'missing' | 'refused' | 'unknown';

export async function checkToken(token: string | undefined): Promise<Verdict> {
  if (!token) return 'missing';
  const client = createClient({ projectId, dataset, apiVersion: '2025-02-19', useCdn: false, token });
  try {
    // Drafts are only visible to a valid token, so this is refused when the token is bad.
    await client.fetch('count(*[_id in path("drafts.**")][0...1])', {}, { perspective: 'raw' });
    return 'working';
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    return status === 401 || status === 403 ? 'refused' : 'unknown';
  }
}

/** Runs studio's own Sanity CLI with Node directly: no shell, so a label with spaces stays one argument. */
function sanity(args: string[]) {
  const cli = path.join(studio, 'node_modules', 'sanity', 'bin', 'sanity');
  return execFileSync(process.execPath, [cli, ...args], { cwd: studio, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
}

/** The secret in the CLI's answer. Its field name is not documented, so any string that looks like a token is taken. */
function findSecret(value: unknown): string | undefined {
  if (typeof value === 'string') return /^sk[A-Za-z0-9]{20,}$/.test(value) ? value : undefined;
  if (value && typeof value === 'object') for (const entry of Object.values(value)) {
    const found = findSecret(entry);
    if (found) return found;
  }
  return undefined;
}

/** The token saved in the database right now, which may be newer than the one this process started with. */
export async function savedToken(): Promise<string | undefined> {
  try {
    return await readStoredSecret('SANITY_API_TOKEN');
  } catch {
    return undefined;
  }
}

/** Old tokens made here, other than the new one, so they do not pile up in Sanity. */
function removeOldLocalTokens(keepId?: string) {
  try {
    const tokens = JSON.parse(sanity(['tokens', 'list', '--json', '-p', projectId])) as Array<{ id: string; label?: string }>;
    for (const token of tokens) {
      if (token.label?.startsWith(LABEL) && token.id !== keepId) sanity(['tokens', 'delete', token.id, '--yes', '-p', projectId]);
    }
  } catch {
    // Tidying is optional; the new token already works.
  }
}

/**
 * Makes sure a working token is saved in the database. Returns it, or undefined when none could be had.
 * A token that works is never replaced, so this makes nothing on an ordinary start.
 */
export async function ensureLocalToken(current: string | undefined, log: (message: string) => void = console.log): Promise<string | undefined> {
  if (!isOwnComputer()) return current;
  // Another run (the start-up check, or another server) may already have saved a newer one.
  const candidates = [...new Set([current, await savedToken()].filter((token): token is string => Boolean(token)))];
  let lastVerdict: Verdict = 'missing';
  for (const token of candidates) {
    lastVerdict = await checkToken(token);
    if (lastVerdict === 'working') return token;
    if (lastVerdict === 'unknown') {
      log('[sanity-token] Could not reach Sanity to check the token. Will try again later.');
      return current;
    }
  }

  log(`[sanity-token] The Sanity token is ${lastVerdict}. Making a new Editor token for this computer...`);
  return makeLocalToken(log, 0);
}

/**
 * Makes a new Editor token, saves it in the database, and deletes this computer's older tokens after `graceMs`,
 * so a server still holding the old one has time to finish what it is doing. Returns undefined if any step fails,
 * and then nothing is deleted.
 */
async function makeLocalToken(log: (message: string) => void, graceMs: number): Promise<string | undefined> {
  let answer: string;
  try {
    answer = sanity(['tokens', 'add', `${LABEL} ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, '--role', 'editor', '--json', '--yes', '-p', projectId]);
  } catch (error) {
    const detail = (error as { stderr?: string }).stderr?.trim().split('\n').at(-1) ?? '';
    log(`[sanity-token] Could not make a token. In studio/, run "npx sanity login" once. ${detail}`);
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(answer);
  } catch {
    parsed = answer.trim();
  }
  const token = findSecret(parsed);
  if (!token || await checkToken(token) !== 'working') {
    log('[sanity-token] Sanity made a token but it did not work. Try again with npm run sanity:token.');
    return undefined;
  }
  try {
    await saveStoredSecret('SANITY_API_TOKEN', token);
  } catch (error) {
    // Keep the old tokens: the new one could not be saved, so nothing else knows it.
    log(`[sanity-token] Could not save the new token in the database: ${error instanceof Error ? error.message : error}`);
    return token;
  }
  const keepId = (parsed as { id?: string }).id;
  if (graceMs > 0) setTimeout(() => removeOldLocalTokens(keepId), graceMs).unref();
  else removeOldLocalTokens(keepId);
  log('[sanity-token] New token saved in the shop database.');
  return token;
}

/** How often this computer replaces the token while the shop runs. 30 minutes, or SANITY_TOKEN_ROTATE_MINUTES (5 or more). */
export const rotateEveryMs = () => Math.max(5, Number(process.env.SANITY_TOKEN_ROTATE_MINUTES) || 30) * 60_000;

/** Replaces a working token with a new one. Old ones made here are deleted two minutes later. */
export async function rotateLocalToken(log: (message: string) => void = console.log): Promise<string | undefined> {
  if (!isOwnComputer()) return undefined;
  log('[sanity-token] Time for a fresh token...');
  return makeLocalToken(log, 2 * 60_000);
}
