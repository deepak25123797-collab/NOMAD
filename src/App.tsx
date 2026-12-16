import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Heart, LogOut, Menu, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatNpr } from './data';
import type { Product, ProductColorVariant, ProductGroup } from './data';
import ProductCard from './components/ProductCard';
import PasswordInput from './components/PasswordInput';
import { useCart } from './store';
import { NEPAL_DISTRICTS, NEPAL_PROVINCES } from './nepal-locations';
import { sanityClient } from './sanity/client';
import { mapSanityProduct, productsQuery } from './sanity/queries';
import type { SanityProduct } from './sanity/queries';
import { siteSettingsQuery } from './sanity/settings';
import type { SanitySiteSettings } from './sanity/settings';
import HomePage from './pages/HomePage';
import StoryPage from './pages/StoryPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import './App.css';

const defaultShopCategories = ['T-Shirts', 'Hoodies', 'Jeans', 'Pants', 'Jackets', 'Co-ords', 'Bags', 'Accessories'];
const productGroups: Array<'All' | ProductGroup> = ['All', 'Upper-body clothing', 'Lower-body clothing', 'Bags', 'Accessories'];
const relatedGroups: Record<ProductGroup, ProductGroup[]> = {
  'Upper-body clothing': ['Lower-body clothing', 'Bags'],
  'Lower-body clothing': ['Upper-body clothing', 'Bags'],
  Bags: ['Accessories', 'Upper-body clothing'],
  Accessories: ['Bags', 'Upper-body clothing']
};
const searchSynonyms: Record<string, string[]> = {
  bag: ['bag', 'bags', 'tote', 'totes', 'carryall', 'backpack', 'crossbody'],
  bags: ['bag', 'bags', 'tote', 'totes', 'carryall', 'backpack', 'crossbody'],
  tote: ['tote', 'totes', 'bag', 'bags', 'carryall'],
  pants: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  trousers: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  jeans: ['pants', 'trousers', 'jeans', 'denim', 'bottoms'],
  shirt: ['shirt', 'tee', 't-shirt', 'top'],
  tee: ['shirt', 'tee', 't-shirt', 'top'],
  hoodie: ['hoodie', 'sweatshirt', 'fleece', 'top']
};
const accountServiceUnavailableMessage = 'Account service is unavailable. Check that the API and PostgreSQL database are configured and running. See README.md for setup steps.';
type AccountProfile = { id: string; name: string; username: string; email: string; phone: string; role: 'ADMIN' | 'CUSTOMER' };

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState(1);
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileUpdateError, setProfileUpdateError] = useState('');
  const [profileMode, setProfileMode] = useState<'register' | 'login'>('login');
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<{
    orderNumber: string;
    status: string;
    paymentStatus: string;
    total: number;
  } | null>(null);
  const orderIdempotencyKey = useRef(crypto.randomUUID());
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState<{ municipality: string; ward: string; street: string; landmark: string; postalCode: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [productGroup, setProductGroup] = useState<'All' | ProductGroup>('All');
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [payment, setPayment] = useState('khalti');
  const [province, setProvince] = useState<string>('Bagmati Province');
  const [district, setDistrict] = useState('Kathmandu');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColour, setSelectedColour] = useState('');
  const [databaseProducts, setDatabaseProducts] = useState<Product[]>([]);
  const [productsError, setProductsError] = useState('');
  const [siteSettings, setSiteSettings] = useState<SanitySiteSettings | null>(null);
  const cart = useCart();
  const wishlist = useCart((state) => state.wishlist);
  const toggleWishlist = useCart((state) => state.toggleWishlist);
  const wishlistIds = wishlist.map((product) => product.id);
  const isStoryPage = location.pathname === '/story';
  const isHomePage = location.pathname === '/';
  const isCatalogPage = location.pathname === '/shop' || location.pathname === '/new-arrivals';
  const isContactPage = location.pathname === '/contact';
  const catalogView: 'shop' | 'new' = location.pathname === '/new-arrivals' ? 'new' : 'shop';
  const categoryFromUrl = new URLSearchParams(location.search).get('category') ?? 'All';
  const category = categoryFromUrl;
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(async (response) => {
        const result = await response.json().catch(() => null) as {
          user?: AccountProfile;
          error?: string;
        } | null;
        if (!active) return;
        if (response.ok && result?.user) {
          setProfile(result.user);
          setProfileError('');
        } else if (response.status !== 401) {
          setProfileError(response.status >= 500 ? accountServiceUnavailableMessage : result?.error ?? 'Unable to verify your account. Please try again.');
        }
      })
      .catch(() => {
        if (active) setProfileError(accountServiceUnavailableMessage);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([
      sanityClient.fetch<SanityProduct[]>(productsQuery),
      sanityClient.fetch<SanitySiteSettings | null>(siteSettingsQuery)
    ])
      .then(([loadedProducts, loadedSettings]) => {
        if (active) {
          setDatabaseProducts(loadedProducts.map(mapSanityProduct));
          setSiteSettings(loadedSettings);
          setProductsError('');
        }
      })
      .catch((error: unknown) => {
        if (active) setProductsError(error instanceof Error ? error.message : 'Unable to load products.');
      });
    return () => { active = false; };
  }, []);
  const navigateTo = (destination: 'shop' | 'story' | 'contact') => {
    setMenuOpen(false);
    setSearch('');
    setMinPrice('');
    setMaxPrice('');
    navigate(destination === 'shop' ? '/shop' : destination === 'story' ? '/story' : '/contact');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const navigateHome = () => {
    setMenuOpen(false);
    navigate('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const selectCategory = (item: string) => {
    setProductGroup('All');
    navigate(item === 'All'
      ? `/${catalogView === 'new' ? 'new-arrivals' : 'shop'}`
      : `/${catalogView === 'new' ? 'new-arrivals' : 'shop'}?category=${encodeURIComponent(item)}`);
  };
  const selectProductGroup = (group: 'All' | ProductGroup) => {
    setProductGroup(group);
    navigate(`/${catalogView === 'new' ? 'new-arrivals' : 'shop'}`);
  };
  const openProduct = (product: Product, colour?: ProductColorVariant) => {
    setSelectedProduct(product);
    setSelectedSize(product.sizes?.[0] ?? '');
    setSelectedColour(colour?.hex ?? product.colorVariants[0]?.hex ?? product.colours[0] ?? '');
  };
  const startCheckout = () => {
    setCheckoutStep(profile ? 2 : 1);
    setProfileError('');
    setOrderConfirmation(null);
    orderIdempotencyKey.current = crypto.randomUUID();
    setCartOpen(false);
    setCheckoutOpen(true);
  };
  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authSubmitting) return;
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('fullName') ?? '').trim();
    const username = String(formData.get('username') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const phone = String(formData.get('phone') ?? '').trim();
    const password = String(formData.get('password') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');
    if (profileMode === 'register' && password !== confirmPassword) {
      setProfileError('The passwords do not match.');
      return;
    }
    setProfileError('');
    setAuthSubmitting(true);
    try {
      const response = await fetch(`/api/auth/${profileMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(profileMode === 'register'
          ? { name, username, email, phone, password }
          : { username, password })
      });
      const result = await response.json().catch(() => null) as {
        user?: AccountProfile;
        error?: string;
      } | null;
      if (!response.ok || !result?.user) {
        setProfileError(response.status >= 500 ? accountServiceUnavailableMessage : result?.error ?? 'Unable to continue. Please try again.');
        return;
      }
      setProfile(result.user);
      setProfileError('');
      if (checkoutOpen) setCheckoutStep(2);
    } catch {
      setProfileError(accountServiceUnavailableMessage);
    } finally {
      setAuthSubmitting(false);
    }
  };
  const signOut = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      if (!response.ok) {
        setProfileError('Unable to sign out. Please try again.');
        return;
      }
      setLogoutConfirmOpen(false);
      setProfile(null);
      setProfileMode('login');
      setProfileError('');
    } catch {
      setProfileError('Account service is unavailable. You could not be signed out.');
    }
  };
  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile || profileSaving) return;
    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get('newPassword') ?? '');
    const confirmNewPassword = String(formData.get('confirmNewPassword') ?? '');
    if (newPassword && newPassword !== confirmNewPassword) {
      setProfileUpdateError('The new passwords do not match.');
      return;
    }

    setProfileSaving(true);
    setProfileUpdateError('');
    setProfileNotice('');
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          currentPassword: String(formData.get('currentPassword') ?? ''),
          name: String(formData.get('name') ?? ''),
          username: String(formData.get('username') ?? ''),
          email: String(formData.get('email') ?? ''),
          phone: String(formData.get('phone') ?? ''),
          ...(newPassword ? { newPassword } : {})
        })
      });
      const result = await response.json().catch(() => null) as {
        user?: typeof profile;
        error?: string;
      } | null;
      if (!response.ok || !result?.user) {
        setProfileUpdateError(result?.error ?? (response.status >= 500 ? accountServiceUnavailableMessage : 'Unable to update your profile.'));
        return;
      }
      setProfile(result.user);
      setProfileDialogOpen(false);
      setProfileNotice('Your profile has been updated.');
    } catch {
      setProfileUpdateError(accountServiceUnavailableMessage);
    } finally {
      setProfileSaving(false);
    }
  };
  const saveDeliveryAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const address = {
      province,
      district,
      municipality: String(formData.get('municipality') ?? '').trim(),
      ward: String(formData.get('ward') ?? '').trim(),
      street: String(formData.get('street') ?? '').trim(),
      landmark: String(formData.get('landmark') ?? '').trim(),
      postalCode: String(formData.get('postalCode') ?? '').trim()
    };
    setProfileError('');
    try {
      const response = await fetch('/api/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(address)
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setProfileError(result.error ?? 'Unable to save this address. Please try again.');
        return;
      }
      setDeliveryAddress(address);
      setCheckoutStep(3);
    } catch {
      setProfileError('Account service is unavailable. Your address was not saved.');
    }
  };
  const placeOrder = async () => {
    if (orderSubmitting || !profile || !deliveryAddress || cart.items.length === 0) return;
    setOrderSubmitting(true);
    setProfileError('');
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          idempotencyKey: orderIdempotencyKey.current,
          paymentMethod: payment.toUpperCase(),
          items: cart.items.map((item) => ({
            productId: item.id,
            size: item.size,
            colour: item.colour,
            quantity: item.quantity
          })),
          province,
          district,
          ...deliveryAddress
        })
      });
      const result = await response.json().catch(() => null) as {
        order?: { orderNumber: string; status: string; paymentStatus: string; total: number };
        error?: string;
      } | null;
      if (!response.ok || !result?.order) {
        setProfileError(result?.error ?? (response.status >= 500 ? 'Unable to save your order. Please try again.' : 'The order could not be placed.'));
        return;
      }
      setOrderConfirmation(result.order);
      setCheckoutStep(4);
      cart.clear();
      orderIdempotencyKey.current = crypto.randomUUID();
    } catch {
      setProfileError('We could not confirm whether your order was saved. Retry safely; duplicate submissions are prevented.');
    } finally {
      setOrderSubmitting(false);
    }
  };
  const subtotal = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = ['Kathmandu','Lalitpur','Bhaktapur'].includes(district) ? (subtotal >= 5000 ? 0 : 150) : (subtotal >= 5000 ? 0 : 250);
  const vat = subtotal * 0.13;
  const total = subtotal + shipping + vat;
  const selectedColorVariant = selectedProduct?.colorVariants.find((variant) => variant.hex === selectedColour);
  const selectedStockQuantity = selectedColorVariant?.stockBySize?.find((stock) => stock.size === (selectedSize || 'One size'))?.quantity ?? 0;
  const selectedVariantIsOutOfStock = selectedStockQuantity < 1;

  const allProducts = databaseProducts;
  const shopCategories = useMemo(() => [
    'All',
    ...new Set([...defaultShopCategories, ...allProducts.map((product) => product.category)].filter(Boolean))
  ], [allProducts]);
  const availableCategories = shopCategories.slice(1);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const queryTerms = query.split(/\s+/).filter(Boolean);
    const minimum = minPrice === '' ? undefined : Number(minPrice);
    const maximum = maxPrice === '' ? undefined : Number(maxPrice);

    return allProducts.filter((product) => {
      const searchableDetails = [
        product.name,
        product.category,
        product.group,
        product.story,
        ...product.searchTerms,
        ...product.colours,
        ...product.colorVariants.map((variant) => variant.name)
      ].join(' ').toLocaleLowerCase();
      const matchesSearch = queryTerms.every((term) =>
        (searchSynonyms[term] ?? [term]).some((searchTerm) => searchableDetails.includes(searchTerm))
      );

      return (catalogView === 'shop' || product.badge === 'NEW') &&
        (category === 'All' || product.category === category) &&
        (productGroup === 'All' || product.group === productGroup) &&
        (!query || matchesSearch) &&
        (minimum === undefined || product.price >= minimum) &&
        (maximum === undefined || product.price <= maximum);
    });
  }, [allProducts, catalogView, category, productGroup, search, minPrice, maxPrice]);
  const recommendedProducts = useMemo(() => {
    const matchedIds = new Set(filtered.map((product) => product.id));
    const matchingGroup = filtered[0]?.group;
    const hasSearchCriteria = search.trim() || minPrice || maxPrice || category !== 'All' || productGroup !== 'All';
    if (!matchingGroup || !hasSearchCriteria) return [];
    const minimum = minPrice === '' ? undefined : Number(minPrice);
    const maximum = maxPrice === '' ? undefined : Number(maxPrice);

    const similarGroups = [matchingGroup, ...relatedGroups[matchingGroup]];
    return similarGroups.flatMap((similarGroup) => allProducts.filter((product) =>
      (catalogView === 'shop' || product.badge === 'NEW') &&
      product.group === similarGroup &&
      !matchedIds.has(product.id) &&
      (minimum === undefined || product.price >= minimum) &&
      (maximum === undefined || product.price <= maximum)
    )).slice(0, 4);
  }, [allProducts, catalogView, category, filtered, maxPrice, minPrice, productGroup, search]);

  if (authLoading) {
    return <main className="auth-loading" aria-live="polite"><span className="loading-mark">NOMAD<span>Nepal</span></span><p>Checking your account…</p></main>;
  }
  if (!profile) {
    return <LoginPage
      mode={profileMode}
      error={profileError}
      submitting={authSubmitting}
      onModeChange={(mode) => { setProfileMode(mode); setProfileError(''); }}
      onSubmit={submitProfile}
    />;
  }
  if (location.pathname === '/admin') {
    if (profile.role !== 'ADMIN') {
      return <main className="admin-denied"><p>403 · ADMIN ONLY</p><h1>You don’t have access to this page.</h1><button type="button" onClick={() => navigate('/')}>BACK TO STORE</button></main>;
    }
    return <AdminPage
      adminName={profile.name}
      authError={profileError}
      onSignOut={signOut}
    />;
  }

  return (
    <div className="app">
      <div className="announcement">{siteSettings?.announcement ?? 'Free shipping across Nepal on orders over Rs. 5,000'} <button onClick={() => navigateTo('shop')}>{siteSettings?.announcementCta ?? 'Shop now'}</button></div>
      <header className="header">
        <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
        <nav className="left-nav"><button onClick={navigateHome}>HOME</button><button onClick={() => navigateTo('story')}>STORY</button><button onClick={() => navigateTo('contact')}>CONTACT</button>{profile.role === 'ADMIN' && <button onClick={() => navigate('/admin')}>ADMIN</button>}</nav>
        <button className="brand" onClick={() => navigate('/')} aria-label="NOMAD Nepal home">NOMAD<span>Nepal</span></button>
        <div className="header-actions">
          <button className="icon-button wishlist-button" onClick={() => setWishlistOpen(true)} aria-label={`Open wishlist with ${wishlist.length} ${wishlist.length === 1 ? 'item' : 'items'}`}><Heart /><b>{wishlist.length}</b></button>
          <button className="icon-button profile-button" onClick={() => { setProfileNotice(''); setProfileUpdateError(''); setProfileDialogOpen(true); }} aria-label="Edit your profile" title="Profile"><UserRound /></button>
          <button className="icon-button cart-button" onClick={() => setCartOpen(true)} aria-label="Cart"><ShoppingBag /><b>{cart.items.reduce((sum, item) => sum + item.quantity, 0)}</b></button>
          <button className="icon-button logout-button" onClick={() => setLogoutConfirmOpen(true)} aria-label="Sign out" title="Sign out"><LogOut /></button>
        </div>
      </header>
      {profileError && <p className="auth-notice" role="alert">{profileError}</p>}
      {profileNotice && <p className="profile-notice" role="status">{profileNotice}</p>}

      <main>
        {isHomePage && <HomePage
          onShop={() => navigateTo('shop')}
          onStory={() => navigateTo('story')}
          onCategory={(item) => { navigate(`/shop?category=${encodeURIComponent(item)}`); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          categories={availableCategories}
          newArrivals={databaseProducts.filter((product) => product.badge === 'NEW').slice(0, 4)}
          products={databaseProducts}
          newArrivalsError={productsError}
          onProduct={openProduct}
          wishlistIds={wishlistIds}
          onToggleWishlist={toggleWishlist}
          settings={siteSettings}
        />}

        {isCatalogPage && <section className="shop-section" id="shop">
          <div className="section-heading"><div>{catalogView === 'new' && <p>{siteSettings?.newArrivalsEyebrow ?? 'JUST LANDED'}</p>}<h2>{catalogView === 'new' ? siteSettings?.newArrivalsTitle ?? 'New arrivals' : 'Shop'}</h2></div></div>
          <div className="toolbar">
            <div className="category-tabs">
              {shopCategories.map((item) => <button className={category === item ? 'active' : ''} onClick={() => selectCategory(item)} key={item}>{item}</button>)}
            </div>
            <button className="filter-button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}><SlidersHorizontal /> {filtersOpen ? 'CLOSE FILTERS' : 'FILTER'}</button>
          </div>
          {filtersOpen && <div className="filter-panel"><strong>SHOP BY CATEGORY</strong>{shopCategories.map((item) => <button className={category === item ? 'active' : ''} key={item} onClick={() => selectCategory(item)}>{item}</button>)}</div>}
          <div className="collection-search">
            <label className="search-wrap"><Search /><input aria-label="Search products by name, type, or details" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by item, type, colour, or style" /></label>
            <div className="search-parameters">
              <label className="type-search">GROUP <select aria-label="Filter by product group" value={productGroup} onChange={(event) => selectProductGroup(event.target.value as typeof productGroup)}>{productGroups.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <label className="type-search">ITEM <select aria-label="Filter by product category" value={category} onChange={(event) => selectCategory(event.target.value)}>{shopCategories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
              <div className="price-search">
              <span>PRICE RANGE</span>
              <label>From <span className="sr-only">minimum price in NPR</span><input aria-label="Minimum price in NPR" type="number" min="0" inputMode="numeric" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Rs. 0" /></label>
              <span className="price-separator">—</span>
              <label>To <span className="sr-only">maximum price in NPR</span><input aria-label="Maximum price in NPR" type="number" min="0" inputMode="numeric" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Any price" /></label>
              {(search || minPrice || maxPrice) && <button className="clear-search" onClick={() => { setSearch(''); setMinPrice(''); setMaxPrice(''); }}>CLEAR</button>}
              </div>
            </div>
          </div>
          <p className="search-result-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'} found</p>
          <div className="product-grid">
            {filtered.map((product, index) => <ProductCard product={product} onProduct={openProduct} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={toggleWishlist} delay={index * .05} key={product.id} />)}
          </div>
          {filtered.length === 0 && <p className="no-products">{allProducts.length === 0 ? siteSettings?.noProductsText ?? 'No published products yet. Add and publish products in the NOMAD Sanity Studio.' : siteSettings?.noSearchResultsText ?? 'No pieces match that search. Try another name or category.'}</p>}
          {recommendedProducts.length > 0 && <section className="related-results" aria-label="Similar product recommendations">
            <div className="section-heading"><div><p>{siteSettings?.recommendationsEyebrow ?? 'SIMILAR FINDS'}</p><h2>{siteSettings?.recommendationsTitle ?? 'Recommended for you'}</h2></div></div>
            <div className="product-grid">
              {recommendedProducts.map((product, index) => <ProductCard product={product} onProduct={openProduct} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={toggleWishlist} delay={index * .05} key={product.id} />)}
            </div>
          </section>}
        </section>}

        {isStoryPage && <StoryPage products={allProducts} onShop={() => navigateTo('shop')} settings={siteSettings} />}
        {isContactPage && <ContactPage settings={siteSettings} />}
      </main>

      <footer><div className="footer-brand">NOMAD<span>{siteSettings?.footerTagline ?? 'Designed in Nepal'}</span></div><div><h4>{siteSettings?.footerHelpTitle ?? 'HELP'}</h4><a>{siteSettings?.footerShippingLabel ?? 'Shipping & returns'}</a><a>{siteSettings?.footerSizeGuideLabel ?? 'Size guide'}</a><Link to="/contact">{siteSettings?.footerContactLabel ?? 'Contact us'}</Link></div><div><h4>{siteSettings?.footerFollowTitle ?? 'FOLLOW'}</h4><a>{siteSettings?.footerInstagramLabel ?? 'Instagram'}</a><a>{siteSettings?.footerTiktokLabel ?? 'TikTok'}</a><a>{siteSettings?.footerFacebookLabel ?? 'Facebook'}</a></div></footer>

      <AnimatePresence>{cartOpen && <><motion.div className="overlay" onClick={() => setCartOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /><motion.aside className="cart-drawer" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: .32 }}><div className="drawer-head"><h2>Your bag <span>({cart.items.reduce((sum, item) => sum + item.quantity, 0)})</span></h2><button onClick={() => setCartOpen(false)}><X /></button></div>{cart.items.length === 0 ? <div className="empty-cart"><ShoppingBag /><h3>Your bag is empty</h3><p>Explore the latest collection.</p><button onClick={() => setCartOpen(false)}>CONTINUE SHOPPING</button></div> : <><div className="cart-items">{cart.items.map((item) => <div className="cart-item" key={item.cartKey}><img src={item.image} alt={item.name} /><div><h3>{item.name}</h3><p>{item.size !== 'One size' ? `Size: ${item.size} · ` : ''}Colour: <i className="cart-colour-dot" style={{ backgroundColor: item.colorVariants.find((variant) => variant.name === item.colour)?.hex ?? item.colour }} /> {item.colour}</p><strong>{formatNpr(item.price)}</strong><div className="quantity"><button onClick={() => cart.changeQuantity(item.cartKey,-1)}><Minus /></button><span>{item.quantity}</span><button onClick={() => cart.changeQuantity(item.cartKey,1)}><Plus /></button></div></div><button className="remove" onClick={() => cart.remove(item.cartKey)}><X /></button></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{formatNpr(subtotal)}</strong></div><p>Shipping and VAT calculated at checkout</p><button className="checkout-button" onClick={startCheckout}>PROCEED TO CHECKOUT <ArrowRight /></button></div></>}</motion.aside></>}</AnimatePresence>

      <AnimatePresence>{wishlistOpen && <><motion.div className="overlay" onClick={() => setWishlistOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /><motion.aside className="cart-drawer wishlist-drawer" role="dialog" aria-modal="true" aria-label="Your wishlist" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: .32 }}>
        <div className="drawer-head"><h2>Wishlist <span>({wishlist.length})</span></h2><button onClick={() => setWishlistOpen(false)} aria-label="Close wishlist"><X /></button></div>
        {wishlist.length === 0 ? <div className="empty-cart"><Heart /><h3>Your wishlist is empty</h3><p>Save pieces you love and find them here.</p><button onClick={() => setWishlistOpen(false)}>CONTINUE SHOPPING</button></div> : <div className="wishlist-items">{wishlist.map((product) => {
          return <article className="wishlist-item" key={product.id}>
            <button type="button" className="wishlist-product" onClick={() => { setWishlistOpen(false); openProduct(product); }}><img src={product.image} alt={product.name} /><span><strong>{product.name}</strong><small>{formatNpr(product.price)}</small></span></button>
            <div className="wishlist-actions">
              <button
                type="button"
                className="wishlist-add"
                onClick={() => { setWishlistOpen(false); openProduct(product); }}
                aria-label={`Choose options for ${product.name}`}
              >SELECT OPTIONS <ShoppingBag /></button>
              <button type="button" className="wishlist-remove" onClick={() => toggleWishlist(product)} aria-label={`Remove ${product.name} from wishlist`}><X /></button>
            </div>
          </article>;
        })}</div>}
      </motion.aside></>}</AnimatePresence>

      <AnimatePresence>{checkoutOpen && <><motion.div className="overlay" onClick={() => setCheckoutOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /><motion.aside className="checkout-drawer" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: .32 }}>
        <div className="drawer-head"><h2>Checkout</h2><button onClick={() => setCheckoutOpen(false)} aria-label="Close checkout"><X /></button></div>
        <div className="checkout-progress"><span className={checkoutStep >= 1 ? 'current' : ''}>1 Profile</span><i /><span className={checkoutStep >= 2 ? 'current' : ''}>2 Delivery</span><i /><span className={checkoutStep >= 3 ? 'current' : ''}>3 Payment</span></div>
        <div className="checkout-body">
          {checkoutStep === 1 && <section>
            <p className="step">STEP 1 OF 3</p><h3>{profileMode === 'register' ? 'Create your profile' : 'Sign in to your profile'}</h3><p className="checkout-intro">{profileMode === 'register' ? 'Create an account to continue. Your email address will be your login ID.' : 'Enter the email and password for your account to continue.'}</p>
            <form className="form-grid" onSubmit={submitProfile}>
              {profileMode === 'register' && <label className="full">Full name<input name="fullName" autoComplete="name" required minLength={2} placeholder="Your full name" /></label>}
              <label className="full">Email / login ID<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
              {profileMode === 'register' && <label className="full">Mobile number<input name="phone" type="tel" autoComplete="tel" required pattern="^(\+977(?:-| )?)?9[78][0-9]{8}$" placeholder="+977 98XXXXXXXX" /></label>}
              <label className="full">Password<PasswordInput name="password" autoComplete={profileMode === 'register' ? 'new-password' : 'current-password'} required minLength={8} placeholder={profileMode === 'register' ? '8+ characters, upper/lowercase and number' : 'Your password'} /></label>
              {profileMode === 'register' && <label className="full">Confirm password<PasswordInput name="confirmPassword" autoComplete="new-password" required minLength={8} placeholder="Enter your password again" /></label>}
              {profileError && <p className="form-error full" role="alert">{profileError}</p>}
              <button className="checkout-button full" type="submit">{profileMode === 'register' ? 'CREATE PROFILE & CONTINUE' : 'SIGN IN & CONTINUE'} <ArrowRight /></button>
            </form>
            <p className="auth-switch">{profileMode === 'register' ? 'Already have a profile?' : 'New to NOMAD?'} <button type="button" onClick={() => { setProfileMode(profileMode === 'register' ? 'login' : 'register'); setProfileError(''); }}>{profileMode === 'register' ? 'Sign in' : 'Create an account'}</button></p>
          </section>}
          {checkoutStep === 2 && <section>
            <p className="step">STEP 2 OF 3</p><h3>Delivery address</h3><p className="checkout-intro">Delivering for {profile?.name} · {profile?.email}</p>
            <form className="form-grid" onSubmit={saveDeliveryAddress}>
              <label>Province<select value={province} onChange={(event) => { setProvince(event.target.value); setDistrict(NEPAL_DISTRICTS[event.target.value as keyof typeof NEPAL_DISTRICTS][0]); }}>{NEPAL_PROVINCES.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>District<select value={district} onChange={(event) => setDistrict(event.target.value)}>{NEPAL_DISTRICTS[province as keyof typeof NEPAL_DISTRICTS].map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Municipality<input name="municipality" required defaultValue={deliveryAddress?.municipality} placeholder="Kathmandu Metropolitan City" /></label>
              <label>Ward<input name="ward" inputMode="numeric" required pattern="[0-9]{1,2}" defaultValue={deliveryAddress?.ward} placeholder="Ward number" /></label>
              <label className="full">Street / Tole<input name="street" required defaultValue={deliveryAddress?.street} placeholder="House number and street" /></label>
              <label className="full">Landmark <span>(optional)</span><input name="landmark" defaultValue={deliveryAddress?.landmark} placeholder="Near a landmark" /></label>
              <label>Postal code <span>(optional)</span><input name="postalCode" inputMode="numeric" defaultValue={deliveryAddress?.postalCode} /></label>
              {profileError && <p className="form-error full" role="alert">{profileError}</p>}
              <div className="checkout-step-actions full"><button type="button" className="back-button" onClick={() => setCheckoutStep(1)}>BACK TO PROFILE</button><button type="submit" className="checkout-button">CONTINUE TO PAYMENT <ArrowRight /></button></div>
            </form>
          </section>}
          {checkoutStep === 3 && <section>
            <p className="step">STEP 3 OF 3</p><h3>Payment method</h3>
            <div className="checkout-account-summary"><strong>{profile?.name}</strong><span>Account ID: {profile?.id}</span><span>{profile?.email} · {profile?.phone}</span><span>{deliveryAddress?.street}, Ward {deliveryAddress?.ward}, {deliveryAddress?.municipality}, {district}, {province}</span><button className="back-button" onClick={() => setCheckoutStep(2)}>EDIT DELIVERY</button></div>
            <div className="payment-options">{[{id:'khalti',name:'Khalti',text:'Pay securely with your Khalti wallet',mark:'K'},{id:'esewa',name:'eSewa',text:'Pay with your eSewa mobile wallet',mark:'e'},{id:'cod',name:'Cash on Delivery',text:'Pay when your order arrives',mark:'COD'}].map((option) => <button type="button" className={payment === option.id ? 'selected' : ''} onClick={() => setPayment(option.id)} key={option.id}><i className={`pay-mark ${option.id}`}>{option.mark}</i><span><strong>{option.name}</strong><small>{option.text}</small></span><b /></button>)}</div>
            {payment !== 'cod' && <p className="payment-note">Online payment is not connected yet. The order will be saved as unpaid for the shop owner to follow up.</p>}
            {profileError && <p className="form-error" role="alert">{profileError}</p>}
          </section>}
          {checkoutStep === 4 && orderConfirmation && <section className="order-confirmation">
            <p className="step">ORDER RECEIVED</p><h3>Thank you, {profile?.name}</h3>
            <p>Your order has been saved and sent to the shop owner.</p>
            <div className="checkout-account-summary"><strong>Order {orderConfirmation.orderNumber}</strong><span>Order status: {orderConfirmation.status}</span><span>Payment status: {orderConfirmation.paymentStatus}</span><span>Total: {formatNpr(orderConfirmation.total)}</span></div>
            {orderConfirmation.paymentStatus === 'UNPAID' && <p className="payment-note">Payment is still pending. The shop owner can see your items and delivery details in the admin dashboard.</p>}
            <button type="button" className="checkout-button" onClick={() => { setCheckoutOpen(false); navigate('/'); }}>CONTINUE SHOPPING <ArrowRight /></button>
          </section>}
        </div>
        {checkoutStep !== 4 && <div className="checkout-summary"><div><span>Subtotal</span><strong>{formatNpr(subtotal)}</strong></div><div><span>Shipping · {district}</span><strong>{formatNpr(shipping)}</strong></div><div><span>VAT · 13%</span><strong>{formatNpr(Math.round(vat))}</strong></div><div className="total"><span>Total</span><strong>{formatNpr(Math.round(total))}</strong></div>{checkoutStep === 3 && <button className="checkout-button" onClick={() => void placeOrder()} disabled={orderSubmitting}>{orderSubmitting ? 'SAVING ORDER…' : 'PLACE ORDER'} {!orderSubmitting && <ArrowRight />}</button>}</div>}
      </motion.aside></>}</AnimatePresence>

      <AnimatePresence>{selectedProduct && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedProduct(null)}>
        <motion.div className="quick-modal" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" onClick={() => setSelectedProduct(null)} aria-label="Close product details"><X /></button>
          <div className="quick-modal-image">
            <img src={selectedColorVariant?.image ?? selectedProduct.image} alt={`${selectedProduct.name}${selectedColorVariant ? ` in ${selectedColorVariant.name}` : ''}`} />
            {!selectedColorVariant?.image && selectedColorVariant && <span className="color-tint" style={{ backgroundColor: selectedColorVariant.hex }} aria-hidden="true" />}
          </div>
          <div>
            <p>{selectedProduct.category}</p><h2>{selectedProduct.name}</h2><strong>{formatNpr(selectedProduct.price)}</strong><p className="modal-copy">{selectedProduct.story}</p>
            {selectedProduct.features.length > 0 && <ul className="product-features" aria-label="Product features">{selectedProduct.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
            {selectedProduct.sizes && <fieldset className="variant-group"><legend>Size <span>{selectedSize}</span></legend><div className="sizes">{selectedProduct.sizes.map((size) => {
              const quantity = selectedColorVariant?.stockBySize?.find((stock) => stock.size === size)?.quantity ?? 0;
              return <button type="button" className={`${selectedSize === size ? 'selected' : ''}${quantity < 1 ? ' out-of-stock' : ''}`} aria-pressed={selectedSize === size} aria-label={`${size}${quantity < 1 ? ', out of stock' : `, ${quantity} in stock`}`} onClick={() => setSelectedSize(size)} key={size}>{size}</button>;
            })}</div></fieldset>}
            {selectedProduct.colorVariants.length > 0 && <fieldset className="variant-group">
              <legend>Colour <span>{selectedColorVariant?.name ?? ''}</span></legend>
              <div className="colour-options">{selectedProduct.colorVariants.map((variant) => (
                <button type="button" className={`${selectedColour === variant.hex ? 'selected' : ''}${!variant.stockBySize?.some((stock) => stock.quantity > 0) ? ' out-of-stock' : ''}`} aria-label={`Select ${variant.name}${!variant.stockBySize?.some((stock) => stock.quantity > 0) ? ', out of stock' : ''}`} aria-pressed={selectedColour === variant.hex} title={variant.name} onClick={() => setSelectedColour(variant.hex)} key={variant.hex}><i style={{ backgroundColor: variant.hex }} /></button>
              ))}</div>
            </fieldset>}
            <p className={`stock-message${selectedVariantIsOutOfStock ? ' out-of-stock' : ''}`} aria-live="polite">{selectedVariantIsOutOfStock ? 'OUT OF STOCK' : `${selectedStockQuantity} in stock`}</p>
            <button className="checkout-button" disabled={selectedVariantIsOutOfStock || (Boolean(selectedProduct.sizes?.length) && !selectedSize)} onClick={() => {
              const colourName = selectedColorVariant?.name ?? selectedColour;
              cart.add({
                ...selectedProduct,
                image: selectedColorVariant?.image ?? selectedProduct.image
              }, selectedSize || undefined, colourName || undefined);
              setSelectedProduct(null);
              setCartOpen(true);
            }}>ADD TO BAG <ShoppingBag /></button>
          </div>
        </motion.div>
      </motion.div>}</AnimatePresence>

      <AnimatePresence>{profileDialogOpen && profile && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { if (!profileSaving) setProfileDialogOpen(false); }}>
        <motion.section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} onClick={(event) => event.stopPropagation()}>
          <div className="profile-dialog-heading">
            <div><p>YOUR ACCOUNT</p><h2 id="profile-dialog-title">Edit profile</h2></div>
            <button type="button" className="modal-close" aria-label="Close profile" disabled={profileSaving} onClick={() => setProfileDialogOpen(false)}><X /></button>
          </div>
          <p className="profile-dialog-copy">Update your contact and sign-in details. Confirm your current password to save changes.</p>
          <form className="profile-form" onSubmit={(event) => void updateProfile(event)}>
            <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={profile.name} /></label>
            <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_-]+" defaultValue={profile.username} /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={profile.email} /></label>
            <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required pattern="^(\\+977(?:-| )?)?9[78][0-9]{8}$" defaultValue={profile.phone} /></label>
            <label>New password <span>(leave blank to keep current)</span><PasswordInput name="newPassword" autoComplete="new-password" minLength={8} maxLength={72} placeholder="At least 8 characters" /></label>
            <label>Confirm new password<PasswordInput name="confirmNewPassword" autoComplete="new-password" minLength={8} maxLength={72} /></label>
            <label className="profile-current-password">Current password<PasswordInput name="currentPassword" autoComplete="current-password" required maxLength={72} /></label>
            {profileUpdateError && <p className="profile-form-error" role="alert">{profileUpdateError}</p>}
            <button className="checkout-button" type="submit" disabled={profileSaving}>{profileSaving ? 'SAVING PROFILE…' : 'SAVE CHANGES'} {!profileSaving && <ArrowRight />}</button>
          </form>
        </motion.section>
      </motion.div>}</AnimatePresence>

      <AnimatePresence>{logoutConfirmOpen && <motion.div className="modal-backdrop logout-confirm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLogoutConfirmOpen(false)}>
        <motion.div className="logout-confirm" role="dialog" aria-modal="true" aria-labelledby="logout-title" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} onClick={(event) => event.stopPropagation()}>
          <p>SIGN OUT</p>
          <h2 id="logout-title">Do you want to sign out?</h2>
          <span>You can sign back in using your username and password.</span>
          <div className="logout-confirm-actions">
            <button type="button" className="logout-back-button" onClick={() => setLogoutConfirmOpen(false)}>BACK</button>
            <button type="button" className="logout-confirm-button" onClick={signOut}>LOG OUT</button>
          </div>
        </motion.div>
      </motion.div>}</AnimatePresence>

      <AnimatePresence>{menuOpen && <motion.aside className="mobile-nav" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}><button onClick={() => setMenuOpen(false)}><X /></button><button onClick={navigateHome}>HOME</button><button onClick={() => navigateTo('story')}>STORY</button><button onClick={() => navigateTo('contact')}>CONTACT</button>{profile.role === 'ADMIN' && <button onClick={() => { setMenuOpen(false); navigate('/admin'); }}>ADMIN</button>}</motion.aside>}</AnimatePresence>
    </div>
  );
}

export default App;
