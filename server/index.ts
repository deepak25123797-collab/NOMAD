import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { createClient } from '@sanity/client';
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
const sanityClient = createClient({
  projectId: process.env.SANITY_PROJECT_ID ?? process.env.VITE_SANITY_PROJECT_ID ?? 'mivmcb1n',
  dataset: process.env.SANITY_DATASET ?? process.env.VITE_SANITY_DATASET ?? 'production',
  apiVersion: '2025-02-19',
  useCdn: false
});
const sanityInventoryClient = process.env.SANITY_API_TOKEN
  ? sanityClient.withConfig({ token: process.env.SANITY_API_TOKEN, useCdn: false })
  : null;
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
const usernameSchema = z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_-]+$/, 'Username can contain only letters, numbers, underscores, and hyphen.');
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: usernameSchema,
  email: z.string().trim().email().max(254),
  phone: phoneSchema,
  password: passwordSchema
});
const loginSchema = z.object({
  username: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_-]+$/, 'Invalid username.'),
  password: z.string().min(1).max(72)
});
const profileUpdateSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  name: z.string().trim().min(2).max(100),
  username: usernameSchema,
  email: z.string().trim().email().max(254),
  phone: phoneSchema,
  newPassword: passwordSchema.optional()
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
const orderSchema = z.object({
  idempotencyKey: z.string().uuid(),
  paymentMethod: z.enum(['KHALTI', 'ESEWA', 'COD', 'WHATSAPP']),
  items: z.array(z.object({
    productId: z.string().min(1).max(128),
    size: z.string().min(1).max(30),
    colour: z.string().min(1).max(40),
    quantity: z.number().int().min(1).max(20)
  })).min(1).max(30),
  province: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  municipality: z.string().trim().min(2).max(120),
  ward: z.string().trim().regex(/^\d{1,2}$/),
  street: z.string().trim().min(2).max(200),
  landmark: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(20).optional()
});

type InventoryProduct = {
  _id: string;
  _rev: string;
  title: string;
  isActive?: boolean;
  colorVariants?: Array<{
    name: string;
    stockBySize?: Array<{ size: string; quantity: number }>;
  }>;
};

class OutOfStockError extends Error {}
class InventoryNotConfiguredError extends Error {}

async function adjustInventory(
  demands: Array<{ productId: string; colour: string; size: string; quantity: number }>,
  direction: -1 | 1
) {
  if (!sanityInventoryClient) throw new InventoryNotConfiguredError();
  const groupedDemands = new Map<string, { productId: string; colour: string; size: string; quantity: number }>();
  for (const demand of demands) {
    const key = JSON.stringify([demand.productId, demand.colour, demand.size]);
    const existing = groupedDemands.get(key);
    groupedDemands.set(key, { ...demand, quantity: demand.quantity + (existing?.quantity ?? 0) });
  }
  const productIds = [...new Set([...groupedDemands.values()].map(({ productId }) => productId))];

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const products = await sanityInventoryClient.fetch<InventoryProduct[]>(
      '*[_type == "product" && _id in $ids] { _id, _rev, title, isActive, colorVariants[] { name, stockBySize[] { size, quantity } } }',
      { ids: productIds }
    );
    const byId = new Map(products.map((product) => [product._id, product]));
    const updates = new Map<string, { product: InventoryProduct; set: Record<string, number> }>();

    for (const demand of groupedDemands.values()) {
      const product = byId.get(demand.productId);
      const variant = product?.colorVariants?.find((entry) => entry.name === demand.colour);
      const stockIndex = variant?.stockBySize?.findIndex((entry) => entry.size === demand.size) ?? -1;
      const stock = stockIndex >= 0 ? variant?.stockBySize?.[stockIndex] : undefined;
      if (!product || product.isActive !== true || !variant || !stock || !Number.isInteger(stock.quantity) || stock.quantity < 0) {
        throw new OutOfStockError(`${product?.title ?? 'This product'} has no stock set for ${demand.colour}, size ${demand.size}.`);
      }
      const nextQuantity = stock.quantity + direction * demand.quantity;
      if (nextQuantity < 0) throw new OutOfStockError(`${product.title} (${demand.colour}, size ${demand.size}) does not have enough stock.`);
      const variantIndex = product.colorVariants?.indexOf(variant) ?? -1;
      const update = updates.get(product._id) ?? { product, set: {} };
      update.set[`colorVariants[${variantIndex}].stockBySize[${stockIndex}].quantity`] = nextQuantity;
      updates.set(product._id, update);
    }

    const transaction = sanityInventoryClient.transaction();
    for (const { product, set } of updates.values()) {
      transaction.patch(product._id, (patch) => patch.ifRevisionId(product._rev).set(set));
    }
    try {
      await transaction.commit();
      return;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 409 && attempt < 2) {
        continue;
      }
      throw error;
    }
  }
  throw new Error('Inventory changed too frequently to complete this order. Please try again.');
}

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

  const { name, username, email, phone, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await prisma.user.create({
      data: { name, username, email: normalizedEmail, phone, passwordHash },
      select: { id: true, name: true, username: true, email: true, phone: true, role: true }
    });
    setSessionCookie(response, await createSession(user));
    response.status(201).json({ user });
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
    response.status(400).json({ error: 'Invalid username or password.' });
    return;
  }

  const loginUsername = parsed.data.username;
  const user = await prisma.user.findUnique({
    where: { username: loginUsername },
    select: { id: true, name: true, username: true, email: true, phone: true, role: true, passwordHash: true }
  });
  const isValidPassword = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? dummyPasswordHash);
  if (!user || !isValidPassword) {
    response.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  setSessionCookie(response, await createSession(user));
  response.json({ user: { id: user.id, name: user.name, username: user.username, email: user.email, phone: user.phone, role: user.role } });
});

app.get('/api/auth/me', async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, username: true, email: true, phone: true, role: true }
  });
  if (!user) {
    clearSessionCookie(response);
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }
  response.json({ user });
});

app.put('/api/auth/profile', authLimiter, async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in to update your profile.' });
    return;
  }
  const parsed = profileUpdateSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Profile details are invalid.' });
    return;
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, passwordHash: true }
  });
  if (!currentUser || !(await bcrypt.compare(parsed.data.currentPassword, currentUser.passwordHash))) {
    response.status(401).json({ error: 'Your current password is incorrect.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const data = {
    name: parsed.data.name,
    username: parsed.data.username,
    email,
    phone: parsed.data.phone,
    ...(parsed.data.newPassword ? { passwordHash: await bcrypt.hash(parsed.data.newPassword, 12) } : {})
  };
  try {
    const user = await prisma.user.update({
      where: { id: currentUser.id },
      data,
      select: { id: true, name: true, username: true, email: true, phone: true, role: true }
    });
    setSessionCookie(response, await createSession(user));
    response.json({ user });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      response.status(409).json({ error: 'That username or email address is already in use.' });
      return;
    }
    throw error;
  }
});

app.post('/api/auth/logout', (_request, response) => {
  clearSessionCookie(response);
  response.status(204).end();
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

app.post('/api/orders', async (request, response) => {
  const session = await getSession(request);
  if (!session) {
    response.status(401).json({ error: 'Sign in before placing an order.' });
    return;
  }

  const parsed = orderSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Order details are invalid.' });
    return;
  }

  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey: parsed.data.idempotencyKey },
    select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true, userId: true }
  });
  if (existingOrder) {
    if (existingOrder.userId !== session.id) {
      response.status(409).json({ error: 'This order request has already been used.' });
      return;
    }
    response.status(200).json({
      order: {
        id: existingOrder.id,
        orderNumber: existingOrder.orderNumber,
        status: existingOrder.status,
        paymentStatus: existingOrder.paymentStatus,
        total: existingOrder.total
      }
    });
    return;
  }

  const customer = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, email: true, phone: true }
  });
  if (!customer) {
    clearSessionCookie(response);
    response.status(401).json({ error: 'Sign in before placing an order.' });
    return;
  }

  const ids = [...new Set(parsed.data.items.map((item) => item.productId))];
  const catalogProducts = await sanityClient.fetch<Array<{
    _id: string;
    title: string;
    slug?: { current?: string };
    price: number;
    isActive?: boolean;
    mainImageUrl?: string;
    sizes?: string[];
    colours?: string[];
    colorVariants?: Array<{ name: string; hex: string; imageUrl?: string }>;
  }>>(
    `*[_type == "product" && _id in $ids && isActive == true] {
      _id, title, slug, price, isActive, sizes, colours,
      "mainImageUrl": mainImage.asset->url,
      "colorVariants": colorVariants[] { name, hex, "imageUrl": image.asset->url }
    }`,
    { ids }
  );
  const productById = new Map(catalogProducts.map((product) => [product._id, product]));
  const snapshotItems: Array<{
    sanityProductId: string;
    titleSnapshot: string;
    slugSnapshot: string;
    colourSnapshot: string;
    sizeSnapshot: string;
    imageSnapshot: string;
    unitPriceSnapshot: number;
    quantity: number;
  }> = [];
  let subtotal = 0;

  for (const requestedItem of parsed.data.items) {
    const product = productById.get(requestedItem.productId);
    if (!product || !Number.isInteger(product.price) || product.price < 1 || !product.mainImageUrl) {
      response.status(400).json({ error: 'A product in your cart is no longer available. Refresh the shop and try again.' });
      return;
    }
    const availableSize = product.sizes?.length ? product.sizes.includes(requestedItem.size) : requestedItem.size === 'One size';
    const matchingColour = product.colorVariants?.find((variant) => variant.name === requestedItem.colour);
    const availableLegacyColour = !product.colorVariants?.length &&
      (product.colours?.includes(requestedItem.colour) || requestedItem.colour === 'Default');
    if (!availableSize || (!matchingColour && !availableLegacyColour)) {
      response.status(400).json({ error: `${product.title} no longer has the selected size or colour.` });
      return;
    }
    const imageSnapshot = matchingColour?.imageUrl ?? product.mainImageUrl;
    if (!imageSnapshot) {
      response.status(400).json({ error: `${product.title} is missing a product image and cannot be ordered.` });
      return;
    }

    subtotal += product.price * requestedItem.quantity;
    snapshotItems.push({
      sanityProductId: product._id,
      titleSnapshot: product.title,
      slugSnapshot: product.slug?.current ?? product._id,
      colourSnapshot: requestedItem.colour,
      sizeSnapshot: requestedItem.size,
      imageSnapshot,
      unitPriceSnapshot: product.price,
      quantity: requestedItem.quantity
    });
  }

  const isValleyDistrict = ['Kathmandu', 'Lalitpur', 'Bhaktapur'].includes(parsed.data.district);
  const shipping = subtotal >= 5000 ? 0 : isValleyDistrict ? 150 : 250;
  const tax = Math.round(subtotal * 0.13);
  const total = subtotal + shipping + tax;
  const orderNumber = `NMD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
  const addressSnapshot = {
    fullName: customer.name,
    phone: customer.phone,
    province: parsed.data.province,
    district: parsed.data.district,
    municipality: parsed.data.municipality,
    ward: parsed.data.ward,
    street: parsed.data.street,
    landmark: parsed.data.landmark ?? null,
    postalCode: parsed.data.postalCode ?? null
  };

  let inventoryReserved = false;
  try {
    await adjustInventory(parsed.data.items, -1);
    inventoryReserved = true;
    const order = await prisma.order.create({
      data: {
        orderNumber,
        idempotencyKey: parsed.data.idempotencyKey,
        userId: customer.id,
        paymentMethod: parsed.data.paymentMethod,
        paymentStatus: parsed.data.paymentMethod === 'COD' ? 'COD_PENDING' : 'UNPAID',
        subtotal,
        shipping,
        tax,
        total,
        province: parsed.data.province,
        district: parsed.data.district,
        shippingAddress: addressSnapshot,
        items: { create: snapshotItems }
      },
      select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true }
    });
    response.status(201).json({ order });
  } catch (error) {
    if (inventoryReserved) {
      try {
        await adjustInventory(parsed.data.items, 1);
      } catch (restoreError) {
        throw new Error('Order creation failed and the reserved Sanity stock could not be restored.', { cause: restoreError });
      }
    }
    if (error instanceof OutOfStockError) {
      response.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof InventoryNotConfiguredError) {
      response.status(503).json({ error: 'Inventory ordering is not configured. Please contact the shop before retrying.' });
      return;
    }
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      const duplicate = await prisma.order.findUnique({
        where: { idempotencyKey: parsed.data.idempotencyKey },
        select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true, userId: true }
      });
      if (duplicate?.userId === session.id) {
        response.status(200).json({
          order: {
            id: duplicate.id,
            orderNumber: duplicate.orderNumber,
            status: duplicate.status,
            paymentStatus: duplicate.paymentStatus,
            total: duplicate.total
          }
        });
        return;
      }
      response.status(409).json({ error: 'This order request has already been used.' });
      return;
    }
    throw error;
  }
});

app.get('/api/admin/orders', requireAdmin, async (_request, response) => {
  const orders = await prisma.order.findMany({
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subtotal: true,
      shipping: true,
      tax: true,
      total: true,
      province: true,
      district: true,
      shippingAddress: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: {
        select: {
          id: true,
          titleSnapshot: true,
          slugSnapshot: true,
          colourSnapshot: true,
          sizeSnapshot: true,
          imageSnapshot: true,
          unitPriceSnapshot: true,
          quantity: true
        },
        orderBy: { id: 'asc' }
      }
    },
    orderBy: { createdAt: 'desc' },
    take: 200
  });
  response.json({ orders });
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
