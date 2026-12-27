import { randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { forgetHold, giveBackStock, InventoryNotConfiguredError, OutOfStockError, sanityClient, takeStock } from './inventory.js';
import { CircuitOpenError, circuitBreaker, log } from './observability.js';
import { settleReturn } from './stockSweeper.js';
import { firstIssue, phoneSchema } from './validation.js';
import { priceOrder } from '../shared/pricing.js';

const orderSchema = z.object({
  idempotencyKey: z.string().uuid(),
  name: z.string().trim().min(2, 'Enter your full name.').max(100, 'That name is too long.'),
  phone: phoneSchema,
  paymentMethod: z.enum(['KHALTI', 'ESEWA', 'COD', 'WHATSAPP']),
  items: z.array(z.object({
    productId: z.string().min(1).max(128),
    size: z.string().min(1).max(30),
    colour: z.string().min(1).max(40),
    quantity: z.number().int().min(1).max(20)
  })).min(1, 'Your bag is empty.').max(30, 'That is too many different items for one order.'),
  province: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2, 'Choose your district.').max(100),
  municipality: z.string().trim().min(2, 'Enter your city or municipality.').max(120),
  ward: z.string().trim().regex(/^\d{0,2}$/, 'Enter the ward as a number, or leave it empty.').default(''),
  street: z.string().trim().min(2, 'Enter your street or tole.').max(200),
  landmark: z.string().trim().max(200).optional()
});
const lookupSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().min(5).max(40),
  phone: z.string().trim().max(20).optional()
});

const orderItems = {
  select: {
    id: true, sanityProductId: true, titleSnapshot: true, slugSnapshot: true, colourSnapshot: true,
    sizeSnapshot: true, imageSnapshot: true, unitPriceSnapshot: true, quantity: true
  },
  orderBy: { id: 'asc' }
} as const;
const orderFields = {
  id: true, orderNumber: true, userId: true, status: true, paymentMethod: true, paymentStatus: true,
  subtotal: true, shipping: true, tax: true, total: true, province: true, district: true,
  shippingAddress: true, createdAt: true, items: orderItems
} as const;

const MAX_WAITING_ORDERS = 5;
// Orders need Sanity for prices and stock. If it stops answering, orders fail fast for a short while instead of
// each one waiting for a timeout, and the rest of the shop carries on.
const sanityCircuit = circuitBreaker('Sanity');
/** A Sanity outage (no answer, timeout, server error), as opposed to a sold-out item or a refused token. */
const isOutage = (error: unknown) => {
  if (error instanceof OutOfStockError || error instanceof InventoryNotConfiguredError || !(error instanceof Error)) return false;
  const { statusCode, code } = error as Error & { statusCode?: number; code?: unknown };
  if (statusCode !== undefined) return statusCode >= 500;
  return (typeof code === 'string' && /^E[A-Z_]+$/.test(code)) || /timed? ?out|socket|network/i.test(`${error.name} ${error.message}`);
};
const PAUSED = 'Ordering is paused for a moment because our stock system is not answering. Please try again in a minute, or message us on WhatsApp to order.';
const ADMIN_PAGE = 30;
const TAB_STATUSES = {
  new: ['PENDING'], confirmed: ['CONFIRMED', 'SHIPPED'], delivered: ['DELIVERED'], cancelled: ['CANCELLED']
} as const;
const adminListSchema = z.object({
  tab: z.enum(['new', 'confirmed', 'delivered', 'cancelled']).default('new'),
  find: z.string().trim().max(100).default(''),
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(ADMIN_PAGE)
});
const lastTenDigits = (phone: string) => phone.replace(/\D/g, '').slice(-10);
/** An order still being placed is not shown anywhere until its stock is taken. */
const placed = { stockState: { not: 'TAKING' as const } };
const isDuplicate = (error: unknown) => typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
const newOrderNumber = () => `NMD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(3).toString('hex').toUpperCase()}`;

export function ordersRouter({ prisma, getSession, requireAdmin }: {
  prisma: PrismaClient;
  getSession: (request: express.Request) => Promise<{ id: string } | null>;
  requireAdmin: express.RequestHandler;
}) {
  const router = express.Router();
  const placeLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many orders from this connection. Please try again in an hour.' }
  });
  // Order numbers can be guessed at, so looking one up without an account is limited.
  const lookupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many tries. Please wait 15 minutes.' }
  });

  const currentUserId = async (request: express.Request) => (await getSession(request))?.id ?? null;

  async function findOwnOrder(request: express.Request) {
    const parsed = lookupSchema.safeParse(request.body);
    if (!parsed.success) return null;
    const order = await prisma.order.findFirst({ where: { orderNumber: parsed.data.orderNumber, ...placed }, select: orderFields });
    if (!order) return null;
    if (order.userId && order.userId === await currentUserId(request)) return order;
    const orderPhone = (order.shippingAddress as { phone?: string } | null)?.phone ?? '';
    const givenPhone = lastTenDigits(parsed.data.phone ?? '');
    return givenPhone.length === 10 && givenPhone === lastTenDigits(orderPhone) ? order : null;
  }
  const notFound = 'We could not find that order. Check the order number and mobile number.';

  router.get('/addresses', async (request, response) => {
    const userId = await currentUserId(request);
    if (!userId) {
      response.status(401).json({ error: 'Sign in to see your saved address.' });
      return;
    }
    const address = await prisma.address.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } });
    response.json({ address });
  });

  router.get('/orders', async (request, response) => {
    const userId = await currentUserId(request);
    if (!userId) {
      response.status(401).json({ error: 'Sign in to see your orders.' });
      return;
    }
    const orders = await prisma.order.findMany({ where: { userId, ...placed }, select: orderFields, orderBy: { createdAt: 'desc' }, take: 100 });
    response.json({ orders });
  });

  router.post('/orders/lookup', lookupLimiter, async (request, response) => {
    const order = await findOwnOrder(request);
    if (!order) {
      response.status(404).json({ error: notFound });
      return;
    }
    response.json({ order });
  });

  router.post('/orders/cancel', lookupLimiter, async (request, response) => {
    const order = await findOwnOrder(request);
    if (!order) {
      response.status(404).json({ error: notFound });
      return;
    }
    const cancelled = await prisma.order.updateMany({
      where: { id: order.id, status: 'PENDING', stockState: 'TAKEN' },
      data: { status: 'CANCELLED', stockState: 'RETURNING' }
    });
    if (cancelled.count === 0) {
      response.status(409).json({ error: 'The shop has already handled this order, so it can no longer be cancelled here. Please contact us.' });
      return;
    }
    await settleReturn(prisma, order.id);
    response.json({ order: { ...order, status: 'CANCELLED' } });
  });

  router.post('/orders', placeLimiter, async (request, response) => {
    const userId = await currentUserId(request);
    if (!userId) {
      response.status(401).json({ error: 'Sign in to place your order.' });
      return;
    }
    const parsed = orderSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Order details are invalid.') });
      return;
    }
    const input = parsed.data;

    // A retried request returns the order it already created instead of making a second one.
    const answerWithExisting = async () => {
      const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { ...orderFields, stockState: true } });
      if (!existing) return false;
      const { stockState, ...order } = existing;
      if (existing.userId !== userId) response.status(409).json({ error: 'This order request has already been used.' });
      else if (stockState === 'TAKING') response.status(409).json({ error: 'Your order is still going through. Wait a few seconds, then try again.' });
      else response.json({ order });
      return true;
    };
    if (await answerWithExisting()) return;

    // Each order holds stock until the shop handles it. Without a cap, one account could empty the shelves with fake orders.
    const waiting = await prisma.order.count({ where: { userId, status: 'PENDING' } });
    if (waiting >= MAX_WAITING_ORDERS) {
      response.status(429).json({ error: `You already have ${waiting} orders waiting for the shop. Please wait until they are confirmed, or cancel one.` });
      return;
    }

    const ids = [...new Set(input.items.map((item) => item.productId))];
    type LiveProduct = {
      _id: string; title: string; slug?: string; price: number; mainImageUrl?: string; sizes?: string[];
      colorVariants?: Array<{ name: string; imageUrl?: string }>;
    };
    let products: LiveProduct[];
    try {
      products = await sanityCircuit.run(() => sanityClient.fetch<LiveProduct[]>(
        `*[_type == "product" && _id in $ids && isActive == true] {
          _id, title, "slug": slug.current, price, sizes,
          "mainImageUrl": mainImage.asset->url,
          "colorVariants": colorVariants[] { name, "imageUrl": image.asset->url }
        }`,
        { ids }
      ), isOutage);
    } catch (error) {
      if (!(error instanceof CircuitOpenError) && !isOutage(error)) throw error;
      log('warn', 'Order paused: Sanity not answering', { id: response.locals.requestId });
      response.status(503).json({ error: PAUSED });
      return;
    }
    const productById = new Map(products.map((product) => [product._id, product]));
    const snapshotItems = [];
    let subtotal = 0;
    for (const item of input.items) {
      const product = productById.get(item.productId);
      if (!product || !Number.isInteger(product.price) || product.price < 1) {
        response.status(409).json({ error: 'Something in your bag is no longer for sale. Remove it and try again.' });
        return;
      }
      const colour = product.colorVariants?.find((variant) => variant.name === item.colour);
      const sizeExists = product.sizes?.length ? product.sizes.includes(item.size) : item.size === 'One size';
      if (!colour || !sizeExists) {
        response.status(409).json({ error: `${product.title} is no longer sold in that size or colour.` });
        return;
      }
      subtotal += product.price * item.quantity;
      snapshotItems.push({
        sanityProductId: product._id,
        titleSnapshot: product.title,
        slugSnapshot: product.slug ?? product._id,
        colourSnapshot: item.colour,
        sizeSnapshot: item.size,
        imageSnapshot: colour.imageUrl ?? product.mainImageUrl ?? '',
        unitPriceSnapshot: product.price,
        quantity: item.quantity
      });
    }

    // The same rates the checkout page shows (shared/pricing.ts).
    const { delivery: shipping, vat: tax } = priceOrder(subtotal, input.district);
    const address = {
      province: input.province, district: input.district, municipality: input.municipality,
      ward: input.ward, street: input.street, landmark: input.landmark || null
    };

    // The order is saved first, hidden until its stock is taken. Taking the stock also writes the order's stock
    // record in Sanity, in one step, so a crash at any point leaves something the sweeper can put right.
    let orderId = '';
    for (let attempt = 1; !orderId; attempt += 1) {
      try {
        ({ id: orderId } = await prisma.order.create({
          data: {
            orderNumber: newOrderNumber(),
            idempotencyKey: input.idempotencyKey,
            userId,
            paymentMethod: input.paymentMethod,
            paymentStatus: input.paymentMethod === 'COD' ? 'COD_PENDING' : 'UNPAID',
            subtotal, shipping, tax, total: subtotal + shipping + tax,
            province: input.province,
            district: input.district,
            shippingAddress: { fullName: input.name, phone: input.phone, ...address },
            stockState: 'TAKING',
            stockHeld: true,
            items: { create: snapshotItems }
          },
          select: { id: true }
        }));
      } catch (error) {
        if (!isDuplicate(error)) throw error;
        // The same request sent twice gets the first answer. Otherwise the order number was already used: draw another.
        if (await answerWithExisting()) return;
        if (attempt === 5) throw error;
      }
    }

    try {
      await sanityCircuit.run(() => takeStock(orderId, input.items), isOutage);
    } catch (error) {
      // Nothing was taken. If Sanity took it after all and the answer was lost, the sweeper puts it back.
      await prisma.order.deleteMany({ where: { id: orderId, stockState: 'TAKING' } });
      if (error instanceof OutOfStockError) {
        response.status(409).json({ error: error.message });
        return;
      }
      if (error instanceof InventoryNotConfiguredError) {
        response.status(503).json({ error: 'Ordering is paused for a moment. Please try again later, or message us on WhatsApp to order.' });
        return;
      }
      if (error instanceof CircuitOpenError || isOutage(error)) {
        response.status(503).json({ error: PAUSED });
        return;
      }
      throw error;
    }

    const shown = await prisma.order.updateMany({ where: { id: orderId, stockState: 'TAKING' }, data: { stockState: 'TAKEN' } });
    if (shown.count === 0) {
      // The sweeper gave up on this order while Sanity was slow, so its stock goes back and they can order again.
      await giveBackStock(orderId).catch(() => undefined);
      response.status(503).json({ error: 'Your order could not be finished. Nothing was charged. Please try again.' });
      return;
    }
    response.status(201).json({ order: await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: orderFields }) });

    // Remember the address for next time. The order is already placed, so a failure here is only logged.
    try {
      const latest = await prisma.address.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } });
      const unchanged = latest && Object.entries(address).every(([field, value]) => latest[field as keyof typeof address] === value);
      if (!unchanged) await prisma.address.create({ data: { ...address, userId } });
    } catch (error) {
      console.error('Address could not be saved.', error instanceof Error ? error.name : 'Unknown error type');
    }
  });

  /**
   * One page of orders at a time (newest first), for one status tab or for a search across all of them, with the
   * number in each tab. Pages continue from `cursor`, the id of the last order already shown.
   */
  router.get('/admin/orders', requireAdmin, async (request, response) => {
    const parsed = adminListSchema.safeParse(request.query);
    if (!parsed.success) {
      response.status(400).json({ error: 'That list cannot be shown.' });
      return;
    }
    const { tab, find, cursor, limit } = parsed.data;
    // The database reads % and _ as "anything", so they are escaped to be matched as typed.
    const literal = find.replace(/[\\%_]/g, (c) => `\\${c}`);
    const text = { contains: literal, mode: 'insensitive' as const };
    // Prisma can only match JSON text with case, so "ram" would miss "Ram Bahadur". Postgres matches the name
    // and phone itself here.
    const pattern = `%${literal}%`;
    const byAddress = find
      ? (await prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Order"
          WHERE "shippingAddress"->>'fullName' ILIKE ${pattern} OR "shippingAddress"->>'phone' ILIKE ${pattern}`).map((row) => row.id)
      : [];
    const where = find
      ? { ...placed, OR: [
        { orderNumber: text },
        { id: { in: byAddress } },
        { user: { email: text } },
        { items: { some: { titleSnapshot: text } } }
      ] }
      : { ...placed, status: { in: [...TAB_STATUSES[tab]] } };
    const [rows, grouped] = await Promise.all([
      prisma.order.findMany({
        where,
        select: { ...orderFields, user: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
      }),
      prisma.order.groupBy({ by: ['status'], where: placed, _count: { _all: true } })
    ]);
    const counts = { new: 0, confirmed: 0, delivered: 0, cancelled: 0 };
    for (const { status, _count } of grouped) {
      const tabName = (Object.keys(TAB_STATUSES) as Array<keyof typeof TAB_STATUSES>).find((name) => (TAB_STATUSES[name] as readonly string[]).includes(status));
      if (tabName) counts[tabName] += _count._all;
    }
    const orders = rows.slice(0, limit);
    response.json({ orders, nextCursor: rows.length > limit ? orders[orders.length - 1].id : null, counts });
  });

  const allowedFrom = {
    CONFIRMED: ['PENDING'],
    DELIVERED: ['CONFIRMED', 'SHIPPED'],
    CANCELLED: ['PENDING', 'CONFIRMED', 'SHIPPED']
  } as const;

  router.patch('/admin/orders/:id', requireAdmin, async (request, response) => {
    const id = String(request.params.id);
    const payment = z.object({ paid: z.boolean() }).safeParse(request.body);
    if (payment.success) {
      // Cash is settled on delivery, so only wallet payments are marked by hand.
      const paymentStatus = payment.data.paid ? 'PAID' : 'UNPAID';
      const marked = await prisma.order.updateMany({ where: { id, paymentMethod: { in: ['ESEWA', 'KHALTI'] } }, data: { paymentStatus } });
      if (marked.count === 0) response.status(404).json({ error: 'This order has no online payment to mark.' });
      else response.json({ order: { id, paymentStatus } });
      return;
    }
    const parsed = z.object({ status: z.enum(['CONFIRMED', 'DELIVERED', 'CANCELLED']) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Choose a valid order action.' });
      return;
    }
    const { status } = parsed.data;
    // Every open order has its stock taken. A cancel starts the stock on its way back in the same step.
    const updated = await prisma.order.updateMany({
      where: { id, status: { in: [...allowedFrom[status]] }, stockState: 'TAKEN' },
      data: status === 'CANCELLED' ? { status, stockState: 'RETURNING' } : { status }
    });
    const order = await prisma.order.findUnique({ where: { id }, select: { status: true, stockHeld: true } });
    if (!order) {
      response.status(404).json({ error: 'This order no longer exists.' });
      return;
    }
    if (updated.count === 0) {
      const now = order.status === 'PENDING' ? 'not confirmed yet' : `already ${order.status.toLowerCase()}`;
      response.status(409).json({ error: `This order is ${now}. Refresh to see the latest.` });
      return;
    }
    if (status === 'DELIVERED' && order.stockHeld) {
      // Sold for good, so the stock record is no longer needed. If this fails, the sweeper drops it later.
      void forgetHold(id).catch(() => undefined);
    }
    const stock = status === 'CANCELLED' ? await settleReturn(prisma, id) : 'returned';
    response.json({ order: { id, status }, stockReturned: stock === 'returned', stockRetrying: stock === 'retrying' });
  });

  /**
   * Only cancelled orders can be deleted: their stock is already back on the shelf. Orders that were delivered are
   * sales records the shop keeps for tax, and open ones are cancelled first so the customer is not left waiting.
   */
  router.delete('/admin/orders/:id', requireAdmin, async (request, response) => {
    const id = String(request.params.id);
    const removed = await prisma.order.deleteMany({ where: { id, status: 'CANCELLED', stockState: 'RETURNED' } });
    if (removed.count === 1) {
      response.status(204).end();
      return;
    }
    const order = await prisma.order.findUnique({ where: { id }, select: { status: true } });
    if (!order) response.status(404).json({ error: 'This order no longer exists.' });
    else if (order.status === 'CANCELLED') response.status(409).json({ error: 'Its stock is still going back. Try again in a minute.' });
    else response.status(409).json({ error: 'Only cancelled orders can be deleted. Cancel this order first.' });
  });

  return router;
}
