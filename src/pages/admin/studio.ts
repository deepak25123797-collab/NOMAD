/** True in the Orders tab of Sanity Studio, which already has its own items and website texts beside it. */
export const inStudio = window.self !== window.top;

/** Asks Studio to open an item. The other end is studio/components/ShopAdmin.tsx. */
export const openInStudio = (itemId: string) => window.parent.postMessage({ nomadItem: itemId }, '*');
