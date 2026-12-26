import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import StudioLink from '../components/StudioLink';
import PasswordInput from '../components/PasswordInput';
import { PasswordMatch, PasswordRules } from '../components/PasswordRules';
import { StatusTag } from '../components/Plate';
import SignOutButton from '../components/SignOutButton';
import type { Order } from '../data';
import { api, errorMessage } from '../lib/api';
import { formatNpr } from '../lib/pricing';
import { useAccount } from '../store';
import type { Account } from '../store';

function DetailsForm({ user }: { user: Account }) {
  const setUser = useAccount((state) => state.setUser);
  const [message, setMessage] = useState({ text: '', isError: false });
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [again, setAgain] = useState('');

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = Object.fromEntries(new FormData(element)) as Record<string, string>;
    if (form.newPassword !== form.confirmNewPassword) {
      setMessage({ text: 'The two new passwords are different.', isError: true });
      return;
    }
    setBusy(true);
    setMessage({ text: '', isError: false });
    try {
      const { name, username, email, phone, currentPassword, newPassword } = form;
      const result = await api<{ user: Account }>('PUT', '/auth/profile', {
        name, username, email, phone, currentPassword, ...(newPassword ? { newPassword } : {})
      });
      setUser(result.user);
      element.querySelectorAll<HTMLInputElement>('[name$="assword"]').forEach((input) => { input.value = ''; });
      setNewPassword('');
      setAgain('');
      setMessage({ text: 'Saved.', isError: false });
    } catch (error) {
      setMessage({ text: errorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={(event) => void save(event)}>
      <label className="field"><span>Full name</span><input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={user.name} /></label>
      <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={30} pattern=" *(?:[A-Za-z0-9_]|-)+ *" title="Letters, numbers, - and _ only" defaultValue={user.username} /></label>
      <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={user.email} /></label>
      <label className="field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" required pattern="(\+977(?:-| )?)?9[78][0-9]{8}" defaultValue={user.phone} /></label>
      <label className="field"><span>New password (leave empty to keep the old one)</span><PasswordInput name="newPassword" autoComplete="new-password" minLength={8} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} aria-describedby={newPassword ? 'new-password-rules' : undefined} />
        {newPassword && <PasswordRules id="new-password-rules" value={newPassword} />}</label>
      <label className="field"><span>New password again</span><PasswordInput name="confirmNewPassword" autoComplete="new-password" maxLength={72} value={again} onChange={(event) => setAgain(event.target.value)} aria-describedby="new-password-match" />
        <PasswordMatch id="new-password-match" password={newPassword} again={again} /></label>
      <label className="field"><span>Current password, to save changes</span><PasswordInput name="currentPassword" autoComplete="current-password" required maxLength={72} /></label>
      {message.text && <p className={message.isError ? 'error' : 'success'} role="status">{message.text}</p>}
      <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}

function AccountPage() {
  const user = useAccount((state) => state.user);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState('');
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    api<{ orders: Order[] }>('GET', '/orders')
      .then((result) => setOrders(result.orders))
      .catch((error: unknown) => setProblem(errorMessage(error)));
  }, [userId]);

  if (!user) return null;

  return (
    <div className="account">
      <title>Your account | NOMAD Nepal</title>
      <div className="heading-row">
        <h1>{user.name}</h1>
        <p>
          {user.role === 'ADMIN' && <><StudioLink /> </>}
          <SignOutButton />
        </p>
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="order-columns">
        <section>
          <h2>Your orders</h2>
          {orders?.length === 0 && <p>No orders yet. <Link to="/shop">Go to the shop</Link></p>}
          <ul className="order-list">
            {orders?.map((order) => (
              <li key={order.id}>
                <Link to={`/orders/${order.orderNumber}`}>
                  <span><strong>{order.items.map((item) => item.titleSnapshot).join(', ')}</strong>
                    <small>{order.orderNumber}, {new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></span>
                  <span>{formatNpr(order.total)}</span>
                  <StatusTag status={order.status} />
                </Link>
              </li>
            ))}
          </ul>
          {orders?.some(({ status }) => status === 'PENDING') && <p className="muted">Open a new order to cancel it.</p>}
        </section>
        <section><h2>Your details</h2><DetailsForm user={user} /></section>
      </div>
    </div>
  );
}

export default AccountPage;
