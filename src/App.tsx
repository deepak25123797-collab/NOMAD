import { lazy, Suspense, useEffect } from 'react';
import { createBrowserRouter, Link, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import AccountCheck from './components/AccountCheck';
import Layout from './components/Layout';
import SignOutButton from './components/SignOutButton';
import { studioUrl } from './components/StudioLink';
import { inStudio } from './pages/admin/studio';
import AccountPage from './pages/AccountPage';
import CheckoutPage from './pages/CheckoutPage';
import ContactPage from './pages/ContactPage';
import DeliveryPage from './pages/DeliveryPage';
import HomePage from './pages/HomePage';
import { PrivacyPage, ReturnsPage, TermsPage } from './pages/LegalPages';
import LoginPage from './pages/LoginPage';
import OrderPage from './pages/OrderPage';
import ProductPage from './pages/ProductPage';
import SavedPage from './pages/SavedPage';
import ShopPage from './pages/ShopPage';
import StoryPage from './pages/StoryPage';
import TrackPage from './pages/TrackPage';
import Skeleton from './components/Skeleton';
import { useAccount, useCatalog } from './store';

// Shoppers never need the admin page, so it is only downloaded when opened.
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
// Demo of the try-on figure: not linked from the shop yet.

/** Everything except the sign-in page sits behind this. */
function SignedInOnly() {
  const { user, checked, signedOut } = useAccount();
  const { pathname, search } = useLocation();
  if (!checked) return <AccountCheck />;
  // Someone who pressed Sign out starts fresh, so the next person does not land on their page.
  if (!user) return <Navigate to="/login" replace state={signedOut ? null : { from: pathname + search }} />;
  // A password the owner sent by message is known to more than one person, so it is replaced first.
  if (user.mustChangePassword && pathname !== '/account') return <Navigate to="/account" replace />;
  return <Outlet />;
}

/** Admin has no page of its own any more: it lives in Sanity Studio, which has its own sign-in. */
function GoToStudio() {
  useEffect(() => { window.location.replace(studioUrl); }, []);
  return <p className="page-message">Opening Studio…</p>;
}

function AdminOnly() {
  const user = useAccount((state) => state.user);
  if (!user) return null;
  if (user.role !== 'ADMIN') return <NotAdmin username={user.username} />;
  return <Suspense fallback={<Skeleton label="Opening admin" />}><AdminPage /></Suspense>;
}

function NotAdmin({ username }: { username: string }) {
  return (
    <div className="page-message">
      <title>Admin | NOMAD Nepal</title>
      <h1>This account cannot open the admin page</h1>
      <p>You are signed in as <strong>{username}</strong>, which is a customer account. Sign in with the shop owner's account instead.</p>
      <SignOutButton label="Use another account" className="button button-dark" />
      <Link to="/">Back to the shop</Link>
    </div>
  );
}

function NotFound() {
  return (
    <div className="page-message">
      <title>Page not found | NOMAD Nepal</title>
      <h1>There is nothing at this address</h1>
      <p>The link may be old, or the item may have been taken down.</p>
      <Link to="/shop" className="button button-dark">Go to the shop</Link>
    </div>
  );
}

/** Mostly seen by someone who had the shop open while a new version went online. */
function PageBroke() {
  return (
    <div className="page-message" role="alert">
      <title>Something went wrong | NOMAD Nepal</title>
      <h1>This page did not open</h1>
      <p>The shop may have just been updated. Your bag is safe.</p>
      <button type="button" className="button button-dark" onClick={() => window.location.reload()}>Reload the page</button>
      <a href="/">Go to the front page</a>
    </div>
  );
}

const router = createBrowserRouter([{ errorElement: <PageBroke />, children: [
  { path: '/login', element: <LoginPage /> },
  // Open to everyone: people read these before they have an account.
  { path: '/privacy', element: <PrivacyPage /> },
  { path: '/terms', element: <TermsPage /> },
  { path: '/returns', element: <ReturnsPage /> },
  // Admin lives in Sanity Studio, which has its own sign-in. Only Studio's Orders tab shows these pages.
  ...(inStudio ? [] : [{ path: '/admin/*', element: <GoToStudio /> }]),
  {
    element: <SignedInOnly />,
    children: [
      ...(inStudio ? [{ path: '/admin/*', element: <AdminOnly /> }] : []),
      { element: <Layout />, children: [
        { path: '/', element: <HomePage /> },
        { path: '/shop', element: <ShopPage /> },
        { path: '/shop/:section', element: <ShopPage /> },
        { path: '/new-arrivals', element: <ShopPage newOnly /> },
        { path: '/product/:slug', element: <ProductPage /> },
        { path: '/saved', element: <SavedPage /> },
        { path: '/checkout', element: <CheckoutPage /> },
        { path: '/orders/:orderNumber', element: <OrderPage /> },
        { path: '/track', element: <TrackPage /> },
        { path: '/account', element: <AccountPage /> },
        { path: '/story', element: <StoryPage /> },
        { path: '/delivery', element: <DeliveryPage /> },
        { path: '/contact', element: <ContactPage /> },
        { path: '*', element: <NotFound /> }
      ] }
    ]
  }
] }]);

function App() {
  useEffect(() => {
    void useCatalog.getState().load();
    void useAccount.getState().load();

    // The Back button can bring back a page exactly as it was, even after that person signed out.
    const recheck = async (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const before = useAccount.getState().user?.id;
      await useAccount.getState().load();
      if (useAccount.getState().user?.id !== before) window.location.reload();
    };
    const onShow = (event: PageTransitionEvent) => void recheck(event);
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);
  return <RouterProvider router={router} />;
}

export default App;
