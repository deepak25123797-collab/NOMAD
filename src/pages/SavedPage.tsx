import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import type { Product } from '../data';
import { calm } from '../lib/motion';
import { useCatalog, useShopper } from '../store';

const LEAVE_MS = 320;

function SavedPage() {
  const saved = useShopper((state) => state.saved);
  const { products, status } = useCatalog();
  const items = useMemo(() => products.filter(({ id }) => saved.includes(id)), [products, saved]);

  // An item taken off the list fades out where it stands before the list closes up, and after the last one
  // the empty message takes its place.
  const [shown, setShown] = useState<Product[]>(items);
  const [lastItems, setLastItems] = useState(items);
  if (items !== lastItems) {
    setLastItems(items);
    const kept = new Set(items.map(({ id }) => id));
    setShown(calm()
      ? items
      : [...shown.filter(({ id }) => kept.has(id) || products.some((product) => product.id === id)), ...items.filter(({ id }) => !shown.some((product) => product.id === id))]);
  }
  const leaving = shown.some(({ id }) => !saved.includes(id));
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setShown(items), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, items]);

  return (
    <div className="shop">
      <title>Saved items | NOMAD Nepal</title>
      <h1>Saved items</h1>
      {status === 'ready' && shown.length === 0
        ? <div className="empty"><p>Nothing saved yet. Tap the heart on anything you want to come back to.</p><Link to="/shop" className="button button-dark">Go to the shop</Link></div>
        : <div className="grid">{shown.map((product) => (
            saved.includes(product.id)
              ? <ProductCard product={product} key={product.id} />
              : <div className="card-leaving" key={product.id} aria-hidden="true" inert><ProductCard product={product} /></div>
          ))}</div>}
    </div>
  );
}

export default SavedPage;
