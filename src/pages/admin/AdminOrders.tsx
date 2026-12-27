import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog';
import Photo from '../../components/Photo';
import { Plate, StatusTag } from '../../components/Plate';
import { landmarkLine, optionLabel, paymentLabel, streetLine } from '../../data';
import type { Order, OrderStatus } from '../../data';
import { api, errorMessage } from '../../lib/api';
import { useGlide } from '../../lib/motion';
import { formatNpr } from '../../lib/pricing';
import { inStudio, openInStudio } from './studio';

type AdminOrder = Omit<Order, 'items'> & { items: Array<Order['items'][number] & { sanityProductId: string }>; user: { id: string; name: string; email: string } | null };

const TABS: Array<{ id: string; label: string; statuses: OrderStatus[]; empty: string }> = [
  { id: 'new', label: 'New', statuses: ['PENDING'], empty: 'No new orders. They appear here as soon as someone orders.' },
  { id: 'confirmed', label: 'To deliver', statuses: ['CONFIRMED', 'SHIPPED'], empty: 'Nothing waiting to be delivered. Confirm a new order and it moves here.' },
  { id: 'delivered', label: 'Delivered', statuses: ['DELIVERED'], empty: 'No delivered orders yet.' },
  { id: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED'], empty: 'No cancelled orders.' }
];
type Counts = Record<'new' | 'confirmed' | 'delivered' | 'cancelled', number>;
type OrderPage = { orders: AdminOrder[]; nextCursor: string | null; counts: Counts };
const STOCK_WARNING = 'The stock could not be put back for every item. Check the stock of those items.';
const STOCK_LATER = 'Sanity is not answering right now, so the stock goes back on its own within a few minutes.';

function AdminOrders({ onHandled }: { onHandled: () => void }) {
  const [list, setOrders] = useState<AdminOrder[] | null>(null);
  const [listFor, setListFor] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Kept in the address, so other pages can link to one person's orders and Back returns to the same list.
  const [params, setParams] = useSearchParams();
  const search = params.get('find') ?? '';
  const tab = params.get('tab') ?? 'new';
  const [notice, setNotice] = useState({ text: '', isError: false });
  const [busyId, setBusyId] = useState('');
  const [asking, setAsking] = useState<{ order: AdminOrder; action: 'cancel' | 'delete' } | null>(null);

  // The box keeps what is typed. Once typing pauses it goes into the address and to the server, so the server is
  // asked once per word, not once per letter, and fast typing never loses a letter.
  const [typed, setTyped] = useState(search);
  const query = search.trim();
  useEffect(() => {
    if (typed === search) return;
    const timer = setTimeout(() => setParams(typed ? { find: typed } : { tab }, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [typed, search, tab, setParams]);

  // Only the answer to the latest request is shown, so a slow older answer never replaces a newer list.
  const latest = useRef(0);
  const shownCount = useRef(0);
  const fetchPage = useCallback((cursor?: string, limit = 30) => {
    const options = new URLSearchParams({ tab, limit: String(limit) });
    if (query) options.set('find', query);
    if (cursor) options.set('cursor', cursor);
    return api<OrderPage>('GET', `/admin/orders?${options}`);
  }, [tab, query]);
  /** Shows the first page again, or as many orders as are already on screen so a refresh does not shorten the list. */
  const load = useCallback(async (keepLength = false) => {
    const request = ++latest.current;
    try {
      const result = await fetchPage(undefined, keepLength ? Math.min(100, Math.max(30, shownCount.current)) : 30);
      if (request !== latest.current) return;
      setOrders(result.orders);
      setListFor(`${tab}|${query}`);
      setNextCursor(result.nextCursor);
      setCounts(result.counts);
    } catch (error) {
      if (request === latest.current) setNotice({ text: errorMessage(error), isError: true });
    }
  }, [fetchPage, tab, query, setNotice]);
  // The list on screen belongs to one tab and search. Until the new one arrives, the outline shows instead.
  const orders = listFor === `${tab}|${query}` ? list : null;
  useEffect(() => { shownCount.current = orders?.length ?? 0; }, [orders]);
  const loadMore = async () => {
    if (!nextCursor) return;
    const request = latest.current;
    setLoadingMore(true);
    try {
      const result = await fetchPage(nextCursor);
      if (request !== latest.current) return;
      setOrders((current) => [...(current ?? []), ...result.orders.filter(({ id }) => !current?.some((order) => order.id === id))]);
      setNextCursor(result.nextCursor);
      setCounts(result.counts);
    } catch (error) {
      setNotice({ text: errorMessage(error), isError: true });
    } finally {
      setLoadingMore(false);
    }
  };

  // A new tab or search starts from the top. New orders show up on their own: every minute, and whenever this
  // tab is opened again.
  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(true); };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);

  const setStatus = async (order: AdminOrder, status: 'CONFIRMED' | 'DELIVERED' | 'CANCELLED') => {
    const result = await api<{ stockReturned: boolean; stockRetrying?: boolean }>('PATCH', `/admin/orders/${order.id}`, { status });
    setOrders((current) => current?.map((item) => item.id === order.id ? { ...item, status } : item) ?? null);
    void load(true);
    const done = { CONFIRMED: 'confirmed. It is now under To deliver.', DELIVERED: 'marked as delivered.', CANCELLED: 'cancelled.' }[status];
    const stock = result.stockReturned ? '' : result.stockRetrying ? ` ${STOCK_LATER}` : ` ${STOCK_WARNING}`;
    setNotice({ text: `${order.orderNumber} ${done}${stock}`, isError: !result.stockReturned && !result.stockRetrying });
    onHandled();
  };
  const setPaid = async (order: AdminOrder, paid: boolean) => {
    setBusyId(order.id);
    try {
      await api('PATCH', `/admin/orders/${order.id}`, { paid });
      setOrders((current) => current?.map((item) => item.id === order.id ? { ...item, paymentStatus: paid ? 'PAID' : 'UNPAID' } : item) ?? null);
      setNotice({ text: `${order.orderNumber} marked as ${paid ? 'paid' : 'not paid'}.`, isError: false });
    } catch (error) {
      setNotice({ text: errorMessage(error), isError: true });
    } finally {
      setBusyId('');
    }
  };
  const advance = async (order: AdminOrder, status: 'CONFIRMED' | 'DELIVERED') => {
    setBusyId(order.id);
    try {
      await setStatus(order, status);
    } catch (error) {
      setNotice({ text: errorMessage(error), isError: true });
      void load(true);
    } finally {
      setBusyId('');
    }
  };
  const remove = async (order: AdminOrder) => {
    await api('DELETE', `/admin/orders/${order.id}`);
    setOrders((current) => current?.filter(({ id }) => id !== order.id) ?? null);
    void load(true);
    setNotice({ text: `${order.orderNumber} deleted.`, isError: false });
    onHandled();
  };

  const current = TABS.find(({ id }) => id === tab) ?? TABS[0];
  const tabs = useRef<HTMLDivElement>(null);
  useGlide(tabs, "[aria-pressed='true']", `${current.id}|${query}`, 'admin-tabs');
  // An order handled a moment ago leaves its tab straight away, before the refreshed list arrives.
  const shown = (orders ?? []).filter((order) => query || current.statuses.includes(order.status));

  return (
    <>
      <div className="admin-title">
        <h1>Orders</h1>
        <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Find by customer, item or number" aria-label="Find an order" />
        <button type="button" className="button button-line" onClick={() => void load(true)}>Refresh</button>
      </div>
      <div className="admin-tabs" role="group" aria-label="Order status" ref={tabs}>
        {TABS.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={!query && id === current.id} onClick={() => { setTyped(''); setParams({ tab: id }, { replace: true }); }}>
            {label} <b>{counts?.[id as keyof Counts] ?? ''}</b>
          </button>
        ))}
      </div>
      {notice.text && <p className={notice.isError ? 'error' : 'success'} role="status">{notice.text}</p>}
      {!orders && !notice.isError && <ul className="slips" aria-busy="true" aria-label="Loading orders">{[1, 2, 3].map((key) => <li className="skeleton skeleton-slip" key={key} />)}</ul>}
      {orders && shown.length === 0 && <p className="admin-empty">{query ? 'No order matches that.' : current.empty}</p>}

      <ul className="slips">
        {shown.map((order) => {
          const address = order.shippingAddress;
          const isWallet = order.paymentMethod === 'ESEWA' || order.paymentMethod === 'KHALTI';
          const isOpen = order.status !== 'DELIVERED' && order.status !== 'CANCELLED';
          return (
            <li className="slip" key={order.id}>
              <div className="slip-head">
                <Plate>{order.orderNumber}</Plate>
                <StatusTag status={order.status} />
                <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</time>
              </div>
              <address>
                <strong>{address.fullName}</strong>
                <a href={`tel:${address.phone.replace(/[^\d+]/g, '')}`}>{address.phone}</a>
                <span>{streetLine(address)}, {address.municipality}</span>
                <span>{order.district}, {order.province}</span>
                {address.landmark && <span>{landmarkLine(address.landmark)}</span>}
                <small>{order.user ? `Account: ${order.user.email}` : 'Ordered without an account'}</small>
              </address>
              <ul className="slip-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <Photo src={item.imageSnapshot} alt="" sizes="56px" />
                    <span><strong>{item.quantity} × {inStudio
                      ? <button type="button" className="text-button" onClick={() => openInStudio(item.sanityProductId)}>{item.titleSnapshot}</button>
                      : <Link to={`/admin/items/${item.sanityProductId}`}>{item.titleSnapshot}</Link>}</strong>{optionLabel(item.sizeSnapshot, item.colourSnapshot)}</span>
                  </li>
                ))}
              </ul>
              <div className="slip-money">
                <strong>{formatNpr(order.total)}</strong>
                <span className={isWallet ? order.paymentStatus === 'PAID' ? 'success' : 'error' : undefined}>{paymentLabel(order)}</span>
                {isWallet && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && <small>Look for {order.orderNumber} in your wallet app before marking it paid.</small>}
                {isWallet && order.paymentStatus === 'PAID' && order.status === 'CANCELLED' && <small>Cancelled after paying. Return the money to the customer.</small>}
                {isWallet && (order.paymentStatus === 'PAID' || order.status !== 'CANCELLED') && <button type="button" className="text-button" disabled={busyId === order.id} onClick={() => void setPaid(order, order.paymentStatus !== 'PAID')}>{order.paymentStatus === 'PAID' ? 'Mark as not paid' : 'Mark as paid'}</button>}
                <small>Items {formatNpr(order.subtotal)}, delivery {formatNpr(order.shipping)}, VAT {formatNpr(order.tax)}</small>
              </div>
              <div className="slip-actions">
                {order.status === 'PENDING' && <button type="button" className="button button-red" disabled={busyId === order.id} onClick={() => void advance(order, 'CONFIRMED')}>Confirm order</button>}
                {['CONFIRMED', 'SHIPPED'].includes(order.status) && <button type="button" className="button button-red" disabled={busyId === order.id} onClick={() => void advance(order, 'DELIVERED')}>Mark delivered</button>}
                {isOpen && <button type="button" className="button button-line" onClick={() => setAsking({ order, action: 'cancel' })}>Cancel order</button>}
                {order.status === 'CANCELLED' && <button type="button" className="text-button" onClick={() => setAsking({ order, action: 'delete' })}>Delete</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {nextCursor && shown.length > 0 && <button type="button" className="button button-line show-more" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Show older orders'}</button>}

      {asking?.action === 'cancel' && <ConfirmDialog
        title={`Cancel ${asking.order.orderNumber}?`}
        body="The customer sees it as cancelled and the items go back into stock."
        action="Cancel order" keep="Keep order"
        onConfirm={() => setStatus(asking.order, 'CANCELLED')}
        onClose={() => setAsking(null)}
      />}
      {asking?.action === 'delete' && <ConfirmDialog
        title={`Delete ${asking.order.orderNumber} for good?`}
        body="The order disappears for you and the customer. It cannot be brought back."
        action="Delete order" keep="Keep order"
        onConfirm={() => remove(asking.order)}
        onClose={() => setAsking(null)}
      />}
    </>
  );
}

export default AdminOrders;
