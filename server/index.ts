import { verifiedDatabaseUrl } from './env.js';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import compression from 'compression';
import { Pool } from 'pg';
import { SignJWT, jwtVerify } from 'jose';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import { accountRouter, TERMS_VERSION } from './account.js';
import { catalogRouter } from './catalog.js';
import { customersRouter, stillWaiting } from './customers.js';
import { keepAwake, readOrigins } from './hosting.js';
import { checkSanityToken, currentToken, sanityTokenState, switchToken, whenTokenRefused, whereNewerTokensAre } from './inventory.js';
import { ensureLocalToken, isOwnComputer, rotateEveryMs, rotateLocalToken } from './localToken.js';
import { readStoredSecret } from './secrets.js';
import { log, requestLog, speedReport } from './observability.js';
import { ordersRouter } from './orders.js';
import { startStockSweeper } from './stockSweeper.js';
import { checkPassword, dummyHash, guessableReason, hashPassword } from './passwords.js';
import { shopperRouter } from './shopper.js';
import { firstIssue, phoneSchema } from './validation.js';

const databaseUrl = process.env.DATABASE_URL;
const authSecret = process.env.AUTH_SECRET;
if (!databaseUrl) throw new Error('DATABASE_URL must be configured before starting the API.');
if (!authSecret || authSecret.length < 32) throw new Error('AUTH_SECRET must contain at least 32 characters. Keep it in the database (AppSecret table, see server/secrets.ts) or set it in the environment.');

// Time limits, so a stuck database answer cannot hold a request (and the person waiting) forever.
const pool = new Pool({ connectionString: verifiedDatabaseUrl(databaseUrl), connectionTimeoutMillis: 10_000, query_timeout: 20_000, idleTimeoutMillis: 30_000 });
// Neon closes connections that sit idle. Without this listener, Node treats that as an unhandled error and the whole shop stops.
pool.on('error', (error) => log('warn', 'Database connection dropped; a new one opens on the next request.', { error: error.name }));
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const app = express();
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
const sessionCookie = 'nomad_session';
const sessionDurationSeconds = 60 * 60 * 24 * 7;
const sessionSecret = new TextEncoder().encode(authSecret);
const allowedOrigins = readOrigins(process.env.APP_ORIGIN, process.env.RENDER_EXTERNAL_URL);
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
  // Sanity Studio on this computer, which signs in to the shop through its own address.
  allowedOrigins.add('http://localhost:3333');
  allowedOrigins.add('http://127.0.0.1:3333');
}
const clientDist = path.resolve(process.cwd(), 'dist');
const studioDist = path.resolve(process.cwd(), 'studio/dist');

app.disable('x-powered-by');
app.use(requestLog());
// Text answers (pages, scripts, styles, JSON) are sent compressed: Brotli when the browser accepts it, else gzip.
app.use(compression({ threshold: 1024 }));
// Standard browser protections: no framing (clickjacking), no MIME sniffing, HTTPS only, and a content policy that
// lets the shop load scripts only from itself, so injected script cannot run. Studio gets its own policy below.
const shopHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      // The fonts are served from the shop itself, so visitors' addresses are not sent to Google.
      fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://cdn.sanity.io'],
      connectSrc: ["'self'", 'https://*.sanity.io'],
      // Only the shop's own pages may frame it: Studio's Orders tab shows /admin in a frame. Other sites cannot (clickjacking).
      frameAncestors: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  },
  strictTransportSecurity: process.env.NODE_ENV === 'production' ? { maxAge: 31536000 } : false
});
// Studio's page has two small scripts of its own written into it. Only those two may run inline, named by their
// fingerprint, which changes with each Studio build; anything injected later has a different one and is refused.
function studioInlineScripts(): string[] {
  try {
    const page = readFileSync(path.join(studioDist, 'index.html'), 'utf8');
    return [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  } catch {
    return [];
  }
}
const studioHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // Studio's own files, the two scripts above, and Sanity's loader (core.sanity-cdn.com).
      scriptSrc: ["'self'", ...studioInlineScripts(), 'https://core.sanity-cdn.com'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", 'data:', 'https://*.sanity.io', 'https://*.sanity-cdn.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      connectSrc: ["'self'", 'https://*.sanity.io', 'wss://*.sanity.io', 'https://*.sanity-cdn.com'],
      workerSrc: ["'self'", 'blob:'],
      // The Orders tab shows the shop's /admin page in a frame.
      frameSrc: ["'self'"],
      frameAncestors: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false,
  strictTransportSecurity: process.env.NODE_ENV === 'production' ? { maxAge: 31536000 } : false
});
app.use((request, response, next) => (/^\/(studio|static)(\/|$)/.test(request.path) ? studioHeaders : shopHeaders)(request, response, next));
// Search engines must not list the admin or the API. This hides them from search results only: what keeps them
// safe is the sign-in check on every admin request (requireAdmin).
app.use((request, response, next) => {
  if (/^\/(studio|static|api)(\/|$)/.test(request.path)) response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});
// Without this, every visitor behind the host's proxy shares one rate limit.
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
if (proxyHops > 0) app.set('trust proxy', proxyHops);
app.use(express.json({ limit: '64kb' }));
// A ceiling for everything, so a bot cannot flood the API. Generous, because many phones in Nepal share one
// mobile network address. The stricter limits on sign-in, orders and lookups below still apply.
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  skip: (request) => request.path === '/health',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a minute.' }
}));
app.use((request, response, next) => {
  const origin = request.get('origin');
  if (request.method !== 'GET' && request.method !== 'HEAD' && (!origin || !allowedOrigins.has(origin))) {
    response.status(403).json({ error: 'Request origin is not allowed.' });
    return;
  }
  next();
});

// Everyone signs in before shopping, and many phones can share one mobile network address,
// so correct sign-ins do not use up the tries.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait 15 minutes.' }
});
// The limit above counts one connection. A password-guessing attack spread over many addresses is
// caught here instead, by counting wrong passwords for each account. It is set well above the limit for one
// connection, so a stranger typing someone's username cannot lock the real owner out after a few tries.
const accountLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skipSuccessfulRequests: true,
  keyGenerator: (request) => `login:${String(request.body?.username ?? '').trim().toLowerCase().slice(0, 254)}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many wrong passwords for this account. Please wait 15 minutes.' }
});
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many new accounts from this connection. Please wait 15 minutes.' }
});
const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait 15 minutes.' }
});

const passwordSchema = z.string()
  .min(8, 'Use at least 8 characters for the password.')
  .max(72, 'Use at most 72 characters for the password.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'That password is too long. Use a shorter one.')
  .regex(/[A-Z]/, 'Add a capital letter to the password.')
  .regex(/[a-z]/, 'Add a small letter to the password.')
  .regex(/[0-9]/, 'Add a number to the password.');

const accountSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(100, 'That name is too long.'),
  username: z.string().trim().min(3, 'Use at least 3 characters for the username.').max(30, 'Use at most 30 characters for the username.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Use only letters, numbers, - and _ in the username.'),
  email: z.string().trim().toLowerCase().max(254, 'That email address is too long.').email('Enter a valid email address.'),
  phone: phoneSchema
});
const registerSchema = accountSchema.extend({
  password: passwordSchema,
  // Both boxes on the sign-up form. Neither is ticked for them.
  acceptedTerms: z.literal(true, { error: 'Tick the box to agree to the terms of service and privacy policy.' }),
  confirmedAge: z.literal(true, { error: 'Tick the box to confirm you are 18 or older, or have your parent\'s or guardian\'s permission.' })
}).superRefine(({ password, name, username, email }, context) => {
  const reason = guessableReason(password, { name, username, email });
  if (reason) context.addIssue({ code: 'custom', path: ['password'], message: reason });
});
const loginSchema = z.object({
  username: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(72)
});
const profileUpdateSchema = accountSchema.extend({
  currentPassword: z.string().min(1, 'Enter your current password.').max(72),
  newPassword: passwordSchema.optional()
}).superRefine(({ newPassword, name, username, email }, context) => {
  const reason = newPassword && guessableReason(newPassword, { name, username, email });
  if (reason) context.addIssue({ code: 'custom', path: ['newPassword'], message: reason });
});
const accountFields = { id: true, name: true, username: true, email: true, phone: true, role: true, mustChangePassword: true } as const;
const signInFields = { ...accountFields, passwordHash: true, passwordResetAskedAt: true } as const;

/** Usernames ignore capitals: phones like to write "maya" as "Maya". The database keeps them unique that way too. */
const usernameKey = (username: string) => username.toLowerCase();
const findByUsername = (username: string) =>
  prisma.user.findUnique({ where: { usernameKey: usernameKey(username) }, select: signInFields });

const findByEmail = (email: string) =>
  prisma.user.findUnique({ where: { email: email.toLowerCase() }, select: signInFields });

/** People can sign in with either one. A username never has an @ in it. */
const findByLogin = (login: string) => login.includes('@') ? findByEmail(login) : findByUsername(login);

/**
 * Says which of the two cannot be used. Usernames are public, so a taken one is named. For an email the answer
 * does not say outright that an account exists, though trying many emails would still tell (only an emailed
 * sign-up link could hide that), which is why new accounts are limited per connection.
 */
async function takenBy(username: string, email: string, ownId?: string): Promise<string | null> {
  const [sameName, sameEmail] = await Promise.all([findByUsername(username), findByEmail(email)]);
  if (sameName && sameName.id !== ownId) return 'That username is taken. Please choose another one.';
  if (sameEmail && sameEmail.id !== ownId) return ownId
    ? 'That email address cannot be used. Check it, or use another one.'
    : 'That email address cannot be used for a new account. If you already have one, sign in, or tap "Forgot password".';
  return null;
}
const isDuplicate = (error: unknown) => typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

function setSessionCookie(response: express.Response, token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.setHeader('Set-Cookie', `${sessionCookie}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionDurationSeconds}${secure}`);
}

function clearSessionCookie(response: express.Response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.setHeader('Set-Cookie', `${sessionCookie}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function readCookie(request: express.Request, name: string): string | null {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;
  const cookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!cookie) return null;
  try {
    return decodeURIComponent(cookie.slice(name.length + 1));
  } catch {
    return null;
  }
}

/** Changes with the password, so a new password signs out every other device. */
const passwordMark = (passwordHash: string) => createHmac('sha256', sessionSecret).update(passwordHash).digest('base64url');

/**
 * Each sign-in is a row in Session, named inside the cookie. Signing out deletes the row, so the cookie stops
 * working at once, even a copy of it on another device.
 */
async function createSession(user: { id: string; passwordHash: string }) {
  const id = randomBytes(24).toString('base64url');
  await prisma.session.create({ data: { id, userId: user.id, expiresAt: new Date(Date.now() + sessionDurationSeconds * 1000) }, select: { id: true } });
  return new SignJWT({ mark: passwordMark(user.passwordHash) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setJti(id)
    .setIssuedAt()
    .setExpirationTime(`${sessionDurationSeconds}s`)
    .sign(sessionSecret);
}

/** The cookie's checked contents, or null if it is missing, forged or expired. */
async function readToken(request: express.Request) {
  const token = readCookie(request, sessionCookie);
  if (!token) return null;
  return jwtVerify(token, sessionSecret).then((result) => result.payload, () => null);
}

/** The signed-in account, read fresh from the database once per request however many checks ask for it. */
const sessions = new WeakMap<express.Request, ReturnType<typeof readSession>>();
function getSession(request: express.Request) {
  let session = sessions.get(request);
  if (!session) {
    session = readSession(request);
    sessions.set(request, session);
  }
  return session;
}

async function readSession(request: express.Request) {
  const payload = await readToken(request);
  if (!payload?.sub) return null;
  // Cookies made before sessions were stored have no id. They keep working until they expire, within a week.
  if (payload.jti) {
    const session = await prisma.session.findUnique({ where: { id: payload.jti }, select: { userId: true, expiresAt: true } });
    if (!session || session.userId !== payload.sub || session.expiresAt.getTime() <= Date.now()) return null;
  }
  const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { ...accountFields, passwordHash: true } });
  if (!user || payload.mark !== passwordMark(user.passwordHash)) return null;
  const { passwordHash: _secret, ...account } = user;
  return account;
}

async function requireAdmin(request: express.Request, response: express.Response, next: express.NextFunction) {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  if (session.role !== 'ADMIN') {
    response.status(403).json({ error: 'Administrator access is required.' });
    return;
  }
  next();
}

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.post('/api/auth/register', registerLimiter, async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: firstIssue(parsed.error, 'Invalid account details.') });
    return;
  }

  const { name, username, email, phone, password } = parsed.data;
  const taken = await takenBy(username, email);
  if (taken) {
    response.status(409).json({ error: taken });
    return;
  }
  const passwordHash = await hashPassword(password);
  try {
    const user = await prisma.user.create({
      data: { name, username, usernameKey: usernameKey(username), email, phone, passwordHash, termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION },
      select: accountFields
    });
    setSessionCookie(response, await createSession({ id: user.id, passwordHash }));
    response.status(201).json({ user });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    response.status(409).json({ error: 'That username or email address cannot be used. Please try another.' });
  }
});

app.post('/api/auth/login', authLimiter, accountLoginLimiter, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid username or password.' });
    return;
  }

  const { username: login, password } = parsed.data;
  const found = await findByLogin(login);
  const check = await checkPassword(password, found?.passwordHash ?? dummyHash);
  if (!found || !check.ok) {
    response.status(401).json({ error: 'Wrong username or password.' });
    return;
  }

  // An old bcrypt hash is replaced by an Argon2id one now that the password is known to be right.
  // They remembered it after all, so the owner has nothing left to do about a forgotten password either.
  const passwordHash = check.upgrade ?? found.passwordHash;
  if (check.upgrade || found.passwordResetAskedAt) {
    // Only if the password is still the one just checked: the owner may have set a new one a moment ago.
    const { count } = await prisma.user.updateMany({
      where: { id: found.id, passwordHash: found.passwordHash },
      data: { ...(check.upgrade ? { passwordHash: check.upgrade } : {}), passwordResetAskedAt: null }
    });
    if (count === 0) {
      response.status(401).json({ error: 'Wrong username or password.' });
      return;
    }
  }
  setSessionCookie(response, await createSession({ id: found.id, passwordHash }));
  const { passwordHash: _secret, passwordResetAskedAt: _asked, ...user } = found;
  response.json({ user });
});

/** Puts the customer on the owner's list in admin. The owner then sends a new password to the number on the account. */
app.post('/api/auth/forgot', forgotLimiter, async (request, response) => {
  const parsed = loginSchema.pick({ username: true }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Enter your username or email.' });
    return;
  }
  const found = await findByLogin(parsed.data.username);
  if (found?.role === 'CUSTOMER') await prisma.user.update({ where: { id: found.id }, data: { passwordResetAskedAt: new Date() }, select: { id: true } });
  // The same answer either way, so this cannot be used to find out who has an account.
  response.status(204).end();
});

app.get('/api/auth/me', async (request, response) => {
  const user = await getSession(request);
  if (!user) response.status(401).json({ error: 'Sign in to continue.' });
  else response.json({ user });
});

app.put('/api/auth/profile', authLimiter, async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to update your profile.' });
    return;
  }
  const parsed = profileUpdateSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: firstIssue(parsed.error, 'Profile details are invalid.') });
    return;
  }

  const { currentPassword, newPassword, ...details } = parsed.data;
  const current = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { passwordHash: true } });
  if (!(await checkPassword(currentPassword, current.passwordHash)).ok) {
    response.status(400).json({ error: 'Your current password is wrong.' });
    return;
  }
  const taken = await takenBy(details.username, details.email, session.id);
  if (taken) {
    response.status(409).json({ error: taken });
    return;
  }
  if (session.mustChangePassword && (!newPassword || newPassword === currentPassword)) {
    response.status(400).json({ error: 'Choose a new password of your own. The one the shop sent you stops working once you do.' });
    return;
  }
  const passwordHash = newPassword ? await hashPassword(newPassword) : current.passwordHash;
  try {
    // Saved only if the password is still the one just checked, so a password the owner set a moment ago
    // is never replaced by the old one. The password is written only when a new one is given.
    const { count } = await prisma.user.updateMany({
      where: { id: session.id, passwordHash: current.passwordHash },
      data: { ...details, usernameKey: usernameKey(details.username), ...(newPassword ? { passwordHash, mustChangePassword: false } : {}) }
    });
    if (count === 0) {
      response.status(409).json({ error: 'Your password was changed a moment ago. Sign in again, then save your details.' });
      return;
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: accountFields });
    // A new password signs out every other device. This one gets a fresh session.
    if (newPassword) await prisma.session.deleteMany({ where: { userId: user.id } });
    setSessionCookie(response, await createSession({ id: user.id, passwordHash }));
    response.json({ user });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    response.status(409).json({ error: 'That username or email address cannot be used. Please try another.' });
  }
});

app.post('/api/auth/logout', async (request, response) => {
  const payload = await readToken(request);
  if (payload?.jti) await prisma.session.deleteMany({ where: { id: payload.jti } });
  clearSessionCookie(response);
  response.status(204).end();
});

/**
 * A password the owner made (and sent over WhatsApp) only opens the account page until the customer chooses
 * their own. The shop's pages send them there too; this makes the server hold to it as well. The sign-in,
 * profile and sign-out routes above stay open.
 */
app.use('/api', async (request, response, next) => {
  if ((await getSession(request))?.mustChangePassword) {
    response.status(403).json({ error: 'Choose a new password of your own first, on your account page.' });
    return;
  }
  next();
});

app.use('/api/shopper', shopperRouter({ prisma, getSession }));
app.use('/api/account', accountRouter({ prisma, getSession, clearSession: clearSessionCookie }));
app.use('/api', ordersRouter({ prisma, getSession, requireAdmin }));
/** The numbers on the admin menu: what is waiting for the owner. */
app.get('/api/admin/waiting', requireAdmin, async (_request, response) => {
  const [orders, passwords] = await Promise.all([prisma.order.count({ where: { status: 'PENDING', stockState: { not: 'TAKING' } } }), prisma.user.count({ where: stillWaiting() })]);
  response.json({ orders, passwords, sanityToken: sanityTokenState() });
});
/** How fast the API answers: P50, P95 and P99 of recent requests, and the slowest routes. Shown in admin. */
app.get('/api/admin/speed', requireAdmin, (_request, response) => {
  response.set('Cache-Control', 'no-store').json(speedReport());
});
app.use('/api/admin/customers', customersRouter({ prisma, requireAdmin }));
app.use('/api/admin', catalogRouter(requireAdmin));
app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'Not found.' });
});

if (process.env.NODE_ENV === 'production') {
  app.use('/static', express.static(path.join(studioDist, 'static')));
  // Studio asks for the shop owner's sign-in itself (studio/components/ShopSignIn.tsx), and Sanity asks for its own.
  // Every order and customer request is still checked by the server, so the page holds nothing private.
  app.use('/studio', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  }, express.static(studioDist, { cacheControl: false }));
  app.get(/^\/studio(?:\/.*)?$/, (_request, response, next) => {
    response.sendFile(path.join(studioDist, 'index.html'), { cacheControl: false }, (error) => {
      if (error) next(error);
    });
  });
  // These names change with every build, so browsers can keep them. A missing one must be a 404, not the front page.
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y' }), (_request, response) => {
    response.status(404).end();
  });
  app.use(express.static(clientDist));
  app.get(/^\/(?!api(?:\/|$)).*/, (_request, response, next) => {
    response.sendFile(path.join(clientDist, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use((_error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  log('error', 'API request failed', { id: response.locals.requestId, error: _error instanceof Error ? _error.name : 'Unknown error type', detail: _error instanceof Error ? _error.message.slice(0, 200) : undefined });
  if (_error instanceof SyntaxError && 'status' in _error && _error.status === 400) {
    response.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (typeof _error === 'object' && _error !== null && 'status' in _error && _error.status === 413) {
    response.status(413).json({ error: 'That file is too large. Use a photo under 10 MB.' });
    return;
  }
  response.status(500).json({ error: 'Something went wrong. Please try again.' });
});

/**
 * The database must answer before the server takes visitors. On Render a new version only replaces the old one
 * once its health check passes, so a version that cannot reach the database exits here and the old one keeps
 * serving: a bad update rolls itself back.
 */
async function waitForDatabase() {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      await pool.query('select 1');
      return;
    } catch (error) {
      log('warn', 'Database not answering yet', { attempt, error: error instanceof Error ? error.name : 'Unknown' });
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
  log('error', 'Database unreachable; stopping so the previous version keeps serving');
  process.exit(1);
}
await waitForDatabase();

const server = app.listen(port, () => {
  console.log(`Account API listening on port ${port}`);
});
// Upper limits for one request, so a slow or stalled connection is cut off. Photo uploads get two minutes.
server.headersTimeout = 30_000;
server.requestTimeout = 120_000;
// Warns the owner in admin if the Sanity token stops working. Sanity tokens do not expire, so there is nothing to renew:
// this only notices one that was deleted or changed. Checked at start-up and every six hours.
void checkSanityToken();
setInterval(() => void checkSanityToken(), 6 * 60 * 60 * 1000).unref();
// Puts right any order whose stock a crash or a Sanity outage left half done (server/stockSweeper.ts).
startStockSweeper(prisma);
// Sessions past their end date can never be used again, so they are cleared out once an hour.
const clearOldSessions = () => prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  .catch((error) => log('warn', 'Old sessions could not be cleared', { error: error instanceof Error ? error.name : 'Unknown' }));
void clearOldSessions();
setInterval(() => void clearOldSessions(), 60 * 60 * 1000).unref();

// A refused token is retried once with the newest one saved in the database (server/inventory.ts).
whereNewerTokensAre(() => readStoredSecret('SANITY_API_TOKEN'));

// On the owner's computer, and only there, the token is replaced with a fresh one every half hour while the shop runs,
// and renewed straight away if Sanity refuses it (checked every ten minutes too). Each new one is saved in the
// database, where the live server finds it. The live server never makes tokens.
if (isOwnComputer()) {
  let renewing = false;
  const onlyOne = (job: () => Promise<string | undefined>) => async () => {
    if (renewing) return;
    renewing = true;
    try {
      const token = await job();
      if (token) switchToken(token);
    } catch (error) {
      console.warn('[sanity-token] Could not renew the token now; will try again.', error instanceof Error ? error.message : '');
    } finally {
      renewing = false;
    }
  };
  const keepTokenWorking = onlyOne(() => ensureLocalToken(currentToken()));
  const freshToken = onlyOne(() => rotateLocalToken());
  whenTokenRefused(() => void keepTokenWorking());
  setInterval(() => void keepTokenWorking(), 10 * 60 * 1000).unref();
  setInterval(() => void freshToken(), rotateEveryMs()).unref();
} else {
  // When Sanity refuses the token outside a request (the six-hourly check), look in the database too. At most once a minute.
  let lastLook = 0;
  whenTokenRefused(() => {
    if (Date.now() - lastLook < 60_000) return;
    lastLook = Date.now();
    void readStoredSecret('SANITY_API_TOKEN')
      .then((token) => { if (token && token !== currentToken()) switchToken(token); })
      .catch(() => undefined);
  });
}
if (process.env.KEEP_AWAKE === 'true' && process.env.RENDER_EXTERNAL_URL) keepAwake(process.env.RENDER_EXTERNAL_URL);

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  await pool.end();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
