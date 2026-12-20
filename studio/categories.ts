import type { SanityClient } from 'sanity';
import { SECTIONS, sectionSlug } from '../src/lib/sections';

type Transaction = ReturnType<SanityClient['transaction']>;

// The category list lives in one small document that Admin > Items edits too (server/catalog.ts).
// Until someone changes it, there is no document and the standard sections are used.
const ID = 'shopCategories';
export const categoriesQuery = `*[_id == "${ID}"][0] { _rev, names }`;
export type StoredCategories = { _rev: string; names?: string[] } | null;
export const API_VERSION = '2025-02-19';

export const ALL_PRODUCTS = 'allProducts';
// Studio only allows plain letters in these, so others (Nepali names, say) become their character codes.
export const categoryId = (category: string) =>
  `products-${sectionSlug(category).replace(/[^a-z0-9-]/gu, (letter) => letter.codePointAt(0)!.toString(16))}`;

export const namesOf = (stored: StoredCategories) => stored?.names ?? SECTIONS;
/** "t shirts" and "T-Shirts" share a shop address, so they count as the same category. */
export const findCategory = (names: string[], name: string) => names.find((entry) => sectionSlug(entry) === sectionSlug(name));

/**
 * Saves the list straight away, without publishing. The revision check keeps two people from undoing each other.
 * `also` adds changes that must succeed or fail together with the list.
 */
export async function changeCategories(client: SanityClient, change: (names: string[]) => string[], also = (transaction: Transaction) => transaction) {
  await client.createIfNotExists({ _id: ID, _type: 'categoryList', names: SECTIONS });
  const stored = await client.fetch<StoredCategories>(categoriesQuery);
  const names = change(namesOf(stored));
  await also(client.transaction().patch(ID, (patch) => patch.ifRevisionId(stored?._rev ?? '').set({ names }))).commit();
  return names;
}
