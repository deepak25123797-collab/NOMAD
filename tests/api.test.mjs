/**
 * Checks the real API end to end: accounts, passwords, sessions, the saved bag, safety checks and speed headers.
 *
 *   npm run dev:api        (in one terminal)
 *   npm run test:api       (in another)
 *
 * API_URL picks another server (default http://localhost:3001). The test makes one account named qa_api_… and
 * removes it again at the end, whatever happens.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

const base = process.env.API_URL ?? 'http://localhost:3001';
const origin = 'http://localhost:5173';
const tag = Date.now().toString(36);
const account = { name: 'QA API Test', username: `qa_api_${tag}`, email: `qa_api_${tag}@example.com`, phone: '9800000002', password: 'QaApiTest2026x' };
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
let cookie = '';

/** Calls the API as the shop's own pages would, keeping the session cookie between calls. */
async function call(method, path, body, { headers = {}, withCookie = true } = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(withCookie && cookie ? { Cookie: cookie } : {}),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const set = response.headers.get('set-cookie');
  if (set && withCookie) cookie = set.split(';')[0];
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: response.status, headers: response.headers, json, setCookie: set };
}

const storedHash = async () => (await db.query('select "passwordHash" from "User" where email = $1', [account.email])).rows[0]?.passwordHash;

before(async () => {
  const health = await fetch(`${base}/api/health`).catch(() => null);
  assert.ok(health?.ok, `The API is not running at ${base}. Start it with npm run dev:api.`);
});

after(async () => {
  await db.query('delete from "User" where email = $1', [account.email]);
  await db.end();
});

describe('the server itself', () => {
  test('answers health checks and tags each request with an id', async () => {
    const { status, json, headers } = await call('GET', '/health');
    assert.equal(status, 200);
    assert.equal(json.status, 'ok');
    assert.match(headers.get('x-request-id') ?? '', /^[\w-]{8,}$/);
  });

  test('sends safety headers', async () => {
    const { headers } = await call('GET', '/health');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.ok(headers.get('content-security-policy'));
  });

  test('refuses changes sent from another website', async () => {
    const { status } = await call('POST', '/auth/login', { username: 'x', password: 'y' }, { headers: { Origin: 'https://evil.example' } });
    assert.equal(status, 403);
  });
});

describe('accounts and passwords', () => {
  test('a new account gets a private, HttpOnly session cookie', async () => {
    const { status, json, setCookie } = await call('POST', '/auth/register', account);
    assert.equal(status, 201, JSON.stringify(json));
    assert.equal(json.user.username, account.username);
    assert.equal(json.user.passwordHash, undefined, 'the password hash must never be sent out');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
  });

  test('the password is stored as Argon2id, never as the password itself', async () => {
    const hash = await storedHash();
    assert.match(hash, /^\$argon2id\$/);
    assert.ok(!hash.includes(account.password));
  });

  test('signing in works with the right password and not with a wrong one', async () => {
    assert.equal((await call('POST', '/auth/login', { username: account.username, password: 'WrongPass2026x' }, { withCookie: false })).status, 401);
    assert.equal((await call('POST', '/auth/login', { username: account.username, password: account.password })).status, 200);
    assert.equal((await call('GET', '/auth/me')).json.user.username, account.username);
  });

  test('an old bcrypt password still signs in and is upgraded to Argon2id', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    await db.query('update "User" set "passwordHash" = $1 where email = $2', [await bcrypt.hash(account.password, 10), account.email]);
    assert.equal((await call('POST', '/auth/login', { username: account.username, password: account.password })).status, 200);
    assert.match(await storedHash(), /^\$argon2id\$/);
  });

  test('bad account details are refused with a clear message, not a crash', async () => {
    const { status, json } = await call('POST', '/auth/register', { ...account, email: 'not-an-email' }, { withCookie: false });
    assert.equal(status, 400);
    assert.ok(json.error);
  });
});

describe('who can do what', () => {
  test('admin pages need an admin', async () => {
    assert.equal((await call('GET', '/admin/orders', undefined, { withCookie: false })).status, 401);
    assert.equal((await call('GET', '/admin/orders')).status, 403);
    assert.equal((await call('GET', '/admin/speed')).status, 403);
  });

  test('order lookups treat SQL as plain text', async () => {
    const { status } = await call('POST', '/orders/lookup', { orderNumber: "NP-1' OR '1'='1", phone: "9800000000' --" });
    assert.ok([400, 404].includes(status), `got ${status}`);
  });
});

describe('the saved bag and favourites', () => {
  const bag = Array.from({ length: 30 }, (_, index) => ({ productId: `qa-product-${index}`, size: 'M', colour: 'Black', quantity: 1 }));

  test('are kept in the account', async () => {
    assert.equal((await call('PUT', '/shopper', { bag, saved: ['qa-product-1'] })).status, 204);
    const { json } = await call('GET', '/shopper');
    assert.equal(json.bag.length, 30);
    assert.deepEqual(json.saved, ['qa-product-1']);
  });

  test('refuse more than the limits', async () => {
    assert.equal((await call('PUT', '/shopper', { bag: [...bag, bag[0]], saved: [] })).status, 400);
    assert.equal((await call('PUT', '/shopper', { bag: [{ ...bag[0], quantity: 999 }], saved: [] })).status, 400);
  });

  test('large answers are compressed, with Brotli when the browser accepts it', async () => {
    const response = await fetch(`${base}/api/shopper`, { headers: { Cookie: cookie, 'Accept-Encoding': 'br' } });
    assert.equal(response.headers.get('content-encoding'), 'br');
    const gzip = await fetch(`${base}/api/shopper`, { headers: { Cookie: cookie, 'Accept-Encoding': 'gzip' } });
    assert.equal(gzip.headers.get('content-encoding'), 'gzip');
  });

  test('are private to the person signed in', async () => {
    assert.equal((await call('GET', '/shopper', undefined, { withCookie: false })).status, 401);
  });
});

describe('signing out', () => {
  test('ends the session', async () => {
    const { setCookie } = await call('POST', '/auth/logout');
    assert.match(setCookie ?? '', /nomad_session=;|Expires=Thu, 01 Jan 1970/i);
    cookie = '';
    assert.equal((await call('GET', '/auth/me')).json?.user ?? null, null);
  });
});
