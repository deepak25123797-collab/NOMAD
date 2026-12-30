import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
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

  const mustChange = Boolean(user.mustChangePassword);
  return (
    <form className="stack" onSubmit={(event) => void save(event)}>
      {mustChange && <p className="error" role="alert" id="must-change">The shop made your current password for you. Choose a new one of your own below, then you can carry on shopping.</p>}
      <label className="field"><span>Full name</span><input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={user.name} /></label>
      <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={30} pattern=" *(?:[A-Za-z0-9_]|-)+ *" title="Letters, numbers, - and _ only" defaultValue={user.username} /></label>
      <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={user.email} /></label>
      <label className="field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" required pattern="(\+977(?:-| )?)?9[78][0-9]{8}" defaultValue={user.phone} /></label>
      <label className="field"><span>{mustChange ? 'New password' : 'New password (leave empty to keep the old one)'}</span><PasswordInput name="newPassword" autoComplete="new-password" required={mustChange} minLength={8} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} aria-describedby={newPassword ? 'new-password-rules' : undefined} />
        {newPassword && <PasswordRules id="new-password-rules" value={newPassword} />}</label>
      <label className="field"><span>New password again</span><PasswordInput name="confirmNewPassword" autoComplete="new-password" maxLength={72} value={again} onChange={(event) => setAgain(event.target.value)} aria-describedby="new-password-match" />
        <PasswordMatch id="new-password-match" password={newPassword} again={again} /></label>
      <label className="field"><span>{mustChange ? 'The password the shop sent you' : 'Current password, to save changes'}</span><PasswordInput name="currentPassword" autoComplete="current-password" required maxLength={72} /></label>
      {message.text && <p className={message.isError ? 'error' : 'success'} role="status">{message.text}</p>}
      <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}

/** The customer's own data: a copy of all of it, or the account deleted. See the privacy policy. */
function YourData({ user }: { user: Account }) {
  const forgetDeleted = useAccount((state) => state.forgetDeleted);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [asking, setAsking] = useState(false);

  const download = async () => {
    setBusy(true);
    setProblem('');
    try {
      const data = await api<unknown>('GET', '/account/data');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      link.download = `nomad-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="your-data">
      <h2>Your data</h2>
      <p>Download a file with everything we keep about your account and orders. <Link to="/privacy">How we use it</Link></p>
      <p><button type="button" className="button button-line" disabled={busy} onClick={() => void download()}>{busy ? 'One moment…' : 'Download my data'}</button></p>
      {problem && <p className="error" role="alert">{problem}</p>}
      {user.role === 'CUSTOMER' && <>
        <h3>Delete your account</h3>
        <p>This deletes your account, saved addresses, bag and saved items straight away, and cannot be undone. We keep your past orders as sales records, as the law requires, but no longer linked to you.</p>
        <form className="stack" onSubmit={(event) => { event.preventDefault(); setAsking(true); }}>
          <label className="field"><span>Your password, to delete the account</span><PasswordInput name="deletePassword" autoComplete="current-password" required maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button type="submit" className="button button-line button-danger">Delete my account</button>
        </form>
      </>}
      {asking && createPortal(<ConfirmDialog
        title="Delete your account?" body="Your account, addresses, bag and saved items are deleted for good. Orders on the way must be cancelled or delivered first."
        action="Delete my account" keep="Keep my account"
        onConfirm={async () => {
          await api<void>('POST', '/account/delete', { password });
          forgetDeleted();
        }}
        onClose={() => setAsking(false)}
      />, document.body)}
    </section>
  );
}

function AccountPage() {
  const user = useAccount((state) => state.user);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState('');
  const userId = user?.id;
  // The server opens nothing else until a password the owner made is replaced.
  const mustChange = Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (!userId || mustChange) return;
    api<{ orders: Order[] }>('GET', '/orders')
      .then((result) => setOrders(result.orders))
      .catch((error: unknown) => setProblem(errorMessage(error)));
  }, [userId, mustChange]);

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
          {mustChange && <p className="muted">Your orders show here once you have chosen your own password.</p>}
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
      {!mustChange && <YourData user={user} />}
    </div>
  );
}

export default AccountPage;
