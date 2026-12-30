import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { firstColour, isSoldOut, ONE_SIZE, stockOf } from '../data';
import type { Product } from '../data';
import { growFromCard } from '../lib/motion';
import { formatNpr } from '../lib/pricing';
import { useShopper, useUi } from '../store';
import LiquidHeart from './LiquidHeart';
import Photo from './Photo';

function ProductCard({ product, showNew = false, eager = false }: { product: Product; showNew?: boolean; eager?: boolean }) {
  const [colour, setColour] = useState(() => firstColour(product));
  const [picking, setPicking] = useState(false);
  const add = useShopper((state) => state.add);
  const openPanel = useUi((state) => state.open);
  const saved = useShopper((state) => state.saved.includes(product.id));
  const toggleSaved = useShopper((state) => state.toggleSaved);
  const variant = product.colorVariants.find(({ name }) => name === colour);
  const soldOut = isSoldOut(product);
  const oneSize = product.sizes[0] === ONE_SIZE;
  const url = `/product/${product.slug}`;
  const addSize = (size: string) => {
    add(product, size, colour);
    setPicking(false);
    openPanel('bag');
  };

  return (
    <article className={`card${soldOut ? ' card-soldout' : ''}`}>
      <div className="card-photo">
        <Link to={url} tabIndex={-1} aria-hidden="true" viewTransition onClick={(event) => growFromCard(event, product.slug)}>
          <Photo src={variant?.image ?? product.image} alt="" focus={variant?.image ? undefined : product.focus} sizes="(max-width: 700px) 50vw, 25vw" eager={eager} />
          {product.hoverImage && product.colorVariants.length < 2 && <Photo src={product.hoverImage} alt="" sizes="25vw" className="card-hover" />}
        </Link>
        {soldOut ? <span className="card-flag">Sold out</span> : showNew && product.isNew && <span className="card-flag card-flag-new" lang="ne">नयाँ</span>}
        <button
          type="button"
          className="card-button card-save"
          aria-pressed={saved}
          aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          onClick={() => toggleSaved(product.id)}
        ><LiquidHeart full={saved} /></button>
        {!soldOut && (picking
          ? <div className="card-sizes" role="group" aria-label={`Size of ${product.name}`}>
              {product.sizes.map((size) => (
                <button type="button" key={size} disabled={stockOf(product, colour, size) < 1} aria-label={`Add size ${size} to bag`} onClick={() => addSize(size)}>{size}</button>
              ))}
              <button type="button" className="card-sizes-close" aria-label="Close sizes" onClick={() => setPicking(false)}><X /></button>
            </div>
          : <button
              type="button" className="card-button card-add" aria-label={`Add ${product.name} to bag`}
              disabled={oneSize && stockOf(product, colour, ONE_SIZE) < 1}
              onClick={() => oneSize ? addSize(ONE_SIZE) : setPicking(true)}
            ><Plus /></button>)}
      </div>
      <h3><Link to={url} viewTransition onClick={(event) => growFromCard(event, product.slug)}>{product.name}</Link></h3>
      <p className="card-price">{formatNpr(product.price)}</p>
      {product.colorVariants.length > 1 && <div className="swatches">
        {product.colorVariants.map(({ name, hex }) => (
          <button type="button" key={name} aria-label={name} title={name} aria-pressed={name === colour} onClick={() => setColour(name)}>
            <i style={{ backgroundColor: hex }} />
          </button>
        ))}
      </div>}
    </article>
  );
}

export default ProductCard;
