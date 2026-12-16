import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product, ProductColorVariant } from '../data';
import ProductCard from '../components/ProductCard';
import type { SanitySiteSettings } from '../sanity/settings';

type HomePageProps = {
  onShop: () => void;
  onStory: () => void;
  onCategory: (category: string) => void;
  categories: string[];
  newArrivals: Product[];
  products: Product[];
  newArrivalsError: string;
  onProduct: (product: Product, colour?: ProductColorVariant) => void;
  wishlistIds: string[];
  onToggleWishlist: (product: Product) => void;
  settings: SanitySiteSettings | null;
};

function HomePage({ onShop, onStory, onCategory, categories, newArrivals, products, newArrivalsError, onProduct, wishlistIds, onToggleWishlist, settings }: HomePageProps) {
  return (
    <>
      <section className="hero-section">
        <img src={settings?.homeHeroImage ?? 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1800&q=90'} alt={settings?.homeHeroImageAlt ?? 'Fashion collection model'} />
        <div className="hero-overlay">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>{settings?.homeHeroEyebrow ?? 'THE HIGHWAY COLLECTION / 2026'}</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .12 }}>{settings?.homeHeroTitle ?? 'Made for wherever.'}</motion.h1>
          <button className="light-button" onClick={onStory}>OUR CLOTHING STORY <ArrowRight /></button>
        </div>
      </section>

      <section className="shop-section home-arrivals">
        <div className="section-heading">
          <div><p>{settings?.homeArrivalsEyebrow ?? 'JUST ADDED'}</p><h2>{settings?.homeArrivalsTitle ?? 'New arrivals'}</h2></div>
          <button className="text-button" onClick={onShop}>SHOP ALL <ArrowRight /></button>
        </div>
        {newArrivalsError
          ? <p className="no-products" role="alert">{newArrivalsError}</p>
          : newArrivals.length === 0
            ? <p className="no-products">{settings?.homeArrivalsEmpty ?? 'New pieces are on the way. Check back soon.'}</p>
            : <div className="product-grid">
              {newArrivals.map((product, index) => <ProductCard product={product} onProduct={onProduct} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={onToggleWishlist} delay={index * .05} key={product.id} />)}
            </div>}
      </section>

      <section className="category-strip" aria-label="Shop clothing categories">
        {categories.map((category) => (
          <button key={category} onClick={() => onCategory(category)}>{category}<ArrowRight /></button>
        ))}
      </section>

      <section className="shop-section home-arrivals">
        <div className="section-heading">
          <div><p>EXPLORE THE COLLECTION</p><h2>All clothing</h2></div>
          <button className="text-button" onClick={onShop}>SHOP ALL <ArrowRight /></button>
        </div>
        {newArrivalsError
          ? <p className="no-products" role="alert">{newArrivalsError}</p>
          : products.length === 0
            ? <p className="no-products">No clothing is available right now. Please check back soon.</p>
            : <div className="product-grid">
              {products.map((product, index) => <ProductCard product={product} onProduct={onProduct} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={onToggleWishlist} delay={index * .05} key={product.id} />)}
            </div>}
      </section>

      <section className="lookbook">
        <div style={settings?.lookbookImage ? { backgroundImage: `linear-gradient(180deg, transparent, rgba(0,0,0,.4)), url("${settings.lookbookImage}")` } : undefined}>
          <p>{settings?.lookbookEyebrow ?? 'FIELD NOTES / 04'}</p>
          <h2>{settings?.lookbookTitle ?? 'The Kathmandu to Anywhere edit'}</h2>
          <button onClick={onStory}>{settings?.lookbookCta ?? 'READ OUR DESIGN NOTES'} <ArrowRight /></button>
        </div>
      </section>
    </>
  );
}

export default HomePage;
