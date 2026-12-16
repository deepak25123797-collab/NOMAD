import { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Plus } from 'lucide-react';
import { formatNpr } from '../data';
import type { Product, ProductColorVariant } from '../data';

type ProductCardProps = {
  product: Product;
  onProduct: (product: Product, colour?: ProductColorVariant) => void;
  isWishlisted: boolean;
  onToggleWishlist: (product: Product) => void;
  delay?: number;
};

function ProductCard({ product, onProduct, isWishlisted, onToggleWishlist, delay = 0 }: ProductCardProps) {
  const [selectedHex, setSelectedHex] = useState(product.colorVariants[0]?.hex ?? '');
  const selectedVariant = product.colorVariants.find((variant) => variant.hex === selectedHex);
  const selectedImage = selectedVariant?.image ?? product.image;
  const hasVariantImage = Boolean(selectedVariant?.image);
  const isOutOfStock = product.colorVariants.every((variant) =>
    !variant.stockBySize?.some((stock) => stock.quantity > 0)
  );

  const openProduct = () => onProduct(product, selectedVariant);

  return (
    <motion.article
      className="product-card"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay }}
    >
      <div className={`product-image${hasVariantImage ? ' has-variant-image' : ''}`} onClick={openProduct}>
        {product.badge && <span className="badge">{product.badge}</span>}
        {isOutOfStock && <span className="stock-badge">OUT OF STOCK</span>}
        <button
          type="button"
          className={`wish${isWishlisted ? ' active' : ''}`}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          onClick={(event) => { event.stopPropagation(); onToggleWishlist(product); }}
        ><Heart fill={isWishlisted ? 'currentColor' : 'none'} /></button>
        <img className="primary" src={selectedImage} alt={product.name} />
        {!hasVariantImage && <span className="color-tint" style={{ backgroundColor: selectedVariant?.hex }} aria-hidden="true" />}
        {!hasVariantImage && <img className="secondary" src={product.hoverImage} alt="" />}
        <button className="quick-add" disabled={isOutOfStock} onClick={(event) => { event.stopPropagation(); openProduct(); }}>
          {isOutOfStock ? 'OUT OF STOCK' : <>QUICK ADD <Plus /></>}
        </button>
      </div>
      <div className="product-info">
        <div><h3>{product.name}</h3><p>{formatNpr(product.price)}</p></div>
        {product.colorVariants.length > 0 && <div className="swatches" aria-label={`${product.name} colours`}>
          {product.colorVariants.map((variant) => (
            <button
              type="button"
              className={`${selectedHex === variant.hex ? 'selected' : ''}${!variant.stockBySize?.some((stock) => stock.quantity > 0) ? ' out-of-stock' : ''}`}
              aria-label={`Show ${variant.name}`}
              aria-pressed={selectedHex === variant.hex}
              title={variant.name}
              onClick={() => setSelectedHex(variant.hex)}
              key={variant.hex}
            >
              <i style={{ backgroundColor: variant.hex }} />
            </button>
          ))}
        </div>}
      </div>
      {selectedVariant && <span className="sr-only" aria-live="polite">{selectedVariant.name}, {selectedVariant.stockBySize?.reduce((total, stock) => total + stock.quantity, 0) ?? 0} in stock</span>}
    </motion.article>
  );
}

export default ProductCard;
