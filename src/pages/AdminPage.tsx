import { useCallback, useEffect, useState } from 'react';
import { PackageCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { formatNpr } from '../data';

type AdminOrder = {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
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
    landmark: string | null;
    postalCode: string | null;
  };
  createdAt: string;
  user: { id: string; name: string; email: string; phone: string };
  items: {
    id: string;
    titleSnapshot: string;
    slugSnapshot: string;
    colourSnapshot: string;
    sizeSnapshot: string;
    imageSnapshot: string;
    unitPriceSnapshot: number;
    quantity: number;
  }[];
};

type AdminPageProps = {
  adminName: string;
  authError: string;
  onSignOut: () => Promise<void>;
};

async function fetchAdminOrders(): Promise<AdminOrder[]> {
  const response = await fetch('/api/admin/orders', { credentials: 'same-origin' });
  const result = await response.json() as { orders?: AdminOrder[]; error?: string };
  if (!response.ok || !result.orders) {
    throw new Error(result.error ?? 'Unable to load orders. Please try again.');
  }
  return result.orders;
}

function AdminPage({ adminName, authError, onSignOut }: AdminPageProps) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      setOrders(await fetchAdminOrders());
      setOrdersError('');
    } catch (requestError) {
      setOrdersError(requestError instanceof Error ? requestError.message : 'Unable to load orders. Please try again.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    fetchAdminOrders()
      .then((loadedOrders) => { if (active) setOrders(loadedOrders); })
      .catch((requestError: unknown) => {
        if (active) setOrdersError(requestError instanceof Error ? requestError.message : 'Unable to load orders. Please try again.');
      })
      .finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, []);
  const refreshOrders = () => {
    setOrdersLoading(true);
    setOrdersError('');
    void loadOrders();
  };
  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };
  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <div className="admin-wordmark">NOMAD<span>Nepal</span></div>
        <div className="admin-account"><span>{adminName}</span><button type="button" onClick={() => void handleSignOut()} disabled={signingOut}>{signingOut ? 'SIGNING OUT…' : 'SIGN OUT'}</button></div>
      </header>
      <div className="admin-content">
        <div className="admin-heading">
          <div><p>FULFILLMENT</p><h1>Customer orders</h1><span>Signed in as {adminName}</span></div>
          <ShieldCheck aria-hidden="true" />
        </div>
        {authError && <p className="admin-error" role="alert">{authError}</p>}
        <section className="admin-users admin-orders">
          <div className="admin-section-heading">
            <div className="admin-users-title"><PackageCheck /><div><p>FULFILLMENT</p><h2>Customer orders <span>{orders.length}</span></h2></div></div>
            <button type="button" className="admin-refresh" onClick={refreshOrders} disabled={ordersLoading}><RefreshCw className={ordersLoading ? 'spinning' : ''} /> REFRESH ORDERS</button>
          </div>
          {ordersError && <p className="admin-error" role="alert">{ordersError}</p>}
          {ordersLoading && orders.length === 0 ? <p className="admin-message">Loading customer orders…</p> : orders.length === 0 && !ordersError ? <p className="admin-message">No orders have been placed yet.</p> : <div className="admin-table-wrap">
            <table className="admin-table admin-order-table">
              <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DELIVERY</th><th>ITEMS</th><th>PAYMENT</th><th>TOTAL</th><th>PLACED</th></tr></thead>
              <tbody>{orders.map((order) => {
                const address = order.shippingAddress;
                return <tr key={order.id}>
                  <td data-label="Order"><strong>{order.orderNumber}</strong><span className="admin-order-status">{order.status}</span></td>
                  <td data-label="Customer"><span>{order.user.name}</span><span>{order.user.email}</span><span>{order.user.phone}</span></td>
                  <td data-label="Delivery"><address className="admin-order-address"><strong>{address.fullName}</strong><span>{address.phone}</span><span>{address.street}, Ward {address.ward}, {address.municipality}</span><span>{order.district}, {order.province}</span>{address.landmark && <span>Landmark: {address.landmark}</span>}{address.postalCode && <span>Postal code: {address.postalCode}</span>}</address></td>
                  <td data-label="Items"><details className="admin-order-items"><summary>{order.items.reduce((count, item) => count + item.quantity, 0)} {order.items.reduce((count, item) => count + item.quantity, 0) === 1 ? 'item' : 'items'}</summary><div>{order.items.map((item) => <article key={item.id}><img src={item.imageSnapshot} alt="" /><span><strong>{item.titleSnapshot}</strong><small>Size {item.sizeSnapshot} · {item.colourSnapshot} · Qty {item.quantity}</small><small>{formatNpr(item.unitPriceSnapshot)} each</small></span></article>)}</div></details></td>
                  <td data-label="Payment"><span>{order.paymentMethod}</span><span className="admin-order-status">{order.paymentStatus}</span></td>
                  <td data-label="Total"><strong>{formatNpr(order.total)}</strong><span className="admin-order-costs">Items {formatNpr(order.subtotal)} · Ship {formatNpr(order.shipping)} · VAT {formatNpr(order.tax)}</span></td>
                  <td data-label="Placed">{new Date(order.createdAt).toLocaleString('en-NP')}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </section>
      </div>
    </main>
  );
}

export default AdminPage;
