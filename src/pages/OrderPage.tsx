import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Burst from '../components/Burst';
import ConfirmDialog from '../components/ConfirmDialog';
import Photo from '../components/Photo';
import { Plate } from '../components/Plate';
import WalletPayment from '../components/WalletPayment';
import { landmarkLine, optionLabel, paymentLabel, streetLine } from '../data';
import type { Order } from '../data';
import { api, errorMessage } from '../lib/api';
import { formatNpr } from '../lib/pricing';
import { useCatalog, useShopper } from '../store';
import Reveal from '../components/Reveal';
import Skeleton from '../components/Skeleton';
import { TrackForm } from './TrackPage';

const STEPS = [['PENDING', 'Order received'], ['CONFIRMED', 'Confirmed by the shop'], ['DELIVERED', 'Delivered']] as const;

function OrderDetails() {
  const { orderNumber = '' } = useParams();
  const state = useLocation().state as { order?: Order; phone?: string; justPlaced?: boolean } | null;
  const recentPhone = useShopper((shopper) => shopper.recentOrders.find((recent) => recent.orderNumber === orderNumber)?.phone);
  const phone = state?.phone ?? recentPhone;
  const [order, setOrder] = useState<Order | null>(state?.order ?? null);
  const [problem, setProblem] = useState('');
  const [cancelling, setCancelling] = useState(false);
  // The burst plays once for a new order, not again on a reload or a later visit.
  const [celebrate] = useState(() => Boolean(state?.justPlaced) && !sessionStorage.getItem(`nomad-celebrated-${orderNumber}`));
  useEffect(() => { if (celebrate) sessionStorage.setItem(`nomad-celebrated-${orderNumber}`, '1'); }, [celebrate, orderNumber]);

  useEffect(() => {
    let active = true;
    api<{ order: Order }>('POST', '/orders/lookup', { orderNumber, phone })
      .then((result) => { if (active) setOrder(result.order); })
      .catch((error: unknown) => { if (active) setProblem(errorMessage(error)); });
    return () => { active = false; };
  }, [orderNumber, phone]);

  // Both returns start with the same Reveal, so the outline fades into whichever one arrives.
  const waiting = <Skeleton label="Getting your order" />;
  if (!order) {
    return (
      <Reveal ready={Boolean(problem)} placeholder={waiting}>
        <div className="narrow"><title>Find your order | NOMAD Nepal</title><h1>Find your order</h1><p>Enter the mobile number you ordered with to open this order.</p><TrackForm orderNumber={orderNumber} /></div>
      </Reveal>
    );
  }

  const address = order.shippingAddress;
  const reached = { PENDING: 0, CONFIRMED: 1, SHIPPED: 1, DELIVERED: 2, CANCELLED: -1 }[order.status];
  const cancel = async () => {
    const result = await api<{ order: Order }>('POST', '/orders/cancel', { orderNumber, phone });
    setOrder(result.order);
    void useCatalog.getState().load();
  };

  return (
    <Reveal ready placeholder={waiting}>
    <div className="order">
      <title>{`Order ${order.orderNumber} | NOMAD Nepal`}</title>
      <h1>{order.status === 'CANCELLED' ? 'This order is cancelled' : state?.justPlaced ? <><span lang="ne">धन्यवाद</span>, we have your order</> : 'Your order'}</h1>
      <span className="burst-anchor"><Plate>{order.orderNumber}</Plate>{celebrate && order.status !== 'CANCELLED' && <Burst />}</span>
      <p className="muted">Placed {new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Keep this number and your mobile number to check on it later.</p>

      {order.status === 'CANCELLED'
        ? <p>{order.paymentStatus === 'PAID' ? <>You had already paid {formatNpr(order.total)}. <Link to="/contact">Contact us</Link> to get it back.</> : 'Nothing will be delivered and there is nothing to pay.'} <Link to="/shop">Back to the shop</Link></p>
        : <ol className="steps">{STEPS.map(([status, label], index) => <li key={status} className={index <= reached ? 'done' : ''} style={{ '--step': index } as CSSProperties} aria-current={index === reached ? 'step' : undefined}>{label}</li>)}</ol>}

      <WalletPayment order={order} />

      <div className="order-columns">
        <section>
          <h2>Items</h2>
          <ul className="order-items">
            {order.items.map((item) => (
              <li key={item.id}>
                <Photo src={item.imageSnapshot} alt="" sizes="72px" />
                <div><strong>{item.titleSnapshot}</strong><span>{[optionLabel(item.sizeSnapshot, item.colourSnapshot), `quantity ${item.quantity}`].filter(Boolean).join(', ')}</span></div>
                <b>{formatNpr(item.unitPriceSnapshot * item.quantity)}</b>
              </li>
            ))}
          </ul>
          <dl className="totals">
            <div><dt>Items</dt><dd>{formatNpr(order.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{order.shipping ? formatNpr(order.shipping) : 'Free'}</dd></div>
            <div><dt>VAT 13%</dt><dd>{formatNpr(order.tax)}</dd></div>
            <div className="totals-sum"><dt>Total</dt><dd>{formatNpr(order.total)}</dd></div>
          </dl>
        </section>
        <section>
          <h2>Going to</h2>
          <address>{address.fullName}<br />{address.phone}<br />{streetLine(address)}<br />{address.municipality}, {order.district}{address.landmark && <><br />{landmarkLine(address.landmark)}</>}</address>
          <h2>Payment</h2>
          <p>{paymentLabel(order)}</p>
          {order.status === 'PENDING' && <button type="button" className="button button-line" onClick={() => setCancelling(true)}>Cancel this order</button>}
          {['CONFIRMED', 'SHIPPED'].includes(order.status) && <p className="muted">The shop has confirmed this order. To change it, <Link to="/contact">contact us</Link>.</p>}
        </section>
      </div>
      {cancelling && <ConfirmDialog
        title="Cancel this order?"
        body="The items go back on sale. You can order again any time."
        action="Cancel order"
        keep="Keep order"
        onConfirm={cancel}
        onClose={() => setCancelling(false)}
      />}
    </div>
    </Reveal>
  );
}

/** Starts fresh on every visit, including looking up the same order again with another number. */
function OrderPage() {
  return <OrderDetails key={useLocation().key} />;
}

export default OrderPage;
