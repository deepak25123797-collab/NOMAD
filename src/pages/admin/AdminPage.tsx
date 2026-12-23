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

function AdminPage() {
  /** New orders, and customers who forgot their password. Shown on the menu, whichever page is open. */
  const [waiting, setWaiting] = useState<{ orders: number; passwords: number; sanityToken?: string }>({ orders: 0, passwords: 0 });
  // Only numbers on the menu, so a failed check is left for the next one.
  const countWaiting = useCallback(() => void api<{ orders: number; passwords: number; sanityToken?: string }>('GET', '/admin/waiting')
    .then(setWaiting, () => undefined), []);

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
          <NavLink to="/admin" end>Orders{waiting.orders > 0 && <b title="New orders">{waiting.orders}</b>}</NavLink>
          {!inStudio && <NavLink to="/admin/items">Items</NavLink>}
          <NavLink to="/admin/customers">Customers{waiting.passwords > 0 && <b title="Waiting for a new password">{waiting.passwords}</b>}</NavLink>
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
          Customers can still browse, but orders and changes here are paused. In Sanity, open API, Tokens, add a token with
          Editor permission, and paste it into SANITY_API_TOKEN in the Render settings. The shop restarts by itself.
        </p>}
        <Routes>
          <Route index element={<AdminOrders onHandled={countWaiting} />} />
          <Route path="items" element={<AdminProductList />} />
          <Route path="items/:id" element={<AdminProductEditor />} />
          <Route path="customers" element={<AdminCustomers onHandled={countWaiting} />} />
          <Route path="website" element={<AdminWebsite />} />
          <Route path="*" element={<p>Nothing here. <Link to="/admin">Back to orders</Link></p>} />
        </Routes>
      </main>
    </div>
  );
}

export default AdminPage;
