import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, ShieldCheck, Users } from 'lucide-react';

type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'ADMIN' | 'CUSTOMER';
  createdAt: string;
  addressCount: number;
};

type AdminPageProps = {
  adminName: string;
  adminEmail: string;
  authError: string;
  onBackToStore: () => void;
  onSignOut: () => void;
};

async function fetchAdminUsers(): Promise<AdminUser[]> {
  const response = await fetch('/api/admin/users', { credentials: 'same-origin' });
  const result = await response.json() as { users?: AdminUser[]; error?: string };
  if (!response.ok || !result.users) {
    throw new Error(result.error ?? 'Unable to load users. Please try again.');
  }
  return result.users;
}

function AdminPage({ adminName, adminEmail, authError, onBackToStore, onSignOut }: AdminPageProps) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await fetchAdminUsers());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Account service is unavailable. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminUsers()
      .then((loadedUsers) => { if (active) setUsers(loadedUsers); })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Account service is unavailable. Please try again in a moment.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const refreshUsers = () => {
    setLoading(true);
    setError('');
    void loadUsers();
  };
  const studioUrl = import.meta.env.DEV ? 'http://localhost:3333/studio' : '/studio';

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <button type="button" className="admin-wordmark" onClick={onBackToStore}>NOMAD<span>Nepal</span></button>
        <div className="admin-account"><span>{adminName}</span><button type="button" onClick={onSignOut}>SIGN OUT</button></div>
      </header>
      <div className="admin-content">
        <button type="button" className="admin-back" onClick={onBackToStore}><ArrowLeft /> BACK TO STORE</button>
        <div className="admin-heading">
          <div><p>STORE MANAGEMENT</p><h1>Admin dashboard</h1><span>Signed in as {adminEmail}</span></div>
          <ShieldCheck aria-hidden="true" />
        </div>
        {authError && <p className="admin-error" role="alert">{authError}</p>}
        <section className="admin-editor-card">
          <div className="admin-editor-icon"><ExternalLink /></div>
          <div><p>PRODUCTS & WEBSITE CONTENT</p><h2>Manage your storefront</h2><span>Add or update products, images, categories, and editable website text in Sanity Studio.</span></div>
          <a href={studioUrl} target="_blank" rel="noreferrer">OPEN SANITY STUDIO <ExternalLink /></a>
        </section>
        <section className="admin-users">
          <div className="admin-section-heading">
            <div className="admin-users-title"><Users /><div><p>ACCOUNTS</p><h2>Registered users <span>{users.length}</span></h2></div></div>
            <button type="button" className="admin-refresh" onClick={refreshUsers} disabled={loading}><RefreshCw className={loading ? 'spinning' : ''} /> REFRESH</button>
          </div>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {loading && users.length === 0 ? <p className="admin-message">Loading user accounts…</p> : users.length === 0 && !error ? <p className="admin-message">No user accounts have been registered yet.</p> : <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>NAME</th><th>EMAIL</th><th>PHONE</th><th>ROLE</th><th>ADDRESSES</th><th>JOINED</th></tr></thead>
              <tbody>{users.map((user) => <tr key={user.id}>
                <td data-label="Name">{user.name}</td>
                <td data-label="Email">{user.email}</td>
                <td data-label="Phone">{user.phone}</td>
                <td data-label="Role"><span className={`admin-role ${user.role.toLowerCase()}`}>{user.role}</span></td>
                <td data-label="Addresses">{user.addressCount}</td>
                <td data-label="Joined">{new Date(user.createdAt).toLocaleDateString()}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
      </div>
    </main>
  );
}

export default AdminPage;
