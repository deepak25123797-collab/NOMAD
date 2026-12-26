import type { PrismaClient } from '@prisma/client';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

/** What a shopper picked, kept with their account so it is there again after signing out and back in, on any device. */
const listsSchema = z.object({
  bag: z.array(z.object({
    productId: z.string().min(1).max(128),
    size: z.string().min(1).max(30),
    colour: z.string().min(1).max(40),
    quantity: z.number().int().min(1).max(20)
  })).max(30),
  saved: z.array(z.string().min(1).max(128)).max(200)
});
export type ShopperLists = z.infer<typeof listsSchema>;

/** Old or hand-edited rows are cleaned rather than trusted, so a bad row cannot break the shop for that person. */
function readLists(row: { bag: unknown; saved: string[] }): ShopperLists {
  const parsed = listsSchema.safeParse({ bag: row.bag, saved: row.saved });
  return parsed.success ? parsed.data : { bag: [], saved: [] };
}

export function shopperRouter({ prisma, getSession }: {
  prisma: PrismaClient;
  getSession: (request: express.Request) => Promise<{ id: string } | null>;
}) {
  const router = express.Router();
  // The page saves a moment after each change, so this is generous for people and still stops a flood.
  router.use(rateLimit({
    windowMs: 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many changes at once. Please wait a minute.' }
  }));

  router.get('/', async (request, response) => {
    const session = await getSession(request);
    if (!session) {
      response.status(401).json({ error: 'Sign in to see your bag.' });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: session.id }, select: { bag: true, saved: true } });
    response.json(user ? readLists(user) : { bag: [], saved: [] });
  });

  router.put('/', async (request, response) => {
    const session = await getSession(request);
    if (!session) {
      response.status(401).json({ error: 'Sign in to save your bag.' });
      return;
    }
    const parsed = listsSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Your bag could not be saved. Refresh and try again.' });
      return;
    }
    const saved = [...new Set(parsed.data.saved)];
    await prisma.user.update({ where: { id: session.id }, data: { bag: parsed.data.bag, saved }, select: { id: true } });
    response.status(204).end();
  });

  return router;
}
