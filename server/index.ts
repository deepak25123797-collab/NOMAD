import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

const databaseUrl = process.env.DATABASE_URL;
const authSecret = process.env.AUTH_SECRET;
if (!databaseUrl) throw new Error('DATABASE_URL must be configured before starting the API.');
if (!authSecret || authSecret.length < 32) throw new Error('AUTH_SECRET must contain at least 32 characters.');

const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const app = express();
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
const sessionCookie = 'nomad_session';
const sessionDurationSeconds = 60 * 60 * 24 * 7;
const sessionSecret = new TextEncoder().encode(authSecret);
const configuredOrigin = process.env.APP_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173';
const appOrigin = new URL(configuredOrigin.includes('://') ? configuredOrigin : `https://${configuredOrigin}`).origin;
const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString('hex'), 12);
const clientDist = path.resolve(process.cwd(), 'dist');
const studioDist = path.resolve(process.cwd(), 'studio/dist');

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use((request, response, next) => {
  const origin = request.get('origin');
  if (request.method !== 'GET' && request.method !== 'HEAD' && origin !== appOrigin) {
    response.status(403).json({ error: 'Request origin is not allowed.' });
    return;
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' }
});

const passwordSchema = z.string()
  .min(8)
  .max(72)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[0-9]/, 'Password must include a number.')
  .refine((value) => !new Set(['password1', 'password123', 'welcome123', 'qwerty123']).has(value.toLowerCase()), 'Choose a less common password.');

const phoneSchema = z.string().trim().regex(/^(?:\+977[- ]?)?9[78]\d{8}$/, 'Enter a valid Nepali mobile number.');
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: phoneSchema,
  password: passwordSchema
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72)
});
const addressSchema = z.object({
  province: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  municipality: z.string().trim().min(2).max(120),
  ward: z.string().trim().regex(/^\d{1,2}$/),
  street: z.string().trim().min(2).max(200),
  landmark: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(20).optional()
});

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

async function createSession(user: { id: string; name: string; email: string; role: string }) {
  return new SignJWT({ name: user.name, email: user.email, role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${sessionDurationSeconds}s`)
    .sign(sessionSecret);
}

async function getSession(request: express.Request) {
  const token = readCookie(request, sessionCookie);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret);
    if (!payload.sub || typeof payload.name !== 'string' || typeof payload.email !== 'string') return null;
    if (typeof payload.role !== 'string') return null;
    return { id: payload.sub, name: payload.name, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

async function requireAdmin(request: express.Request, response: express.Response, next: express.NextFunction) {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { role: true }
  });
  if (user?.role !== 'ADMIN') {
    response.status(403).json({ error: 'Administrator access is required.' });
    return;
  }
  next();
}

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.post('/api/auth/register', authLimiter, async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid account details.' });
    return;
  }

  const { name, email, phone, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await prisma.user.create({
      data: { name, email: normalizedEmail, phone, passwordHash },
      select: { id: true, name: true, email: true, phone: true, role: true }
    });
    setSessionCookie(response, await createSession(user));
    response.status(201).json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role } });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      response.status(409).json({ error: 'Unable to create an account with those details. Please review them or try again.' });
      return;
    }
    throw error;
  }
});

app.post('/api/auth/login', authLimiter, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    select: { id: true, name: true, email: true, phone: true, role: true, passwordHash: true }
  });
  const isValidPassword = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? dummyPasswordHash);
  if (!user || !isValidPassword) {
    response.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  setSessionCookie(response, await createSession(user));
  response.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role } });
});

app.get('/api/auth/me', async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, email: true, phone: true, role: true }
  });
  if (!user) {
    clearSessionCookie(response);
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  response.json({ user });
});

app.post('/api/auth/logout', (_request, response) => {
  clearSessionCookie(response);
  response.status(204).end();
});

app.get('/api/admin/users', requireAdmin, async (_request, response) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
      _count: { select: { addresses: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  response.json({
    users: users.map(({ _count, ...user }) => ({ ...user, addressCount: _count.addresses }))
  });
});

app.post('/api/addresses', async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to save a delivery address.' });
    return;
  }
  const parsed = addressSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Enter a valid delivery address.' });
    return;
  }
  const address = await prisma.address.create({
    data: { ...parsed.data, userId: session.id },
    select: { id: true, province: true, district: true, municipality: true, ward: true, street: true, landmark: true, postalCode: true }
  });
  response.status(201).json({ address });
});

if (process.env.NODE_ENV === 'production') {
  app.use('/static', express.static(path.join(studioDist, 'static')));
  app.use('/studio', express.static(studioDist));
  app.get(/^\/studio(?:\/.*)?$/, (_request, response, next) => {
    response.sendFile(path.join(studioDist, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
  app.use(express.static(clientDist));
  app.get(/^\/(?!api(?:\/|$)).*/, (_request, response, next) => {
    response.sendFile(path.join(clientDist, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use((_error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error('API request failed.', _error instanceof Error ? _error.name : 'Unknown error type');
  if (_error instanceof SyntaxError && 'status' in _error && _error.status === 400) {
    response.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  response.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const server = app.listen(port, () => {
  console.log(`Account API listening on port ${port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  await pool.end();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
