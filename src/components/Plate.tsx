import type { ReactNode } from 'react';
import type { OrderStatus } from '../data';

/** The shop's mark, modelled on a Nepali number plate. */
export function Logo() {
  return <span className="plate plate-logo"><span><b>NOMAD</b> <i lang="ne">नेपाल</i></span></span>;
}

export function Plate({ children }: { children: ReactNode }) {
  return <span className="plate"><span>{children}</span></span>;
}

const STATUS = { PENDING: 'New', CONFIRMED: 'Confirmed', SHIPPED: 'On the way', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' };

export function StatusTag({ status }: { status: OrderStatus }) {
  return <span className={`tag tag-${status.toLowerCase()}`}>{STATUS[status]}</span>;
}
