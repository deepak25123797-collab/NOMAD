import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { stockOf } from './data';
import type { Product } from './data';
import { api, ApiError } from './lib/api';
import { groupBySection } from './lib/sections';
import { mapSanityProduct, productsQuery } from './sanity/queries';
import type { SanityProduct } from './sanity/queries';
import { siteSettingsQuery } from './sanity/settings';
import type { SanitySiteSettings } from './sanity/settings';

/** Products and website text, straight from Sanity. */
type CatalogStore = {
  products: Product[];
  settings: SanitySiteSettings;
  /** The owner's section list, once they have changed it. */
  sectionOrder?: string[];
  status: 'loading' | 'ready' | 'error';
  load: () => Promise<void>;
};

export const useCatalog = create<CatalogStore>()((set) => ({
  products: [],
  settings: {},
  status: 'loading',
  load: async () => {
    try {
      const { sanityClient } = await import('./sanity/client');
      const [products, settings, sectionOrder] = await Promise.all([
        sanityClient.fetch<SanityProduct[]>(productsQuery),
        sanityClient.fetch<SanitySiteSettings | null>(siteSettingsQuery),
        sanityClient.fetch<string[] | null>('*[_id == "shopCategories"][0].names')
      ]);
      set({ products: products.map(mapSanityProduct), settings: settings ?? {}, sectionOrder: sectionOrder ?? undefined, status: 'ready' });
    } catch {
      set((state) => ({ status: state.products.length ? 'ready' : 'error' }));
    }
  }
}));

/** The sections that have something in them, in the owner's order. */
export const useSections = () => {
  const { products, sectionOrder } = useCatalog();
  return groupBySection(products, sectionOrder);
};

export type Account = { id: string; name: string; username: string; email: string; phone: string; role: 'ADMIN' | 'CUSTOMER' };

type AccountStore = {
  user: Account | null;
  checked: boolean;
  /** True after pressing Sign out, as opposed to a sign-in that ran out. */
  signedOut: boolean;
  /** True when the shop's server did not answer, so we cannot tell who is signed in. */
  unreachable: boolean;
  setUser: (user: Account | null) => void;
  load: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const useAccount = create<AccountStore>()((set, get) => ({
  user: null,
  checked: false,
  signedOut: false,
  unreachable: false,
  setUser: (user) => {
    if (user) useShopper.getState().openFor(user.id);
    set({ user, signedOut: false });
  },
  load: async () => {
    try {
      const { user } = await api<{ user: Account }>('GET', '/auth/me');
      useShopper.getState().openFor(user.id);
      set({ user, checked: true, unreachable: false });
    } catch (error) {
      // Only a clear "no" signs someone out. A dropped connection leaves them as they were.
      if (error instanceof ApiError && error.status === 401) set({ user: null, checked: true, unreachable: false });
      else set({ unreachable: !get().user });
    }
  },
  signOut: async () => {
    await api<void>('POST', '/auth/logout');
    // The next person on this device must not see this person's orders.
    useShopper.getState().forgetPerson();
    set({ user: null, signedOut: true });
  }
}));

/** Which slide-over panel is open, if any. */
export type Panel = 'menu' | 'search' | 'bag';
export const useUi = create<{ panel: Panel | null; open: (panel: Panel) => void; close: () => void }>()((set) => ({
  panel: null,
  open: (panel) => set({ panel }),
  close: () => set({ panel: null })
}));

/** The bag only remembers what was picked. Names, prices and stock always come from the live catalogue. */
export type BagItem = { productId: string; size: string; colour: string; quantity: number };
export const MAX_PER_ITEM = 20;
const sameItem = (a: BagItem, b: Omit<BagItem, 'quantity'>) =>
  a.productId === b.productId && a.size === b.size && a.colour === b.colour;

type ShopperStore = {
  items: BagItem[];
  saved: string[];
  /** Recently opened products, newest first. */
  viewed: string[];
  /** Set after adding, so the bag panel can say what was added. */
  justAdded: string | null;
  /** Orders placed on this device. */
  recentOrders: Array<{ orderNumber: string; phone: string }>;
  /** Whose bag this is. */
  owner: string | null;
  add: (product: Product, size: string, colour: string) => void;
  setQuantity: (item: BagItem, quantity: number) => void;
  remove: (item: BagItem) => void;
  toggleSaved: (productId: string) => void;
  markViewed: (productId: string) => void;
  orderPlaced: (orderNumber: string, phone: string) => void;
  clearJustAdded: () => void;
  forgetPerson: () => void;
  /** Keeps the bag for the same person, and gives someone else an empty one. */
  openFor: (userId: string) => void;
};

export const useShopper = create<ShopperStore>()(persist((set) => ({
  items: [],
  saved: [],
  viewed: [],
  justAdded: null,
  recentOrders: [],
  owner: null,
  add: (product, size, colour) => set((state) => {
    const picked = { productId: product.id, size, colour };
    const limit = Math.min(MAX_PER_ITEM, stockOf(product, colour, size));
    const existing = state.items.find((item) => sameItem(item, picked));
    if (existing && existing.quantity >= limit) return { justAdded: `You have all ${limit} we have of ${product.name}` };
    return {
      justAdded: `Added ${product.name}`,
      items: existing
        ? state.items.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item)
        : [...state.items, { ...picked, quantity: 1 }]
    };
  }),
  setQuantity: (target, quantity) => set((state) => ({
    items: state.items.map((item) => sameItem(item, target) ? { ...item, quantity: Math.max(1, Math.min(MAX_PER_ITEM, quantity)) } : item)
  })),
  remove: (target) => set((state) => ({ items: state.items.filter((item) => !sameItem(item, target)) })),
  toggleSaved: (productId) => set((state) => ({
    saved: state.saved.includes(productId) ? state.saved.filter((id) => id !== productId) : [...state.saved, productId]
  })),
  markViewed: (productId) => set((state) => ({ viewed: [productId, ...state.viewed.filter((id) => id !== productId)].slice(0, 9) })),
  orderPlaced: (orderNumber, phone) => set((state) => ({
    items: [],
    recentOrders: [{ orderNumber, phone }, ...state.recentOrders].slice(0, 10)
  })),
  clearJustAdded: () => set({ justAdded: null }),
  forgetPerson: () => set({ recentOrders: [] }),
  openFor: (userId) => set(({ owner }) => owner && owner !== userId
    ? { owner: userId, items: [], saved: [], viewed: [], recentOrders: [], justAdded: null }
    : { owner: userId })
}), {
  name: 'nepal-unisex-cart',
  version: 5,
  partialize: ({ items, saved, viewed, recentOrders, owner }) => ({ items, saved, viewed, recentOrders, owner }),
  // Up to version 4 whole products were stored, with prices that could go stale.
  migrate: (persisted) => {
    const old = persisted as {
      items?: Array<{ id?: unknown; size?: string; colour?: string; quantity?: number }>;
      wishlist?: Array<{ id?: unknown }>;
    };
    return {
      items: (old.items ?? []).flatMap(({ id, size, colour, quantity }) =>
        typeof id === 'string' && size && colour ? [{ productId: id, size, colour, quantity: quantity ?? 1 }] : []),
      saved: (old.wishlist ?? []).flatMap(({ id }) => typeof id === 'string' ? [id] : []),
      viewed: [],
      recentOrders: [],
      owner: null
    };
  }
}));

/** Bag lines joined with live products, plus anything wrong that must be fixed before ordering. */
export function useBag() {
  const items = useShopper((state) => state.items);
  const products = useCatalog((state) => state.products);
  const lines = items.map((item) => {
    const product = products.find(({ id }) => id === item.productId);
    const available = product ? stockOf(product, item.colour, item.size) : 0;
    const problem = !product ? 'No longer for sale' : available === 0 ? 'Sold out' : item.quantity > available ? `Only ${available} left` : '';
    return { item, product, available, problem };
  });
  return {
    lines,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: lines.reduce((sum, { item, product }) => sum + (product?.price ?? 0) * item.quantity, 0)
  };
}
