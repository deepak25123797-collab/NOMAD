import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { calm } from '../lib/motion';

// Fixed pieces, so the burst looks the same every time: [angle in degrees, distance in px, colour, round].
const PIECES = [
  [-8, 58, 'plate', false], [18, 70, 'ink', true], [40, 54, 'delivered', false], [64, 66, 'plate', true],
  [92, 50, 'line', false], [118, 64, 'delivered', true], [142, 56, 'plate', false], [166, 72, 'ink', false],
  [194, 52, 'delivered', true], [218, 68, 'plate', false], [242, 58, 'line', true], [266, 46, 'ink', false],
  [290, 62, 'plate', true], [314, 56, 'delivered', false], [338, 70, 'ink', true],
] as const;

const SHOWN_MS = 1100;

/** A tiny burst of confetti around whatever it sits next to, once, for a job that is done. */
function Burst() {
  const [on, setOn] = useState(() => !calm());
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setOn(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [on]);
  if (!on) return null;
  return (
    <span className="burst" aria-hidden="true">
      {PIECES.map(([angle, distance, colour, round], index) => {
        const radians = (angle * Math.PI) / 180;
        const style = {
          '--x': `${(Math.cos(radians) * distance).toFixed(1)}px`,
          '--y': `${(Math.sin(radians) * distance * 0.7).toFixed(1)}px`,
          '--turn': `${(index % 2 ? 1 : -1) * (90 + index * 23)}deg`,
          '--delay': `${(index % 4) * 25}ms`,
          background: `var(--color-${colour})`,
          borderRadius: round ? '50%' : '1px',
        } as CSSProperties;
        return <i key={angle} style={style} />;
      })}
    </span>
  );
}

export default Burst;
