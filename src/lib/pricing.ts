// The rates live in shared/pricing.ts, which the server also charges from.
export { FREE_DELIVERY_FROM, OUTSIDE_DELIVERY, priceOrder, VALLEY_DELIVERY, VALLEY_DISTRICTS } from '../../shared/pricing';

export const formatNpr = (amount: number) => `Rs. ${new Intl.NumberFormat('en-IN').format(amount)}`;
