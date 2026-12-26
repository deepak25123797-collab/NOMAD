import type { PrismaClient } from '@prisma/client';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { checkPassword } from './passwords.js';

/**
 * The version of the terms of service and privacy policy shown at sign-up. Change it, and the date on the pages
 * (src/lib/legal.ts), whenever either page changes in a way people should agree to again.
 */
export const TERMS_VERSION = '2026-12-26';

/** Orders the shop has not finished with. While one is open the account stays, so the delivery can still happen. */
const OPEN_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPED'] as const;

/**
 * What a customer can do with their own data: download a copy of all of it, and delete their account.
 * Both only ever act on the signed-in person.
 */
export function accountRouter({ prisma, getSession, clearSession }: {
  prisma: PrismaClient;
  getSession: (request: express.Request) => Promise<{ id: string; role: string } | null>;
  clearSession: (response: express.Response) => void;
}) {
  const router = express.Router();
  // Deleting needs the password, so wrong guesses are limited like sign-in.
  const deleteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many tries. Please wait 15 minutes.' }
  });

  /** Everything the shop keeps about this person, as one JSON file. The password hash is never included. */
  router.get('/data', async (request, response) => {
    const session = await getSession(request);
    if (!session) {
      response.status(401).json({ error: 'Sign in to download your data.' });
      return;
    }
    const person = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        name: true, username: true, email: true, phone: true, createdAt: true, updatedAt: true,
        termsAcceptedAt: true, termsVersion: true, passwordResetAskedAt: true, bag: true, saved: true,
        addresses: { select: { province: true, district: true, municipality: true, ward: true, street: true, landmark: true, postalCode: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
        orders: {
          select: {
            orderNumber: true, status: true, paymentMethod: true, paymentStatus: true, subtotal: true, shipping: true, tax: true,
            total: true, currency: true, shippingAddress: true, createdAt: true,
            items: { select: { titleSnapshot: true, colourSnapshot: true, sizeSnapshot: true, unitPriceSnapshot: true, quantity: true }, orderBy: { id: 'asc' } }
          },
          orderBy: { createdAt: 'asc' }
        }
      }
    });
    if (!person) {
      response.status(404).json({ error: 'This account no longer exists.' });
      return;
    }
    response.set('Cache-Control', 'no-store').json({
      about: 'Everything NOMAD Nepal keeps about your account. Your password is stored only in a form nobody can read back, so it is not included.',
      downloadedAt: new Date().toISOString(),
      account: person
    });
  });

  /**
   * Deletes the account, its saved addresses, bag and saved items. Past orders are sales records the shop must keep
   * for tax, so they stay, no longer linked to any account. Admin accounts cannot be deleted this way.
   */
  router.post('/delete', deleteLimiter, async (request, response) => {
    const session = await getSession(request);
    if (!session) {
      response.status(401).json({ error: 'Sign in to delete your account.' });
      return;
    }
    if (session.role !== 'CUSTOMER') {
      response.status(403).json({ error: 'The shop owner\'s account cannot be deleted here.' });
      return;
    }
    const parsed = z.object({ password: z.string().min(1, 'Enter your password.').max(72) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Enter your password.' });
      return;
    }
    const stored = await prisma.user.findUnique({ where: { id: session.id }, select: { passwordHash: true } });
    if (!stored || !(await checkPassword(parsed.data.password, stored.passwordHash)).ok) {
      response.status(400).json({ error: 'That password is wrong.' });
      return;
    }
    const open = await prisma.order.count({ where: { userId: session.id, status: { in: [...OPEN_STATUSES] } } });
    if (open > 0) {
      response.status(409).json({ error: `You have ${open === 1 ? 'an order' : `${open} orders`} on the way. Cancel ${open === 1 ? 'it' : 'them'}, or wait until delivery, then delete your account.` });
      return;
    }
    await prisma.$transaction([
      prisma.order.updateMany({ where: { userId: session.id }, data: { userId: null } }),
      prisma.user.delete({ where: { id: session.id }, select: { id: true } })
    ]);
    clearSession(response);
    response.status(204).end();
  });

  return router;
}
