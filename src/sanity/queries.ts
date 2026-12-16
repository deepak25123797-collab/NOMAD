import type { Product, ProductColorVariant, ProductGroup } from '../data';

export const productsQuery = `*[
  _type == "product" &&
  isActive == true
] | order(_createdAt desc) {
  "id": _id,
  "name": title,
  price,
  category,
  "productGroup": productGroup,
  "image": mainImage.asset->url,
  "hoverImage": coalesce(hoverImage.asset->url, mainImage.asset->url),
  colours,
  searchTerms,
  "colorVariants": colorVariants[] {
    name,
    hex,
    "image": image.asset->url,
    stockBySize[] { size, quantity }
  },
  sizes,
  "story": description,
  features,
  "isNewArrival": isNewArrival
}`;

export type SanityProduct = Omit<Product, 'badge' | 'group' | 'colorVariants' | 'searchTerms'> & {
  productGroup?: ProductGroup;
  group?: ProductGroup;
  colorVariants?: Array<Omit<ProductColorVariant, 'image'> & { image?: string | null }>;
  searchTerms?: string[];
  features?: string[];
  isNewArrival: boolean;
};

export function mapSanityProduct(product: SanityProduct): Product {
  const { productGroup, group: legacyGroup, ...productData } = product;
  const searchTerms = product.searchTerms ?? [];
  const group = productGroup ?? legacyGroup ?? inferProductGroup(product.category, product.name, searchTerms);
  const colorVariants: ProductColorVariant[] = product.colorVariants?.length
    ? product.colorVariants.map((variant) => ({ ...variant, image: variant.image ?? undefined }))
    : (product.colours ?? []).map((hex) => ({ name: hex, hex }));

  return {
    ...productData,
    category: group === 'Bags' ? 'Bags' : product.category,
    group,
    searchTerms,
    features: product.features?.filter((feature) => feature.trim().length > 0) ?? [],
    colorVariants,
    badge: product.isNewArrival ? 'NEW' : undefined,
    sizes: product.sizes?.length ? product.sizes : undefined
  };
}

function inferProductGroup(category: string, name: string, searchTerms: string[]): Product['group'] {
  const searchableText = [name, ...searchTerms].join(' ').toLocaleLowerCase();
  if (/\b(bag|bags|tote|totes|backpack|backpacks|carryall)\b/.test(searchableText)) return 'Bags';
  if (['Jeans', 'Pants', 'Trousers'].includes(category)) return 'Lower-body clothing';
  if (['T-Shirts', 'Hoodies', 'Jackets', 'Co-ords'].includes(category)) return 'Upper-body clothing';
  return 'Accessories';
}
