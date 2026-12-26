import { ONE_SIZE } from '../data';
import type { Product, ProductGroup } from '../data';
import { colourName } from '../lib/colours';

export const productsQuery = `*[
  _type == "product" &&
  isActive == true
] | order(_createdAt desc) {
  "id": _id,
  "slug": slug.current,
  "name": title,
  price,
  category,
  productGroup,
  "image": mainImage.asset->url,
  "hotspot": mainImage.hotspot { x, y },
  "hoverImage": hoverImage.asset->url,
  colours,
  searchTerms,
  "colorVariants": colorVariants[] {
    name,
    hex,
    "image": image.asset->url,
    "tryOnImage": tryOnImage.asset->url,
    stockBySize[] { size, quantity }
  },
  sizes,
  "story": description,
  features,
  isNewArrival
}`;

export type SanityProduct = {
  id: string;
  slug: string | null;
  name: string;
  price: number;
  category: string;
  productGroup: ProductGroup | null;
  image: string | null;
  hotspot: { x: number; y: number } | null;
  hoverImage: string | null;
  colours: string[] | null;
  searchTerms: string[] | null;
  colorVariants: Array<{
    name: string;
    hex: string;
    image: string | null;
    tryOnImage: string | null;
    stockBySize: Array<{ size: string; quantity: number }> | null;
  }> | null;
  sizes: string[] | null;
  story: string | null;
  features: string[] | null;
  isNewArrival: boolean | null;
};

export function mapSanityProduct(product: SanityProduct): Product {
  const searchTerms = product.searchTerms ?? [];
  return {
    id: product.id,
    slug: product.slug ?? product.id,
    name: product.name,
    price: product.price,
    category: product.category,
    group: inferProductGroup(product.category) ?? product.productGroup ?? undefined,
    image: product.image ?? '',
    focus: product.hotspot ? `${product.hotspot.x * 100}% ${product.hotspot.y * 100}%` : undefined,
    hoverImage: product.hoverImage ?? undefined,
    isNew: Boolean(product.isNewArrival),
    colorVariants: product.colorVariants?.length
      ? product.colorVariants.map((variant) => ({
          ...variant,
          image: variant.image ?? undefined,
          tryOnImage: variant.tryOnImage ?? undefined,
          stockBySize: variant.stockBySize ?? []
        }))
      : (product.colours ?? []).map((hex) => ({ name: colourName(hex), hex, stockBySize: [] })),
    searchTerms,
    sizes: product.sizes?.length ? product.sizes : [ONE_SIZE],
    story: product.story ?? '',
    features: (product.features ?? []).filter((feature) => feature.trim())
  };
}

function inferProductGroup(category: string): ProductGroup | undefined {
  if (category === 'Bags' || category === 'Accessories') return category;
  if (['Jeans', 'Pants'].includes(category)) return 'Lower-body clothing';
  if (['T-Shirts', 'Hoodies', 'Jackets', 'Co-ords'].includes(category)) return 'Upper-body clothing';
  return undefined;
}
