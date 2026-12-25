import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog';
import { api, errorMessage } from '../../lib/api';
import { whatsappLink } from '../../sanity/settings';

type Customer = {
  id: string; name: string; username: string; email: string; phone: string;
  createdAt: string; orders: number;
  /** When they said they forgot their password. */
  askedAt: string | null;
};

const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** The only time anyone sees this password. The database keeps just its hash. */
function NewPassword({ customer, password, onClose }: { customer: Customer; password: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const message = [
    `Hello ${customer.name}, here is your new NOMAD password.`,
    `Username: ${customer.username}`,
    `Password: ${password}`,
    'After you sign in, open your account page and choose your own password.'
  ].join('\n');

  return (
    <dialog ref={dialog} className="confirm" onClose={onClose} aria-labelledby="new-password-title">
      <h2 id="new-password-title">New password for {customer.name}</h2>
      <p className="new-password">{password}</p>
      <p>Send it only to <strong>{customer.phone}</strong>, the number on this account. It is not shown again after you close this.</p>
      <div className="confirm-actions">
        <button type="button" className="button button-quiet" onClick={onClose}>Done</button>
        <button type="button" className="button button-line" onClick={() => void navigator.clipboard.writeText(password).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy'}</button>
        <a className="button button-dark" href={whatsappLink(customer.phone, message)} target="_blank" rel="noreferrer">Send on WhatsApp</a>
      </div>
    </dialog>
  );
}

/** Everyone with a customer account, with the ones who forgot their password first. */
function AdminCustomers({ onHandled }: { onHandled: () => void }) {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState('');
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState<Customer | null>(null);
  const [made, setMade] = useState<{ customer: Customer; password: string } | null>(null);
  const latest = useRef('');

  const load = useCallback(async (query: string) => {
    latest.current = query;
    try {
      const result = await api<{ customers: Customer[] }>('GET', `/admin/customers?q=${encodeURIComponent(query)}`);
      // A slow answer for an earlier search must not replace this one.
      if (latest.current === query) { setCustomers(result.customers); setProblem(''); }
    } catch (error) {
      if (latest.current === query) setProblem(errorMessage(error));
    }
  }, []);

  const query = search.trim();
  useEffect(() => {
    const timer = setTimeout(() => void load(query), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  const makePassword = async (customer: Customer) => {
    const { password } = await api<{ password: string }>('POST', `/admin/customers/${customer.id}/password`);
    setMade({ customer, password });
    setCustomers((current) => current?.map((item) => item.id === customer.id ? { ...item, askedAt: null } : item) ?? null);
    onHandled();
  };

  return (
    <>
      <div className="admin-title">
        <h1>Customers</h1>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find by name, phone or email" aria-label="Find a customer" maxLength={100} />
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
      {!customers && !problem && <div aria-busy="true" aria-label="Loading customers">{[1, 2, 3, 4].map((key) => <div className="skeleton skeleton-line" style={{ height: 56, marginBottom: 8 }} key={key} />)}</div>}
      {customers?.length === 0 && <p className="admin-empty">{query ? 'No customer matches that.' : 'No customers yet. They appear here when they make an account.'}</p>}
      <ul className="customers">
        {customers?.map((customer) => (
          <li key={customer.id}>
            <div>
              <strong>{customer.name}</strong>
              <span>{customer.username}, joined {day(customer.createdAt)}</span>
              {customer.askedAt && <span className="error">Forgot their password, asked {day(customer.askedAt)}</span>}
            </div>
            <div>
              <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>{customer.phone}</a>
              <span>{customer.email}</span>
            </div>
            {customer.orders > 0
              ? <Link to={`/admin?find=${encodeURIComponent(customer.email)}`}>{customer.orders === 1 ? '1 order' : `${customer.orders} orders`}</Link>
              : <span>No orders</span>}
            <button type="button" className={`button ${customer.askedAt ? 'button-red' : 'button-line'}`} onClick={() => setAsking(customer)}>New password</button>
          </li>
        ))}
      </ul>
      {!query && (customers?.length ?? 0) >= 100 && <p className="muted">These are the newest customers. Search to find anyone else.</p>}

      {asking && <ConfirmDialog
        title={`Make a new password for ${asking.name}?`}
        body="Their old password stops working straight away. You get a new one to send them."
        action="Make new password" keep="Go back"
        onConfirm={() => makePassword(asking)}
        onClose={() => setAsking(null)}
      />}
      {made && <NewPassword {...made} onClose={() => setMade(null)} />}
    </>
  );
}

export default AdminCustomers;
