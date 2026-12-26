import { useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { optionLabel } from '../data';
import { calm } from '../lib/motion';
import { formatNpr } from '../lib/pricing';
import { MAX_PER_ITEM, useBag, useShopper } from '../store';
import type { BagItem } from '../store';
import Photo from './Photo';

type Line = ReturnType<typeof useBag>['lines'][number];

const LEAVE_MS = 300;
// A swipe past this share of the line's width, or this many pixels, removes it when let go.
const REMOVE_SHARE = 0.35;
const REMOVE_PX = 130;

/**
 * One line of the bag. On a touch screen it can be swiped left: the Remove action grows into view behind it, and
 * letting go far enough removes the line. The Remove button does the same for everyone else.
 */
function BagLine({ line: { item, product, available, problem } }: { line: Line }) {
  const { setQuantity, remove } = useShopper();
  const row = useRef<HTMLLIElement>(null);
  const swipe = useRef<{ x: number; y: number; by: number; along: boolean | null } | null>(null);
  const swiped = useRef(false);

  /** Folds the line away, then takes it out of the bag, so the lines below slide up instead of jumping. */
  const leave = (target: BagItem) => {
    const li = row.current;
    if (!li || calm()) { remove(target); return; }
    li.style.height = `${li.offsetHeight}px`;
    li.classList.add('leaving');
    requestAnimationFrame(() => { li.style.height = '0px'; });
    setTimeout(() => remove(target), LEAVE_MS);
  };

  const show = (by: number, spring = false) => {
    const li = row.current!;
    li.classList.toggle('swipe-spring', spring);
    li.style.setProperty('--swipe', `${by.toFixed(1)}px`);
    li.style.setProperty('--reveal', `${Math.max(0, -by).toFixed(1)}px`);
    li.style.setProperty('--reveal-shown', String(Math.min(1, Math.max(0, -by) / 70)));
  };

  const onPointerDown = (event: PointerEvent<HTMLLIElement>) => {
    if (event.pointerType === 'mouse' || row.current?.classList.contains('leaving')) return;
    swipe.current = { x: event.clientX, y: event.clientY, by: 0, along: null };
  };
  const onPointerMove = (event: PointerEvent<HTMLLIElement>) => {
    const now = swipe.current;
    if (!now) return;
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    if (now.along === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      now.along = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!now.along) { swipe.current = null; return; }
      // Keeps the swipe going if the finger drifts off the line. A pointer the browser no longer knows is fine to ignore.
      try { row.current!.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
    }
    const width = row.current!.offsetWidth;
    // Left is the way to remove. Right only gives a little, and so does pulling past most of the width.
    let by = dx < 0 ? dx : dx * 0.15;
    if (by < -width * 0.7) by = -width * 0.7 + (by + width * 0.7) * 0.3;
    now.by = by;
    show(by);
  };
  const onPointerEnd = () => {
    const now = swipe.current;
    swipe.current = null;
    if (!now?.along) return;
    swiped.current = true;
    setTimeout(() => { swiped.current = false; });
    const width = row.current!.offsetWidth;
    if (-now.by > Math.min(REMOVE_PX, width * REMOVE_SHARE)) {
      show(-width, true);
      leave(item);
    } else {
      show(0, true);
    }
  };
  // A swipe that ends on the name must not open the product.
  const onClickCapture = (event: MouseEvent) => {
    if (!swiped.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <li
      ref={row} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd} onClickCapture={onClickCapture}
    >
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
          <button type="button" className="text-button" onClick={() => leave(item)}>Remove</button>
        </div>
      </div>
      <b>{formatNpr((product?.price ?? 0) * item.quantity)}</b>
      <span className="swipe-action" aria-hidden="true"><Trash2 />Remove</span>
    </li>
  );
}

/** What is in the bag, with quantities. Used in the bag drawer and at checkout. */
function BagLines() {
  const { lines } = useBag();
  return (
    <ul className="bag-lines">
      {lines.map((line) => <BagLine line={line} key={`${line.item.productId}-${line.item.size}-${line.item.colour}`} />)}
    </ul>
  );
}

export default BagLines;
