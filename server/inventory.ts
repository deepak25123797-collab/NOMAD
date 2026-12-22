import { createClient } from '@sanity/client';

export const sanityClient = createClient({
  projectId: process.env.SANITY_PROJECT_ID ?? process.env.VITE_SANITY_PROJECT_ID ?? 'mivmcb1n',
  dataset: process.env.SANITY_DATASET ?? process.env.VITE_SANITY_DATASET ?? 'production',
  apiVersion: '2025-02-19',
  useCdn: false
});

/** Null until SANITY_API_TOKEN is set: the shop can be read, but nothing can be changed. */
export const sanityWriteClient = process.env.SANITY_API_TOKEN
  ? sanityClient.withConfig({ token: process.env.SANITY_API_TOKEN, useCdn: false })
  : null;

type InventoryProduct = {
  _id: string;
  _rev: string;
  title: string;
  isActive?: boolean;
  colorVariants?: Array<{
    _key: string;
    name: string;
    stockBySize?: Array<{ size: string; quantity: number }>;
  }>;
};

export type StockLine = { productId: string; colour: string; size: string; quantity: number };

export class OutOfStockError extends Error {}
export class InventoryNotConfiguredError extends Error {}

export function isRevisionConflict(error: unknown) {
  return typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 409;
}

// Each try fails if someone else changed the same item in that moment. The first few also keep an open Studio draft right.
const TRIES = 8;
const TRIES_WITH_DRAFT = 3;

/**
 * Takes stock out of Sanity (-1) or puts it back (1), all lines in one transaction.
 * Taking stock fails if any line is short. Putting it back skips sizes, colours or
 * products that have since been removed, and returns how many lines were skipped.
 *
 * A change that is still unpublished in Studio (a draft) has its own copy of the stock. It is
 * counted along, so publishing it later does not undo the orders placed since.
 */
export async function adjustInventory(lines: StockLine[], direction: -1 | 1): Promise<number> {
  if (!sanityWriteClient) throw new InventoryNotConfiguredError();
  const grouped = new Map<string, StockLine>();
  for (const line of lines) {
    const key = JSON.stringify([line.productId, line.colour, line.size]);
    grouped.set(key, { ...line, quantity: line.quantity + (grouped.get(key)?.quantity ?? 0) });
  }
  const ids = [...new Set([...grouped.values()].map(({ productId }) => productId))];

  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    const products: InventoryProduct[] = await sanityWriteClient.fetch<InventoryProduct[]>(
      '*[_type == "product" && _id in $ids] { _id, _rev, title, isActive, colorVariants[] { _key, name, stockBySize[] { size, quantity } } }',
      { ids: ids.flatMap((id) => [id, `drafts.${id}`]) },
      { perspective: 'raw' }
    );
    const byId = new Map(products.map((product) => [product._id, product]));
    const updates = new Map<string, { rev: string; set: Record<string, number> }>();
    let skipped = 0;

    for (const line of grouped.values()) {
      const product = byId.get(line.productId);
      const variantIndex = product?.colorVariants?.findIndex((entry) => entry.name === line.colour) ?? -1;
      const stockRows = product?.colorVariants?.[variantIndex]?.stockBySize;
      const stockIndex = stockRows?.findIndex((entry) => entry.size === line.size) ?? -1;
      const current = stockRows?.[stockIndex]?.quantity;
      const countable = product && typeof current === 'number' && Number.isInteger(current) && current >= 0;

      if (direction === 1 && !countable) {
        skipped += 1;
        continue;
      }
      if (!countable || (direction === -1 && product.isActive !== true)) {
        throw new OutOfStockError(`${product?.title ?? 'One of your items'} (size ${line.size}) is sold out.`);
      }
      const next = current + direction * line.quantity;
      if (next < 0) {
        throw new OutOfStockError(current === 0
          ? `${product.title} (size ${line.size}) has just sold out.`
          : `Only ${current} left of ${product.title} (size ${line.size}).`);
      }
      const change = ({ _id, _rev }: InventoryProduct, variantAt: number, stockAt: number, quantity: number) => {
        const update = updates.get(_id) ?? { rev: _rev, set: {} };
        update.set[`colorVariants[${variantAt}].stockBySize[${stockAt}].quantity`] = quantity;
        updates.set(_id, update);
      };
      change(product, variantIndex, stockIndex, next);

      // Someone typing in Studio right now changes the draft again and again. The order matters more, so later tries leave it out.
      const draft = attempt < TRIES_WITH_DRAFT ? byId.get(`drafts.${line.productId}`) : undefined;
      const key = product.colorVariants?.[variantIndex]._key;
      const draftVariant = draft?.colorVariants?.findIndex((entry) => entry._key === key) ?? -1;
      const draftRows = draft?.colorVariants?.[draftVariant]?.stockBySize;
      const draftStock = draftRows?.findIndex((entry) => entry.size === line.size) ?? -1;
      const drafted = draftRows?.[draftStock]?.quantity;
      if (draft && typeof drafted === 'number') change(draft, draftVariant, draftStock, Math.max(0, drafted + direction * line.quantity));
    }
    if (updates.size === 0) return skipped;

    const transaction = sanityWriteClient.transaction();
    for (const [id, { rev, set }] of updates) {
      transaction.patch(id, (patch) => patch.ifRevisionId(rev).set(set));
    }
    try {
      await transaction.commit();
      return skipped;
    } catch (error) {
      if (isRevisionConflict(error) && attempt < TRIES - 1) continue;
      throw error;
    }
  }
  throw new Error('Inventory changed too frequently to complete this order. Please try again.');
}
