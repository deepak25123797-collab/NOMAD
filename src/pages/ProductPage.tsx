import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ChevronDown, Ruler } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LiquidHeart from '../components/LiquidHeart';
import Photo from '../components/Photo';
import ProductCard from '../components/ProductCard';
import Reveal from '../components/Reveal';
import { firstColour, isSoldOut, ONE_SIZE, optionLabel, stockOf } from '../data';
import type { Product, ProductGroup } from '../data';
import { garmentKind, hasChart, recommend } from '../lib/fit';
import { bodyFrom, useFitProfile } from '../lib/fitProfile';
import { photoTransitionName, useElastic } from '../lib/motion';
import { FREE_DELIVERY_FROM, formatNpr, OUTSIDE_DELIVERY, VALLEY_DELIVERY } from '../lib/pricing';
import { sectionSlug } from '../lib/sections';
import { whatsappLink } from '../sanity/settings';
import { useCatalog, useShopper, useUi } from '../store';

/** The size finder is loaded only when someone opens it. */
const TryOn = lazy(() => import('../components/TryOn'));

const goesWith: Record<ProductGroup, ProductGroup[]> = {
  'Upper-body clothing': ['Lower-body clothing', 'Bags', 'Upper-body clothing', 'Accessories'],
  'Lower-body clothing': ['Upper-body clothing', 'Bags', 'Lower-body clothing', 'Accessories'],
  Bags: ['Bags', 'Accessories', 'Upper-body clothing', 'Lower-body clothing'],
  Accessories: ['Accessories', 'Bags', 'Upper-body clothing', 'Lower-body clothing']
};

function ProductDetails({ product }: { product: Product }) {
  const { products, settings } = useCatalog();
  const { add, toggleSaved, markViewed } = useShopper();
  const openPanel = useUi((state) => state.open);
  // Read once, so this product does not jump into its own list.
  const [viewedBefore] = useState(() => useShopper.getState().viewed.filter((id) => id !== product.id));
  const actions = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const photoStrip = useRef<HTMLDivElement>(null);
  useElastic(photoStrip, 'x');
  const [showBuyBar, setShowBuyBar] = useState(false);
  const saved = useShopper((state) => state.saved.includes(product.id));
  const navigate = useNavigate();
  const [colour, setColour] = useState(() => firstColour(product));
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : '');
  const [askSize, setAskSize] = useState(false);
  const [finding, setFinding] = useState(false);
  // Clothing with sizes on the chart gets the size finder; bags and accessories do not.
  const kind = garmentKind(product);
  const canFind = Boolean(kind) && product.sizes.some(hasChart);
  const profile = useFitProfile();
  const ourPick = canFind && kind && profile.used ? recommend(kind, product.sizes.filter(hasChart), bodyFrom(profile), profile.preference) : null;
  const variant = product.colorVariants.find(({ name }) => name === colour);
  // With several colours, show only the picked one, so the photo always matches what arrives.
  const photos = product.colorVariants.length > 1 && variant?.image
    ? [variant.image]
    : [...new Set([variant?.image ?? product.image, product.image, product.hoverImage ?? ''])].filter(Boolean);
  const stock = size ? stockOf(product, colour, size) : 0;
  const soldOut = isSoldOut(product);
  const pairs = product.group ? goesWith[product.group] : [];
  const rank = (item: Product) => item.category === product.category && !product.group ? -2 : item.group ? pairs.indexOf(item.group) : pairs.length;
  const related = products
    .filter(({ id }) => id !== product.id)
    .toSorted((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b))
      || rank(a) - rank(b))
    .slice(0, 4);

  const recent = viewedBefore.flatMap((id) => products.find((item) => item.id === id) ?? []).slice(0, 4);

  useEffect(() => { markViewed(product.id); }, [markViewed, product.id]);
  // Phones get a bar with the price and button whenever the main buttons are off screen.
  useEffect(() => {
    if (!actions.current) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting));
    observer.observe(actions.current);
    return () => observer.disconnect();
  }, []);

  const pickColour = (name: string) => {
    setColour(name);
    if (size !== ONE_SIZE && stockOf(product, name, size) < 1) setSize('');
  };

  const pick = (then?: () => void) => {
    if (!size || stock < 1) {
      setAskSize(true);
      options.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    add(product, size, colour);
    then?.();
  };

  return (
    <>
      <title>{`${product.name}, ${formatNpr(product.price)} | NOMAD Nepal`}</title>
      <meta name="description" content={product.story} />
      <div className="product">
        <div className={`product-photos${photos.length > 1 ? ' product-photos-many' : ''}`} ref={photoStrip}>
          {photos.map((photo, index) => <Photo key={photo} src={photo} alt={index === 0 ? product.name : ''} focus={photo === product.image ? product.focus : undefined} sizes="(max-width: 900px) 100vw, 55vw" eager={index === 0} transitionName={index === 0 ? photoTransitionName(product.slug) : undefined} />)}
        </div>
        <div className="product-info">
          <nav className="crumbs" aria-label="Where you are">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><Link to={`/shop/${sectionSlug(product.category)}`}>{product.category}</Link>
          </nav>
          <h1>{product.name}</h1>
          <p className="product-price">{formatNpr(product.price)} <small>plus 13% VAT</small></p>

          <div className="product-options" ref={options}>
          {product.colorVariants.length > 1
            ? <fieldset>
                <legend>Colour: {colour}</legend>
                <div className="swatches swatches-large">
                  {product.colorVariants.map(({ name, hex }) => (
                    <button type="button" key={name} aria-label={name} aria-pressed={name === colour} onClick={() => pickColour(name)}><i style={{ backgroundColor: hex }} /></button>
                  ))}
                </div>
              </fieldset>
            : colour && colour !== 'Default' && <p>Colour: {colour}</p>}

          {product.sizes[0] !== ONE_SIZE && <fieldset>
            <legend>Size</legend>
            <div className="sizes">
              {product.sizes.map((name) => (
                <button type="button" key={name} aria-pressed={name === size} disabled={stockOf(product, colour, name) < 1} onClick={() => { setSize(name); setAskSize(false); }}>{name}</button>
              ))}
            </div>
          </fieldset>}

          {canFind && <div className="size-finder">
            <button type="button" className="button button-line" onClick={() => setFinding(true)}><Ruler size={18} /> Find your size</button>
            {ourPick?.best && <p>{ourPick.fits
              ? <>Our pick for you: <strong>{ourPick.best.size}</strong>{stockOf(product, colour, ourPick.best.size) < 1 && ' (sold out in this colour)'}</>
              : 'None of the sizes fits you comfortably'}</p>}
          </div>}

          <p className="product-hint" role="status">
            {askSize ? <span className="error">{size === ONE_SIZE ? 'This colour is sold out.' : 'Choose a size first.'}</span> : stock > 0 && stock <= 3 ? `Only ${stock} left` : ''}
          </p>
          </div>
          {soldOut
            ? <p className="product-sold">Sold out for now</p>
            : <div className="product-actions" ref={actions}>
                <button type="button" className="button button-red" onClick={() => pick(() => navigate('/checkout'))}>Order now</button>
                <button type="button" className="button button-line" onClick={() => pick(() => openPanel('bag'))}>Add to bag</button>
              </div>}
          <p className="product-more">
            <button type="button" className="text-button save-later" onClick={() => toggleSaved(product.id)}><LiquidHeart full={saved} />{saved ? 'Saved. Remove?' : 'Save for later'}</button>
            {settings.whatsappNumber && <a href={whatsappLink(settings.whatsappNumber, `Hello, I would like to ask about ${product.name}${size ? ` (${optionLabel(size, colour)})` : ''}: ${window.location.href}`)} target="_blank" rel="noreferrer">Ask on WhatsApp</a>}
          </p>

          <div className="product-notes">
            <details open>
              <summary>About this item <ChevronDown /></summary>
              <p>{product.story}</p>
              {product.features.length > 0 && <ul>{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
            </details>
            <details>
              <summary>Delivery and payment <ChevronDown /></summary>
              <p>{formatNpr(VALLEY_DELIVERY)} in Kathmandu Valley, {formatNpr(OUTSIDE_DELIVERY)} elsewhere. Free over {formatNpr(FREE_DELIVERY_FROM)}.</p>
              <p>Pay in cash when it arrives{settings.esewaNumber && ', by eSewa'}{settings.khaltiNumber && ', by Khalti'}. 13% VAT is added at checkout.</p>
            </details>
            <details>
              <summary>{settings.returnsPolicy ? 'Cancelling and returns' : 'Cancelling'} <ChevronDown /></summary>
              <p>You can cancel on <Link to="/track">your order page</Link> until we confirm the order.</p>
              {settings.returnsPolicy && <p className="prose">{settings.returnsPolicy}</p>}
            </details>
          </div>
        </div>
      </div>
      {related.length > 0 && <section className="related" aria-labelledby="related">
        <h2 id="related">Goes well with</h2>
        <div className="grid">{related.map((item) => <ProductCard product={item} key={item.id} />)}</div>
      </section>}
      {recent.length > 0 && <section className="related" aria-labelledby="recent">
        <h2 id="recent">Recently viewed</h2>
        <div className="grid">{recent.map((item) => <ProductCard product={item} key={item.id} />)}</div>
      </section>}
      {finding && kind && <Suspense fallback={null}>
        <TryOn product={product} kind={kind} colour={colour} onColour={pickColour} size={size}
          onChoose={(name) => { setSize(name); setAskSize(false); }} onClose={() => setFinding(false)} />
      </Suspense>}
      {!soldOut && showBuyBar && <div className="buy-bar">
        <p><strong>{product.name}</strong><span>{formatNpr(product.price)}{size && size !== ONE_SIZE && `, ${size}`}</span></p>
        <button type="button" className="button button-red" onClick={() => pick(() => openPanel('bag'))}>{size ? 'Add to bag' : 'Choose size'}</button>
      </div>}
    </>
  );
}

function ProductPage() {
  const { slug } = useParams();
  const { products, status } = useCatalog();
  const product = products.find((item) => item.slug === slug);
  return (
    <Reveal ready={Boolean(product) || status === 'ready'} placeholder={<div className="product"><div className="card-loading" /></div>}>
      {product
        ? <ProductDetails product={product} key={product.id} />
        : <div className="page-message">
          <title>Item not found | NOMAD Nepal</title>
          <h1>This item is no longer in the shop</h1>
          <Link to="/shop" className="button button-dark">See what is</Link>
        </div>}
    </Reveal>
  );
}

export default ProductPage;
