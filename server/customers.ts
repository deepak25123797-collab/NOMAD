import { randomInt } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import express from 'express';

/** Older requests are dropped: the customer remembered it, or it was never them. They can always ask again. */
const REQUEST_LASTS_MS = 7 * 24 * 60 * 60 * 1000;
const stillWaiting = () => ({ role: 'CUSTOMER' as const, passwordResetAskedAt: { gte: new Date(Date.now() - REQUEST_LASTS_MS) } });

// No characters that look alike (0 o, 1 l i), because people type this from a message.
const READABLE = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Follows the shop's own password rules: a capital letter, small letters and a number. */
function makePassword() {
  let code = '';
  while (!/\d/.test(code)) code = Array.from({ length: 8 }, () => READABLE[randomInt(READABLE.length)]).join('');
  return `Nomad-${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Customer accounts for the admin page. Admin accounts are never listed or changed here. */
export function customersRouter({ prisma, requireAdmin }: { prisma: PrismaClient; requireAdmin: express.RequestHandler }) {
  const router = express.Router();
  router.use(requireAdmin);

  router.get('/', async (request, response) => {
    const search = String(request.query.q ?? '').trim().slice(0, 100);
    const contains = { contains: search, mode: 'insensitive' as const };
    const fields = { id: true, name: true, username: true, email: true, phone: true, createdAt: true, passwordResetAskedAt: true, _count: { select: { orders: true } } };
    const waiting = search ? [] : await prisma.user.findMany({ where: stillWaiting(), select: fields, orderBy: { passwordResetAskedAt: 'asc' } });
    const others = await prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
        id: { notIn: waiting.map(({ id }) => id) },
        ...(search ? { OR: [{ name: contains }, { username: contains }, { email: contains }, { phone: contains }] } : {})
      },
      select: fields,
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    const oldest = Date.now() - REQUEST_LASTS_MS;
    response.json({
      customers: [...waiting, ...others].map(({ _count, passwordResetAskedAt: askedAt, ...customer }) =>
        ({ ...customer, orders: _count.orders, askedAt: askedAt && askedAt.getTime() >= oldest ? askedAt : null }))
    });
  });

  router.get('/waiting', async (_request, response) => {
    response.json({ waiting: await prisma.user.count({ where: stillWaiting() }) });
  });

  // The password leaves the server once, in this answer. Only its hash is stored, and the new hash
  // signs the customer out everywhere.
  router.post('/:id/password', async (request, response) => {
    const password = makePassword();
    const passwordHash = await bcrypt.hash(password, 12);
    const changed = await prisma.user.updateMany({
      where: { id: String(request.params.id), role: 'CUSTOMER' },
      data: { passwordHash, passwordResetAskedAt: null }
    });
    if (changed.count === 0) {
      response.status(404).json({ error: 'This customer no longer exists.' });
      return;
    }
    response.set('Cache-Control', 'no-store').json({ password });
  });

  return router;
}
