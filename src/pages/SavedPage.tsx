import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useCatalog, useShopper } from '../store';

function SavedPage() {
  const saved = useShopper((state) => state.saved);
  const { products, status } = useCatalog();
  const items = products.filter(({ id }) => saved.includes(id));
  return (
    <div className="shop">
      <title>Saved items | NOMAD Nepal</title>
      <h1>Saved items</h1>
      {status === 'ready' && items.length === 0
        ? <div className="empty"><p>Nothing saved yet. Tap the heart on anything you want to come back to.</p><Link to="/shop" className="button button-dark">Go to the shop</Link></div>
        : <div className="grid">{items.map((product) => <ProductCard product={product} key={product.id} />)}</div>}
    </div>
  );
}

export default SavedPage;
