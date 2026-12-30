import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { Logo } from '../../components/Plate';
import SignOutButton from '../../components/SignOutButton';
import StudioLink from '../../components/StudioLink';
import { api } from '../../lib/api';
import './admin.css';
import AdminCustomers from './AdminCustomers';
import AdminOrders from './AdminOrders';
import { AdminProductList, AdminProductEditor } from './AdminProducts';
import AdminWebsite from './AdminWebsite';
import { inStudio } from './studio';

type Speed = { count: number; p50: number; p95: number; p99: number; slowest: Array<{ route: string; count: number; p95: number }> };

function AdminPage() {
  /** New orders, and customers who forgot their password. Shown on the menu, whichever page is open. */
  const [waiting, setWaiting] = useState<{ orders: number; passwords: number; sanityToken?: string }>({ orders: 0, passwords: 0 });
  // Only numbers on the menu, so a failed check is left for the next one.
  const [speed, setSpeed] = useState<Speed | null>(null);
  const countWaiting = useCallback(() => {
    void api<{ orders: number; passwords: number; sanityToken?: string }>('GET', '/admin/waiting').then(setWaiting, () => undefined);
    void api<Speed>('GET', '/admin/speed').then(setSpeed, () => undefined);
  }, []);

  useEffect(() => {
    countWaiting();
    const refresh = () => { if (document.visibilityState === 'visible') countWaiting(); };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [countWaiting]);

  return (
    <div className="admin">
      <title>Admin | NOMAD Nepal</title>
      <header className="admin-header">
        {!inStudio && <Link to="/" aria-label="NOMAD Nepal, shop home"><Logo /></Link>}
        <nav aria-label="Admin">
          <NavLink to="/admin" end>Orders{waiting.orders > 0 && <b>{waiting.orders} new</b>}</NavLink>
          {!inStudio && <NavLink to="/admin/items">Items</NavLink>}
          <NavLink to="/admin/customers">Customers{waiting.passwords > 0 && <b>{waiting.passwords} waiting</b>}</NavLink>
          {!inStudio && <NavLink to="/admin/website">Website</NavLink>}
        </nav>
        <div>
          {!inStudio && <StudioLink className="button button-white" />}
          <Link to="/" target={inStudio ? '_blank' : undefined}>View shop</Link>
          {/* Studio has its own shop sign-out at the top, so there is one button for the whole place. */}
          {!inStudio && <SignOutButton />}
        </div>
      </header>
      <main>
        {(waiting.sanityToken === 'rejected' || waiting.sanityToken === 'missing') && <p className="admin-alert" role="alert">
          <strong>{waiting.sanityToken === 'rejected' ? 'Sanity refused the shop\'s token.' : 'The shop has no Sanity token.'}</strong>{' '}
          Customers can still browse, but orders and changes here are paused. On the owner's computer, run
          npm run sanity:token: it makes a new token and saves it in the database, and the live shop reads it from there
          on its next try{waiting.sanityToken === 'missing' ? ' (this time, restart the shop once in Render after it)' : ''}.
          Never paste a token into Render's settings or into a file.
        </p>}
        <Routes>
          <Route index element={<AdminOrders onHandled={countWaiting} />} />
          <Route path="items" element={<AdminProductList />} />
          <Route path="items/:id" element={<AdminProductEditor />} />
          <Route path="customers" element={<AdminCustomers onHandled={countWaiting} />} />
          <Route path="website" element={<AdminWebsite />} />
          <Route path="*" element={<p>Nothing here. <Link to="/admin">Back to orders</Link></p>} />
        </Routes>
        {/* P95: 95 in every 100 answers came at least this fast, so the slowest customers show up too. */}
        {speed && speed.count >= 20 && <p className="admin-speed">
          Shop speed, last {speed.count} requests: most answered in {speed.p50} ms, 95 in 100 within {speed.p95} ms
          {speed.p95 > 1000 ? ' (slow)' : ''}.{speed.slowest[0] && ` Slowest: ${speed.slowest[0].route} (${speed.slowest[0].p95} ms).`}
        </p>}
      </main>
    </div>
  );
}

export default AdminPage;
