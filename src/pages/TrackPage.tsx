import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Order } from '../data';
import { api, errorMessage } from '../lib/api';
import { useAccount, useShopper } from '../store';

export function TrackForm({ orderNumber = '' }: { orderNumber?: string }) {
  const navigate = useNavigate();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const find = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const phone = String(form.get('phone')).trim();
    setBusy(true);
    setProblem('');
    try {
      const { order } = await api<{ order: Order }>('POST', '/orders/lookup', { orderNumber: String(form.get('orderNumber')), phone });
      navigate(`/orders/${order.orderNumber}`, { state: { order, phone } });
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={(event) => void find(event)}>
      <label className="field"><span>Order number</span><input name="orderNumber" required defaultValue={orderNumber} placeholder="NMD-20261218-A1B2C3" autoCapitalize="characters" /></label>
      <label className="field"><span>Mobile number you ordered with</span><input name="phone" type="tel" required autoComplete="tel" /></label>
      {problem && <p className="error" role="alert">{problem}</p>}
      <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'Looking…' : 'Find my order'}</button>
    </form>
  );
}

function TrackPage() {
  const recentOrders = useShopper((state) => state.recentOrders);
  const user = useAccount((state) => state.user);
  return (
    <div className="narrow">
      <title>Track or cancel an order | NOMAD Nepal</title>
      <h1>Track or cancel an order</h1>
      {user && <p>All orders placed with your account are on <Link to="/account">your account page</Link>.</p>}
      <TrackForm />
      {recentOrders.length > 0 && <>
        <h2>Ordered on this device</h2>
        <ul className="plain">{recentOrders.map(({ orderNumber }) => <li key={orderNumber}><Link to={`/orders/${orderNumber}`}>{orderNumber}</Link></li>)}</ul>
      </>}
    </div>
  );
}

export default TrackPage;
