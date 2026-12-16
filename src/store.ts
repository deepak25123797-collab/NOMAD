import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product } from './data';

export type CartItem = Product & { quantity: number; size: string; colour: string; cartKey: string };
type CartStore = {
  items: CartItem[];
  add: (product: Product, size?: string, colour?: string) => void;
  remove: (cartKey: string) => void;
  changeQuantity: (cartKey: string, delta: number) => void;
  clear: () => void;
  wishlist: Product[];
  toggleWishlist: (product: Product) => void;
};

export const useCart = create<CartStore>()(persist((set) => ({
  items: [],
  add: (product, size = product.sizes?.[0] ?? 'One size', colour = product.colorVariants[0]?.name ?? product.colours[0] ?? 'Default') => set((state) => {
    const cartKey = `${product.id}-${size}-${colour}`;
    const existing = state.items.find((item) => item.cartKey === cartKey);
    return { items: existing ? state.items.map((item) => item.cartKey === cartKey ? { ...item, quantity: item.quantity + 1 } : item) : [...state.items, { ...product, quantity: 1, size, colour, cartKey }] };
  }),
  remove: (cartKey) => set((state) => ({ items: state.items.filter((item) => item.cartKey !== cartKey) })),
  changeQuantity: (cartKey, delta) => set((state) => ({ items: state.items.map((item) => item.cartKey === cartKey ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item) })),
  clear: () => set({ items: [] }),
  wishlist: [],
  toggleWishlist: (product) => set((state) => ({
    wishlist: state.wishlist.some((item) => item.id === product.id)
      ? state.wishlist.filter((item) => item.id !== product.id)
      : [...state.wishlist, product]
  }))
}), {
  name: 'nepal-unisex-cart',
  version: 4,
  migrate: (persistedState) => {
    const storedState = persistedState as { items?: Partial<CartItem>[]; wishlist?: Product[] };
    const storedItems = storedState.items ?? [];
    const items = storedItems
      .filter((item): item is Partial<CartItem> & Pick<Product, 'id'> => typeof item.id === 'number' || typeof item.id === 'string')
      .map((item) => {
        const size = item.size ?? item.sizes?.[0] ?? 'One size';
        const colour = item.colour ?? item.colours?.[0] ?? 'Default';
        return {
          ...item,
          group: item.group ?? 'Accessories',
          colorVariants: item.colorVariants ?? (item.colours ?? []).map((hex) => ({ name: hex, hex })),
          searchTerms: item.searchTerms ?? [],
          size,
          colour,
          cartKey: item.cartKey ?? `${item.id}-${size}-${colour}`,
          quantity: item.quantity ?? 1
        } as CartItem;
      });
    const wishlist = (storedState.wishlist ?? []).filter((item): item is Product =>
      typeof item?.id === 'string' &&
      typeof item.name === 'string' &&
      Array.isArray(item.colorVariants) &&
      Array.isArray(item.searchTerms)
    );
    return { items, wishlist };
  }
}));
