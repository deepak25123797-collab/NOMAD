// What shoppers see before ordering. The server charges from its own copy in server/orders.ts;
// change both together.
export const FREE_DELIVERY_FROM = 5000;
export const VALLEY_DISTRICTS = ['Kathmandu', 'Lalitpur', 'Bhaktapur'];
export const VALLEY_DELIVERY = 150;
export const OUTSIDE_DELIVERY = 250;

export function priceOrder(subtotal: number, district: string) {
  const delivery = subtotal >= FREE_DELIVERY_FROM
    ? 0
    : VALLEY_DISTRICTS.includes(district) ? VALLEY_DELIVERY : OUTSIDE_DELIVERY;
  const vat = Math.round(subtotal * 0.13);
  return { delivery, vat, total: subtotal + delivery + vat };
}

export const formatNpr = (amount: number) => `Rs. ${new Intl.NumberFormat('en-IN').format(amount)}`;
