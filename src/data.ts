export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  group: ProductGroup;
  image: string;
  hoverImage: string;
  badge?: string;
  colours: string[];
  colorVariants: ProductColorVariant[];
  searchTerms: string[];
  sizes?: string[];
  story: string;
  features: string[];
};

export type ProductGroup = 'Upper-body clothing' | 'Lower-body clothing' | 'Bags' | 'Accessories';

export type ProductColorVariant = {
  name: string;
  hex: string;
  image?: string;
  stockBySize?: Array<{ size: string; quantity: number }>;
};

export const formatNpr = (amount: number) => `Rs. ${new Intl.NumberFormat('en-NP').format(amount)}`;
