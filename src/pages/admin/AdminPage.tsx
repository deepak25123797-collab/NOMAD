import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { Logo } from '../../components/Plate';
import SignOutButton from '../../components/SignOutButton';
import { api } from '../../lib/api';
import './admin.css';
import AdminCustomers from './AdminCustomers';
import AdminOrders from './AdminOrders';
import { AdminProductList, AdminProductEditor } from './AdminProducts';
import AdminWebsite from './AdminWebsite';

function AdminPage() {
  /** How many customers forgot their password and are waiting for a new one. */
  const [waiting, setWaiting] = useState(0);
  // Only a number on the menu, so a failed check is left for the next one.
  const countWaiting = useCallback(() => void api<{ waiting: number }>('GET', '/admin/customers/waiting')
    .then((result) => setWaiting(result.waiting), () => undefined), []);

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
        <Link to="/" aria-label="NOMAD Nepal, shop home"><Logo /></Link>
        <nav aria-label="Admin">
          <NavLink to="/admin" end>Orders</NavLink>
          <NavLink to="/admin/items">Items</NavLink>
          <NavLink to="/admin/customers">Customers{waiting > 0 && <b title="Waiting for a new password">{waiting}</b>}</NavLink>
          <NavLink to="/admin/website">Website</NavLink>
        </nav>
        <div>
          <Link to="/">View shop</Link>
          <SignOutButton />
        </div>
      </header>
      <main>
        <Routes>
          <Route index element={<AdminOrders />} />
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
