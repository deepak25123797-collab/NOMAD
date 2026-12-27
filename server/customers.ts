import { randomInt } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import express from 'express';
import { hashPassword } from './passwords.js';

/** Older requests are dropped: the customer remembered it, or it was never them. They can always ask again. */
const REQUEST_LASTS_MS = 7 * 24 * 60 * 60 * 1000;
export const stillWaiting = () => ({ role: 'CUSTOMER' as const, passwordResetAskedAt: { gte: new Date(Date.now() - REQUEST_LASTS_MS) } });

const PAGE = 50;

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

  /**
   * Customers who asked for a new password come first, then everyone else, newest first, a page at a time.
   * Pages continue from `cursor`, the id of the last customer already shown.
   */
  router.get('/', async (request, response) => {
    const search = String(request.query.q ?? '').trim().slice(0, 100);
    const cursor = typeof request.query.cursor === 'string' && request.query.cursor.length <= 64 ? request.query.cursor : undefined;
    // The database reads % and _ as "anything", so they are escaped to be matched as typed.
    const contains = { contains: search.replace(/[\\%_]/g, (c) => `\\${c}`), mode: 'insensitive' as const };
    const fields = { id: true, name: true, username: true, email: true, phone: true, createdAt: true, passwordResetAskedAt: true, _count: { select: { orders: true } } };
    const waiting = search || cursor ? [] : await prisma.user.findMany({ where: stillWaiting(), select: fields, orderBy: { passwordResetAskedAt: 'asc' } });
    const rows = await prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
        // Later pages skip the waiting ones again, since the first page showed them.
        ...(search
          ? { OR: [{ name: contains }, { username: contains }, { email: contains }, { phone: contains }] }
          : { OR: [{ passwordResetAskedAt: null }, { passwordResetAskedAt: { lt: new Date(Date.now() - REQUEST_LASTS_MS) } }] })
      },
      select: fields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });
    const others = rows.slice(0, PAGE);
    const oldest = Date.now() - REQUEST_LASTS_MS;
    response.json({
      customers: [...waiting, ...others].map(({ _count, passwordResetAskedAt: askedAt, ...customer }) =>
        ({ ...customer, orders: _count.orders, askedAt: askedAt && askedAt.getTime() >= oldest ? askedAt : null })),
      nextCursor: rows.length > PAGE ? others[others.length - 1].id : null
    });
  });

  // The password leaves the server once, in this answer. Only its hash is stored, the customer is signed out
  // everywhere, and they must choose their own password at their next sign-in, since the owner knows this one.
  router.post('/:id/password', async (request, response) => {
    const id = String(request.params.id);
    const password = makePassword();
    const passwordHash = await hashPassword(password);
    const [changed] = await prisma.$transaction([
      prisma.user.updateMany({ where: { id, role: 'CUSTOMER' }, data: { passwordHash, passwordResetAskedAt: null, mustChangePassword: true } }),
      prisma.session.deleteMany({ where: { userId: id, user: { role: 'CUSTOMER' } } })
    ]);
    if (changed.count === 0) {
      response.status(404).json({ error: 'This customer no longer exists.' });
      return;
    }
    response.set('Cache-Control', 'no-store').json({ password });
  });

  return router;
}
