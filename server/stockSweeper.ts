import type { PrismaClient } from '@prisma/client';
import { adjustInventory, forgetHold, giveBackStock, holdExists, oldHolds, sanityWriteClient } from './inventory.js';
import { log } from './observability.js';

/** Longer than any order can take to place, so the sweeper never steps in while one is still going through. */
const STUCK_MS = 10 * 60 * 1000;
const EVERY_MS = 60 * 1000;

export type ReturnResult = 'returned' | 'skipped' | 'retrying';

/**
 * Puts a cancelled order's stock back and marks it RETURNED. Never throws: the cancel has already happened.
 * 'skipped' means some items had been removed from the shop, so there was nowhere to put them. 'retrying' means
 * Sanity did not answer: the sweeper tries again every minute.
 */
export async function settleReturn(prisma: PrismaClient, orderId: string): Promise<ReturnResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { stockState: true, stockHeld: true, items: { select: { sanityProductId: true, colourSnapshot: true, sizeSnapshot: true, quantity: true } } }
  });
  if (!order || order.stockState !== 'RETURNING') return 'returned';
  try {
    if (order.stockHeld) {
      const { skipped } = await giveBackStock(orderId);
      await prisma.order.updateMany({ where: { id: orderId, stockState: 'RETURNING' }, data: { stockState: 'RETURNED' } });
      return skipped === 0 ? 'returned' : 'skipped';
    }
    // Orders placed before stock records have nothing to show whether a return already happened, so their stock
    // goes back once and is never retried: marked first, then returned.
    await prisma.order.updateMany({ where: { id: orderId, stockState: 'RETURNING' }, data: { stockState: 'RETURNED' } });
    const skipped = await adjustInventory(order.items.map((item) => ({
      productId: item.sanityProductId, colour: item.colourSnapshot, size: item.sizeSnapshot, quantity: item.quantity
    })), 1);
    return skipped === 0 ? 'returned' : 'skipped';
  } catch (error) {
    log('warn', 'Stock could not be returned yet', { order: orderId, error: error instanceof Error ? error.name : 'Unknown' });
    return order.stockHeld ? 'retrying' : 'skipped';
  }
}

/**
 * Every minute, puts right what a crash or a Sanity outage left half done:
 * - cancelled orders whose stock has not gone back yet,
 * - orders whose placing never finished (kept if their stock was taken, removed if not),
 * - stock records whose order was never saved (the stock goes back), or was delivered (the record is dropped).
 */
export function startStockSweeper(prisma: PrismaClient) {
  let running = false;
  const each = async (what: string, work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (error) {
      log('warn', `Stock check failed: ${what}`, { error: error instanceof Error ? error.name : 'Unknown' });
    }
  };

  const sweep = async () => {
    if (running || !sanityWriteClient) return;
    running = true;
    try {
      const now = Date.now();
      const returning = await prisma.order.findMany({
        where: { stockState: 'RETURNING', updatedAt: { lt: new Date(now - EVERY_MS) } },
        select: { id: true }, take: 50
      });
      for (const { id } of returning) await each('return', () => settleReturn(prisma, id));

      const stuck = await prisma.order.findMany({
        where: { stockState: 'TAKING', createdAt: { lt: new Date(now - STUCK_MS) } },
        select: { id: true }, take: 50
      });
      for (const { id } of stuck) {
        await each('unfinished order', async () => {
          if (await holdExists(id)) await prisma.order.updateMany({ where: { id, stockState: 'TAKING' }, data: { stockState: 'TAKEN' } });
          else await prisma.order.deleteMany({ where: { id, stockState: 'TAKING' } });
        });
      }

      const holds = await oldHolds(new Date(now - STUCK_MS));
      if (holds.length > 0) {
        const orders = await prisma.order.findMany({ where: { id: { in: holds.map((hold) => hold.orderId) } }, select: { id: true, status: true } });
        const statusOf = new Map(orders.map((order) => [order.id, order.status]));
        for (const { orderId } of holds) {
          const status = statusOf.get(orderId);
          if (!status) await each('stock without an order', () => giveBackStock(orderId));
          else if (status === 'DELIVERED') await each('delivered order', () => forgetHold(orderId));
        }
      }
    } catch (error) {
      log('warn', 'Stock check could not run', { error: error instanceof Error ? error.name : 'Unknown' });
    } finally {
      running = false;
    }
  };
  setInterval(() => void sweep(), EVERY_MS).unref();
  return sweep;
}
