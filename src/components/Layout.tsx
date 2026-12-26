import { useEffect, useState } from 'react';
import { Heart, LogOut, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import StudioLink from './StudioLink';
import { FREE_DELIVERY_FROM, formatNpr } from '../lib/pricing';
import { matchesSearch } from '../lib/search';
import { useAccount, useBag, useCatalog, useSections, useShopper, useUi } from '../store';
import BagLines from './BagLines';
import Drawer from './Drawer';
import Photo from './Photo';
import { Logo } from './Plate';
import SignOutButton from './SignOutButton';

function Header() {
  const settings = useCatalog((state) => state.settings);
  const sections = useSections();
  const user = useAccount((state) => state.user);
  const saved = useShopper((state) => state.saved.length);
  const open = useUi((state) => state.open);
  const clearJustAdded = useShopper((state) => state.clearJustAdded);
  const { count } = useBag();

  return (
    <>
      <aside className="notice" aria-label="Shop news">
        <p>{settings.announcement ?? `Free delivery across Nepal on orders over ${formatNpr(FREE_DELIVERY_FROM)}`}</p>
        <nav aria-label="Quick links">
          <Link to="/track">Track an order</Link>
          <Link to="/delivery">Delivery</Link>
          {user?.role === 'ADMIN' && <StudioLink label="Studio" />}
        </nav>
      </aside>
      <header className="header">
        <button type="button" className="icon-button header-menu" aria-label="Menu" aria-haspopup="dialog" onClick={() => open('menu')}><Menu /></button>
        <Link to="/" className="header-logo"><Logo /><span className="sr-only">, home</span></Link>
        <nav className="sections" aria-label="Sections">
          <NavLink to="/new-arrivals">New in</NavLink>
          {sections.map(({ name, slug }) => <NavLink to={`/shop/${slug}`} key={slug}>{name}</NavLink>)}
          <NavLink to="/shop" end>View all</NavLink>
        </nav>
        <div className="header-icons">
          <button type="button" className="icon-button" aria-label="Search" aria-haspopup="dialog" onClick={() => open('search')}><Search /></button>
          <Link to="/account" className="icon-button wide-only" aria-label="Your account"><User /></Link>
          <Link to="/saved" className="icon-button wide-only" aria-label={`Saved items, ${saved}`}><Heart />{saved > 0 && <b>{saved}</b>}</Link>
          <button type="button" className="icon-button" aria-label={`Bag, ${count} ${count === 1 ? 'item' : 'items'}`} aria-haspopup="dialog" onClick={() => { clearJustAdded(); open('bag'); }}><ShoppingBag />{count > 0 && <b>{count}</b>}</button>
          {user && <SignOutButton label={<><LogOut />Sign out</>} className="header-text wide-only" />}
        </div>
      </header>
    </>
  );
}

function MenuDrawer({ onClose }: { onClose: () => void }) {
  const settings = useCatalog((state) => state.settings);
  const sections = useSections();
  const user = useAccount((state) => state.user);
  const saved = useShopper((state) => state.saved.length);
  return (
    <Drawer title="Menu" side="left" onClose={onClose} footer={user && <>
      <SignOutButton label={<><LogOut />Sign out</>} className="button button-line menu-sign-out" />
    </>}>
      <nav className="menu-sections" aria-label="Shop sections">
        <Link to="/new-arrivals">New in</Link>
        {sections.map(({ name, slug, items }) => (
          <Link to={`/shop/${slug}`} key={slug}>{name}<Photo src={items[0].image} focus={items[0].focus} alt="" sizes="48px" /></Link>
        ))}
        <Link to="/shop">View all</Link>
      </nav>
      <nav className="menu-links" aria-label="Account and help">
        {user?.role === 'ADMIN' && <StudioLink label="Studio" />}
        <Link to="/account">Your account</Link>
        <Link to="/saved">Saved items{saved > 0 && ` (${saved})`}</Link>
        <Link to="/track">Track or cancel an order</Link>
        <Link to="/delivery">Delivery and payment</Link>
        <Link to="/story">Our story</Link>
        <Link to="/contact">Contact</Link>
        {settings.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noreferrer">Instagram</a>}
      </nav>
    </Drawer>
  );
}

function SearchDrawer({ onClose }: { onClose: () => void }) {
  const products = useCatalog((state) => state.products);
  const sections = useSections();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const query = text.trim();
  const found = query ? products.filter((product) => matchesSearch(product, query)) : [];
  return (
    <Drawer title="Search" side="top" onClose={onClose}>
      <form role="search" onSubmit={(event) => {
        event.preventDefault();
        if (!query) return;
        navigate(`/shop?q=${encodeURIComponent(query)}`);
        onClose();
      }}>
        <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Jacket, black, tote…" aria-label="Search the shop" />
        <button type="submit" className="button button-dark">Search</button>
      </form>
      <p className="sr-only" role="status">{query && `${found.length} items found`}</p>
      {query
        ? found.length > 0
          ? <ul className="search-results">{found.slice(0, 6).map((product) => (
              <li key={product.id}><Link to={`/product/${product.slug}`}>
                <Photo src={product.image} focus={product.focus} alt="" sizes="160px" />
                <strong>{product.name}</strong><span>{formatNpr(product.price)}</span>
              </Link></li>
            ))}</ul>
          : <p>Nothing matches “{query}”. Try a section, a colour or a shorter word.</p>
        : <nav className="chips" aria-label="Browse sections">{sections.map(({ name, slug }) => <Link to={`/shop/${slug}`} key={slug}>{name}</Link>)}</nav>}
    </Drawer>
  );
}

function BagDrawer({ onClose }: { onClose: () => void }) {
  const { count, subtotal } = useBag();
  const justAdded = useShopper((state) => state.justAdded);
  const missing = FREE_DELIVERY_FROM - subtotal;
  return (
    <Drawer title={count ? `Your bag (${count})` : 'Your bag'} side="right" onClose={onClose} footer={count > 0 && <>
      <p className="bag-total"><span>Items</span><strong>{formatNpr(subtotal)}</strong></p>
      <p className="muted">{missing > 0 ? `Add ${formatNpr(missing)} more and delivery is free.` : 'Delivery is free.'} 13% VAT is added at checkout.</p>
      <Link to="/checkout" className="button button-red button-wide">Order now</Link>
    </>}>
      {justAdded && count > 0 && <p className="success" role="status">{justAdded}</p>}
      {count > 0
        ? <BagLines />
        : <div className="empty"><p>Your bag is empty.</p><Link to="/shop" className="button button-dark">Go to the shop</Link></div>}
    </Drawer>
  );
}

const YEAR = new Date().getFullYear();

function Footer() {
  const settings = useCatalog((state) => state.settings);
  const sections = useSections();
  const wallets = [settings.esewaNumber && 'eSewa', settings.khaltiNumber && 'Khalti'].filter(Boolean);
  const social = [['Instagram', settings.instagramUrl], ['Facebook', settings.facebookUrl], ['TikTok', settings.tiktokUrl]] as const;
  return (
    <footer className="footer">
      <div><Logo /><p>Unisex clothes, designed in Nepal.</p></div>
      <nav aria-labelledby="footer-shop">
        <h2 id="footer-shop">Shop</h2>
        <Link to="/new-arrivals">New in</Link>
        {sections.map(({ name, slug }) => <Link to={`/shop/${slug}`} key={slug}>{name}</Link>)}
      </nav>
      <nav aria-labelledby="footer-help">
        <h2 id="footer-help">Help</h2>
        <Link to="/track">Track or cancel an order</Link>
        <Link to="/delivery">Delivery and payment</Link>
        <Link to="/contact">Contact</Link>
        <Link to="/returns">Returns and refunds</Link>
      </nav>
      <nav aria-labelledby="footer-nomad">
        <h2 id="footer-nomad">NOMAD</h2>
        <Link to="/story">Our story</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        {/* Made by the build (vite.config.ts), so it is a file, not a page of the app. */}
        <a href="/third-party-licenses.md">Open-source licences</a>
        {social.map(([name, url]) => url && <a href={url} key={name} target="_blank" rel="noreferrer">{name}</a>)}
      </nav>
      <p className="footer-end">© {YEAR} {settings.businessName || 'NOMAD Nepal'}{settings.panNumber && `, PAN ${settings.panNumber}`}. Prices in Nepali rupees. Pay by cash on delivery{wallets.map((name) => `, ${name}`).join('')}.</p>
    </footer>
  );
}

function Layout() {
  const { pathname } = useLocation();
  const { status, load } = useCatalog();
  const { panel, close } = useUi();
  useEffect(() => { close(); }, [pathname, close]);
  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main">
        {status === 'error' && <div className="load-error" role="alert">
          <p>The products did not load. Check your internet and try again.</p>
          <button type="button" className="button button-dark" onClick={() => void load()}>Try again</button>
        </div>}
        <div className="page-fade" key={pathname}><Outlet /></div>
      </main>
      <Footer />
      {panel === 'menu' && <MenuDrawer onClose={close} />}
      {panel === 'search' && <SearchDrawer onClose={close} />}
      {panel === 'bag' && <BagDrawer onClose={close} />}
      <ScrollRestoration />
    </div>
  );
}

export default Layout;
