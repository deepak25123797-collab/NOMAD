import { useEffect, useId, useState } from 'react';
import type { CSSProperties } from 'react';
import { calm } from '../lib/motion';

// The same heart as the other icons (lucide), so it lines up with them.
const HEART = 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5';
// A wavy surface wide enough to slide two waves to the left and still cover the heart.
const SURFACE = `M-2 2.6 q1.5 -1.4 3 0${' t3 0'.repeat(15)} L46 3.4 L-2 3.4 Z`;
const DROPS = [
  { cx: 8.5, cy: 4.6, r: 0.9, dx: '-3px', dy: '-4px' },
  { cx: 12, cy: 4, r: 1.1, dx: '0px', dy: '-5.5px' },
  { cx: 15.5, cy: 4.6, r: 0.8, dx: '3px', dy: '-4px' },
];
const POUR_MS = 1400;

/**
 * A heart that fills like a glass when something is saved: the colour rises with a wobble on top, splashes a little
 * when it reaches the top, then sits still. Unsaving drains it. Hearts that were already full are drawn full.
 */
function LiquidHeart({ full }: { full: boolean }) {
  const clip = `heart-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [pouring, setPouring] = useState(false);
  const [was, setWas] = useState(full);
  if (full !== was) {
    setWas(full);
    setPouring(full && !calm());
  }
  useEffect(() => {
    if (!pouring) return;
    const timer = setTimeout(() => setPouring(false), POUR_MS);
    return () => clearTimeout(timer);
  }, [pouring]);

  return (
    <svg viewBox="0 0 24 24" className={`liquid-heart${full ? ' is-full' : ''}${pouring ? ' is-pouring' : ''}`} aria-hidden="true" focusable="false">
      <defs><clipPath id={clip}><path d={HEART} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <g className="liquid">
          <path className="wave" d={SURFACE} />
          <rect x="-2" y="3.3" width="28" height="22" />
        </g>
      </g>
      <path className="heart-line" d={HEART} />
      {DROPS.map(({ cx, cy, r, dx, dy }) => (
        <circle key={cx} className="drop" cx={cx} cy={cy} r={r} style={{ '--dx': dx, '--dy': dy, transformBox: 'fill-box', transformOrigin: 'center' } as CSSProperties} />
      ))}
    </svg>
  );
}

export default LiquidHeart;
