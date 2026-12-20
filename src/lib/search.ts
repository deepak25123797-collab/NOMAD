import type { Product } from '../data';

const SYNONYMS: Record<string, string[]> = {
  bag: ['bag', 'tote', 'carryall', 'backpack', 'crossbody'],
  bags: ['bag', 'tote', 'carryall', 'backpack', 'crossbody'],
  tote: ['tote', 'bag', 'carryall'],
  pant: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  pants: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  trousers: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  jeans: ['jeans', 'denim'],
  shirt: ['shirt', 'tee', 'top'],
  tshirt: ['shirt', 'tee', 'top'],
  tee: ['shirt', 'tee', 'top'],
  hoodie: ['hoodie', 'sweatshirt', 'fleece']
};

/** True when every word typed is found in the product, allowing for other names people use. */
export function matchesSearch(product: Product, search: string) {
  const details = [
    product.name, product.category, product.group ?? '', product.story,
    ...product.searchTerms, ...product.colorVariants.map(({ name }) => name)
  ].join(' ').toLowerCase();
  return search.toLowerCase().split(/\s+/).filter(Boolean)
    .every((term) => [term, ...(SYNONYMS[term] ?? [])].some((word) => details.includes(word)));
}
