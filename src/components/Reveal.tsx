import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { calm } from '../lib/motion';

const FADE_MS = 360;

type RevealProps = { ready: boolean; placeholder: ReactNode; children: ReactNode };

/**
 * Shows the placeholder while something loads, then lets it fade away over the real content as that fades in,
 * so the grey outline turns into the page instead of vanishing in a flash. Content that was ready from the start
 * shows as it is.
 */
function Reveal({ ready, placeholder, children }: RevealProps) {
  const [waited, setWaited] = useState(!ready);
  const [fading, setFading] = useState(false);
  const [wasReady, setWasReady] = useState(ready);
  if (ready !== wasReady) {
    setWasReady(ready);
    if (!ready) setWaited(true);
    else if (waited && !calm()) setFading(true);
  }

  useEffect(() => {
    if (!fading) return;
    const timer = setTimeout(() => setFading(false), FADE_MS);
    return () => clearTimeout(timer);
  }, [fading]);

  if (!ready) return placeholder;
  // Once wrapped, it stays wrapped, so the content is never rebuilt when the fade ends.
  if (!waited) return children;
  return (
    <div className="reveal">
      {fading && <div className="reveal-ghost" aria-hidden="true" inert>{placeholder}</div>}
      <div className={fading ? 'reveal-in' : undefined}>{children}</div>
    </div>
  );
}

export default Reveal;
