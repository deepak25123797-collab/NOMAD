import { Link } from 'react-router-dom';
import { optionLabel } from '../data';
import { formatNpr } from '../lib/pricing';
import { MAX_PER_ITEM, useBag, useShopper } from '../store';
import Photo from './Photo';

/** What is in the bag, with quantities. Used in the bag drawer and at checkout. */
function BagLines() {
  const { lines } = useBag();
  const { setQuantity, remove } = useShopper();
  return (
    <ul className="bag-lines">
      {lines.map(({ item, product, available, problem }) => (
        <li key={`${item.productId}-${item.size}-${item.colour}`}>
          <Photo src={product?.colorVariants.find(({ name }) => name === item.colour)?.image ?? product?.image ?? ''} alt="" sizes="72px" />
          <div>
            <strong>{product ? <Link to={`/product/${product.slug}`}>{product.name}</Link> : 'Item no longer for sale'}</strong>
            <span>{optionLabel(item.size, item.colour)}</span>
            {problem && <span className="error">{problem}</span>}
            <div className="line-actions">
              <span className="stepper">
                <button type="button" aria-label="One less" disabled={item.quantity <= 1} onClick={() => setQuantity(item, item.quantity - 1)}>−</button>
                <output>{item.quantity}</output>
                <button type="button" aria-label="One more" disabled={item.quantity >= Math.min(available, MAX_PER_ITEM)} onClick={() => setQuantity(item, item.quantity + 1)}>+</button>
              </span>
              <button type="button" className="text-button" onClick={() => remove(item)}>Remove</button>
            </div>
          </div>
          <b>{formatNpr((product?.price ?? 0) * item.quantity)}</b>
        </li>
      ))}
    </ul>
  );
}

export default BagLines;
