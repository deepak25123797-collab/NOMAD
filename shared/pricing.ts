// Delivery and VAT, in one place. The shop shows these to shoppers (src/lib/pricing.ts) and the server charges
// them (server/orders.ts), so the two can never disagree.
export const FREE_DELIVERY_FROM = 5000;
export const VALLEY_DISTRICTS = ['Kathmandu', 'Lalitpur', 'Bhaktapur'];
export const VALLEY_DELIVERY = 150;
export const OUTSIDE_DELIVERY = 250;
export const VAT_RATE = 0.13;

export function priceOrder(subtotal: number, district: string) {
  const delivery = subtotal >= FREE_DELIVERY_FROM
    ? 0
    : VALLEY_DISTRICTS.includes(district) ? VALLEY_DELIVERY : OUTSIDE_DELIVERY;
  const vat = Math.round(subtotal * VAT_RATE);
  return { delivery, vat, total: subtotal + delivery + vat };
}
