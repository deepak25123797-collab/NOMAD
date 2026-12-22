/**
 * Keeps SANITY_API_TOKEN in .env.local working on this computer. Runs before `npm run dev`.
 *
 * If the token is missing or Sanity refuses it, a new Editor token is made with the Sanity CLI (which must be
 * logged in here: `npx sanity login` in studio/) and written into .env.local. A token that works is left alone,
 * so no new token is made on an ordinary start. Never runs on the live server.
 *
 * Only tokens labelled "NOMAD local dev" are ever made or deleted here. Others, such as the one the live
 * server uses, are never touched.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from '@sanity/client';
import dotenv from 'dotenv';

const root = path.resolve(import.meta.dirname, '..');
const envFile = path.join(process.env.SANITY_TOKEN_ENV_FILE ?? path.join(root, '.env.local'));
const studio = path.join(root, 'studio');
const projectId = process.env.SANITY_PROJECT_ID ?? 'mivmcb1n';
const dataset = process.env.SANITY_DATASET ?? 'production';
const LABEL = 'NOMAD local dev';

type Verdict = 'working' | 'missing' | 'refused' | 'unknown';

async function check(token: string | undefined): Promise<Verdict> {
  if (!token) return 'missing';
  const client = createClient({ projectId, dataset, apiVersion: '2025-02-19', useCdn: false, token });
  try {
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
  return execFileSync(process.execPath, [cli, ...args], { cwd: studio, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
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

function saveToken(token: string) {
  const line = `SANITY_API_TOKEN="${token}"`;
  const current = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
  const next = /^SANITY_API_TOKEN=.*$/m.test(current)
    ? current.replace(/^SANITY_API_TOKEN=.*$/m, line)
    : `${current}${current && !current.endsWith('\n') ? '\n' : ''}${line}\n`;
  writeFileSync(envFile, next);
}

/** Old tokens this script made, other than the new one. Tidied away so they do not pile up in Sanity. */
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

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.RENDER) return;
  dotenv.config({ path: envFile, quiet: true });
  const verdict = await check(process.env.SANITY_API_TOKEN);
  if (verdict === 'working') return;
  if (verdict === 'unknown') {
    console.warn('[sanity-token] Could not reach Sanity to check the token. Starting anyway.');
    return;
  }

  console.log(`[sanity-token] The Sanity token is ${verdict}. Making a new Editor token for this computer...`);
  let answer: string;
  try {
    const label = `${LABEL} ${new Date().toISOString().slice(0, 10)}`;
    answer = sanity(['tokens', 'add', label, '--role', 'editor', '--json', '--yes', '-p', projectId]);
  } catch (error) {
    const detail = (error as { stderr?: string }).stderr?.trim().split('\n').at(-1) ?? '';
    console.warn(`[sanity-token] Could not make a token. In studio/, run "npx sanity login", then start again. ${detail}`);
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(answer);
  } catch {
    parsed = answer.trim();
  }
  const token = findSecret(parsed);
  if (!token || await check(token) !== 'working') {
    console.warn('[sanity-token] Sanity made a token but it did not work. Add one by hand in .env.local.');
    return;
  }
  saveToken(token);
  removeOldLocalTokens((parsed as { id?: string }).id);
  console.log(`[sanity-token] New token saved in ${path.basename(envFile)}.`);
}

// Never stops the shop from starting.
await main().catch((error: unknown) => console.warn('[sanity-token] Skipped:', error instanceof Error ? error.message : error));
