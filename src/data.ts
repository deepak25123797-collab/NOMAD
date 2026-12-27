export type ProductGroup = 'Upper-body clothing' | 'Lower-body clothing' | 'Bags' | 'Accessories';

export type ProductColorVariant = {
  name: string;
  hex: string;
  image?: string;
  /** A photo of the garment alone, laid flat, for the size finder's figure. */
  tryOnImage?: string;
  stockBySize: Array<{ size: string; quantity: number }>;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  price: number;
  category: string;
  /** Missing for sections the owner added. */
  group?: ProductGroup;
  image: string;
  /** CSS object-position, from the focus point set in Sanity. */
  focus?: string;
  hoverImage?: string;
  isNew: boolean;
  colorVariants: ProductColorVariant[];
  searchTerms: string[];
  sizes: string[];
  story: string;
  features: string[];
};

export const ONE_SIZE = 'One size';

export const stockOf = (product: Product, colour: string, size: string) =>
  product.colorVariants.find((variant) => variant.name === colour)?.stockBySize.find((row) => row.size === size)?.quantity ?? 0;

export const isSoldOut = (product: Product) =>
  !product.colorVariants.some((variant) => product.sizes.some((size) => stockOf(product, variant.name, size) > 0));

/** The colour to show first: one that can be bought, if there is one. */
export const firstColour = (product: Product) =>
  (product.colorVariants.find((variant) => product.sizes.some((size) => stockOf(product, variant.name, size) > 0))
    ?? product.colorVariants[0])?.name ?? '';

/** "M, Olive", leaving out whatever would tell the shopper nothing. */
export const optionLabel = (size: string, colour: string) =>
  [size === ONE_SIZE ? '' : size, colour === 'Default' ? '' : colour].filter(Boolean).join(', ');

/** The ward is optional, because not everyone knows theirs. */
export const streetLine = ({ street, ward }: { street: string; ward: string }) => ward ? `${street}, ward ${ward}` : street;
/** "Near the temple" stays as typed; "the temple" becomes "Near the temple". */
export const landmarkLine = (landmark: string) =>
  /^(near|opposite|behind|beside|next to|in front of|across from|close to|infront)\b/i.test(landmark.trim()) ? landmark.trim() : `Near ${landmark.trim()}`;

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export type Order = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'COD' | 'ESEWA' | 'KHALTI' | 'WHATSAPP';
  paymentStatus: 'UNPAID' | 'COD_PENDING' | 'PAID' | 'FAILED';
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  province: string;
  district: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    municipality: string;
    ward: string;
    street: string;
    landmark?: string | null;
  };
  createdAt: string;
  items: Array<{
    id: string;
    titleSnapshot: string;
    slugSnapshot: string;
    colourSnapshot: string;
    sizeSnapshot: string;
    imageSnapshot: string;
    unitPriceSnapshot: number;
    quantity: number;
  }>;
};

export function paymentLabel({ paymentMethod, paymentStatus }: Pick<Order, 'paymentMethod' | 'paymentStatus'>) {
  if (paymentMethod === 'COD') return 'Cash on delivery';
  const name = { ESEWA: 'eSewa', KHALTI: 'Khalti', WHATSAPP: 'WhatsApp' }[paymentMethod];
  return paymentStatus === 'PAID' ? `${name}, paid` : `${name}, not paid yet`;
}
