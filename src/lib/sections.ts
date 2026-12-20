// The sections a new shop starts with, in order. Once the owner changes them in Admin or Studio,
// the saved list is used instead.
export const SECTIONS = ['T-Shirts', 'Hoodies', 'Jackets', 'Jeans', 'Pants', 'Co-ords', 'Bags', 'Accessories'];

export const sectionSlug = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/** Splits products into their sections, in the given order. Empty sections are left out. */
export function groupBySection<T extends { category: string }>(products: T[], order = SECTIONS) {
  const position = (name: string) => {
    const index = order.indexOf(name);
    return index === -1 ? order.length : index;
  };
  const groups = new Map<string, T[]>();
  for (const product of products) {
    if (product.category) groups.set(product.category, [...(groups.get(product.category) ?? []), product]);
  }
  return [...groups]
    .map(([name, items]) => ({ name, slug: sectionSlug(name), items }))
    .sort((a, b) => position(a.name) - position(b.name) || a.name.localeCompare(b.name));
}
