import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { stockOf } from './data';
import type { Product } from './data';
import { api, ApiError } from './lib/api';
import { groupBySection } from './lib/sections';
import { mapSanityProduct, productsQuery } from './sanity/queries';
import { useFitProfile } from './lib/fitProfile';
import type { SanityProduct } from './sanity/queries';
import { safeSettings, siteSettingsQuery } from './sanity/settings';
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
      set({ products: products.map(mapSanityProduct), settings: safeSettings(settings), sectionOrder: sectionOrder ?? undefined, status: 'ready' });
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

export type Account = {
  id: string; name: string; username: string; email: string; phone: string; role: 'ADMIN' | 'CUSTOMER';
  /** The owner made this account's password, so the customer chooses their own before shopping on. */
  mustChangePassword?: boolean;
};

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
  /** After the account is deleted: forget it on this device too. Nothing is saved first, as there is no account to save to. */
  forgetDeleted: () => void;
};

export const useAccount = create<AccountStore>()((set, get) => ({
  user: null,
  checked: false,
  signedOut: false,
  unreachable: false,
  setUser: (user) => {
    // An account still on a password the owner made can open only the account page, so its lists wait.
    if (user && !user.mustChangePassword) void openListsFor(user.id);
    set({ user, signedOut: false });
  },
  load: async () => {
    try {
      const { user } = await api<{ user: Account }>('GET', '/auth/me');
      if (!user.mustChangePassword) void openListsFor(user.id);
      set({ user, checked: true, unreachable: false });
    } catch (error) {
      // Only a clear "no" signs someone out. A dropped connection leaves them as they were.
      if (error instanceof ApiError && error.status === 401) set({ user: null, checked: true, unreachable: false });
      else set({ unreachable: !get().user });
    }
  },
  signOut: async () => {
    // Saved first: once signed out, the account can no longer be written to.
    await saveLists();
    await api<void>('POST', '/auth/logout');
    // The bag and saved items now live in the account, so the next person on this device sees none of them.
    // Body measurements for the size finder are only ever on this device; they go too.
    listsLoadedFor = null;
    useShopper.getState().forgetPerson();
    useFitProfile.getState().forget();
    set({ user: null, signedOut: true });
  },
  forgetDeleted: () => {
    listsLoadedFor = null;
    useShopper.getState().forgetPerson();
    useFitProfile.getState().forget();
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
  /** Changed on this device and not yet saved to the account. */
  dirty: boolean;
  add: (product: Product, size: string, colour: string) => void;
  setQuantity: (item: BagItem, quantity: number) => void;
  remove: (item: BagItem) => void;
  toggleSaved: (productId: string) => void;
  markViewed: (productId: string) => void;
  orderPlaced: (orderNumber: string, phone: string) => void;
  clearJustAdded: () => void;
  forgetPerson: () => void;
};

type SavedShopper = Pick<ShopperStore, 'items' | 'saved' | 'viewed' | 'recentOrders' | 'owner' | 'dirty'>;

export const useShopper = create<ShopperStore>()(persist((set) => ({
  items: [],
  saved: [],
  viewed: [],
  justAdded: null,
  recentOrders: [],
  owner: null,
  dirty: false,
  add: (product, size, colour) => set((state) => {
    const picked = { productId: product.id, size, colour };
    const limit = Math.min(MAX_PER_ITEM, stockOf(product, colour, size));
    const existing = state.items.find((item) => sameItem(item, picked));
    if (existing && existing.quantity >= limit) return { justAdded: `You have all ${limit} we have of ${product.name}` };
    return {
      justAdded: `Added ${product.name}`,
      dirty: true,
      items: existing
        ? state.items.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item)
        : [...state.items, { ...picked, quantity: 1 }]
    };
  }),
  setQuantity: (target, quantity) => set((state) => ({
    dirty: true,
    items: state.items.map((item) => sameItem(item, target) ? { ...item, quantity: Math.max(1, Math.min(MAX_PER_ITEM, quantity)) } : item)
  })),
  remove: (target) => set((state) => ({ dirty: true, items: state.items.filter((item) => !sameItem(item, target)) })),
  toggleSaved: (productId) => set((state) => ({
    dirty: true,
    saved: state.saved.includes(productId) ? state.saved.filter((id) => id !== productId) : [...state.saved, productId]
  })),
  markViewed: (productId) => set((state) => ({ viewed: [productId, ...state.viewed.filter((id) => id !== productId)].slice(0, 9) })),
  orderPlaced: (orderNumber, phone) => set((state) => ({
    items: [],
    dirty: true,
    recentOrders: [{ orderNumber, phone }, ...state.recentOrders].slice(0, 10)
  })),
  clearJustAdded: () => set({ justAdded: null }),
  forgetPerson: () => set({ items: [], saved: [], viewed: [], recentOrders: [], justAdded: null, owner: null, dirty: false })
}), {
  name: 'nepal-unisex-cart',
  version: 6,
  partialize: ({ items, saved, viewed, recentOrders, owner, dirty }) => ({ items, saved, viewed, recentOrders, owner, dirty }),
  migrate: (persisted, version) => {
    // Version 5 kept the bag only in this browser. It is sent to the account at the next sign-in, so nothing is lost.
    if (version === 5) return { ...(persisted as Omit<SavedShopper, 'dirty'>), dirty: true };
    // Up to version 4 whole products were stored, with prices that could go stale.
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
      owner: null,
      dirty: true
    };
  }
}));

type Lists = { bag: BagItem[]; saved: string[] };
const MAX_BAG_LINES = 30;
const MAX_SAVED = 200;

/** The account whose bag this tab has read from the shop. Changes are only saved to that account. */
let listsLoadedFor: string | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Both lists together: the larger quantity of each bag line, and every saved item once. */
function mergeLists(a: Lists, b: Lists): Lists {
  const bag = [...a.bag];
  for (const item of b.bag) {
    const index = bag.findIndex((entry) => sameItem(entry, item));
    if (index === -1) bag.push(item);
    else bag[index] = { ...bag[index], quantity: Math.max(bag[index].quantity, item.quantity) };
  }
  return { bag: bag.slice(0, MAX_BAG_LINES), saved: [...new Set([...a.saved, ...b.saved])].slice(0, MAX_SAVED) };
}

/**
 * Brings this device in step with the account after signing in. Unsaved changes made here by the same person win;
 * picks made before signing in are added to the account; anyone else's leftovers are replaced by the account's own.
 */
async function openListsFor(userId: string) {
  let stored: Lists;
  try {
    stored = await api<Lists>('GET', '/shopper');
  } catch {
    // Offline: keep this person's own bag and save it later. Someone else's bag must not show.
    if (useShopper.getState().owner !== userId) useShopper.getState().forgetPerson();
    useShopper.setState({ owner: userId });
    return;
  }
  const local = useShopper.getState();
  const mine = { bag: local.items, saved: local.saved };
  const hasPicks = local.items.length > 0 || local.saved.length > 0;
  listsLoadedFor = userId;
  if (local.owner === userId && local.dirty) {
    useShopper.setState({ dirty: true });
  } else if (local.owner === null && hasPicks) {
    const merged = mergeLists(stored, mine);
    useShopper.setState({ owner: userId, items: merged.bag, saved: merged.saved, dirty: true });
  } else {
    if (local.owner !== userId) useShopper.getState().forgetPerson();
    useShopper.setState({ owner: userId, items: stored.bag, saved: stored.saved, dirty: false });
  }
  if (useShopper.getState().dirty) scheduleSave(0);
}

/** Sends the bag and saved items to the account. Throws when the shop cannot be reached. */
async function saveLists() {
  clearTimeout(saveTimer);
  const { items, saved, owner, dirty } = useShopper.getState();
  if (!dirty || !owner || owner !== listsLoadedFor) return;
  await api<void>('PUT', '/shopper', { bag: items.slice(0, MAX_BAG_LINES), saved: saved.slice(0, MAX_SAVED) });
  // Anything changed while saving is saved by the next round.
  const now = useShopper.getState();
  if (now.items === items && now.saved === saved) useShopper.setState({ dirty: false });
}

function scheduleSave(delay = 800) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // Still marked as changed if this fails, so the next change or the next sign-in tries again.
    saveLists().catch(() => undefined);
  }, delay);
}

useShopper.subscribe((state, previous) => {
  if (state.dirty && (state.items !== previous.items || state.saved !== previous.saved)) scheduleSave();
});
// Closing the tab right after a change: try to save before the page goes.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    const { items, saved, owner, dirty } = useShopper.getState();
    if (!dirty || !owner || owner !== listsLoadedFor) return;
    void fetch('/api/shopper', {
      method: 'PUT', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bag: items.slice(0, MAX_BAG_LINES), saved: saved.slice(0, MAX_SAVED) })
    }).catch(() => undefined);
  });
}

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
