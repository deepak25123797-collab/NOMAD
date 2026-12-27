import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../data';
import { calm, useElastic } from '../lib/motion';
import Photo from './Photo';

type Section = { name: string; slug: string; items: Product[] };

// Fewer sections than this fit on a wide screen, so there is nothing to slide.
const MIN_TO_LOOP = 4;
// The row holds the sections several times over. Whenever it comes to rest, it quietly moves back to the
// middle by whole rounds, which look the same, so nobody ever reaches an end.
const ROUNDS = 5;
// By itself it glides slowly, then rests about 3 seconds so each photo and name can be read.
const EVERY_MS = 5000;
const SLOW_MS = 1800;
const ARROW_MS = 450;
// How far the cards swing for each pixel per millisecond of pull, and at most.
const SWING_PER_SPEED = 5;
const MAX_SWING = 6;

/** The width of one whole round of sections. */
const roundWidth = (row: HTMLElement, count: number) =>
  row.children[count].getBoundingClientRect().left - row.children[0].getBoundingClientRect().left;

/** The sections in an endless row. It moves on by itself, and can be swiped, dragged or moved with the arrows. */
function SectionSlider({ sections }: { sections: Section[] }) {
  const count = sections.length;
  const loops = count >= MIN_TO_LOOP;
  const box = useRef<HTMLElement>(null);
  const row = useRef<HTMLUListElement>(null);
  /** Where the row is heading, while it is moving. */
  const heading = useRef<number | null>(null);
  const frame = useRef(0);
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touching = useRef(false);
  const lastTouch = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  /** The speed of the pull, smoothed, for the swing of the cards. */
  const pull = useRef({ speed: 0, x: 0, at: 0 });
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined);
  // It moves by itself, so it can be stopped (WCAG 2.2.2). People who turn animation off never see it move by itself.
  const [playing, setPlaying] = useState(() => !calm());
  // An endless row has no ends. A short one does, and gives a little at each.
  useElastic(row, 'x', !loops);

  const recentre = () => {
    // A section picked with the keyboard stays where it is.
    if (!row.current || !loops || row.current.querySelector(':focus-visible')) return;
    const round = roundWidth(row.current, count);
    const middle = (ROUNDS - 1) / 2;
    const shift = (middle - Math.floor(row.current.scrollLeft / round + 0.5)) * round;
    if (!shift) return;
    row.current.scrollLeft += shift;
    if (heading.current !== null) heading.current += shift;
  };
  const halt = () => {
    cancelAnimationFrame(frame.current);
    heading.current = null;
    row.current?.style.removeProperty('scroll-snap-type');
  };
  // Browsers jump instead of sliding when animations are off, even after pressing an arrow, so the slide is made here.
  const slideTo = (left: number, duration = ARROW_MS) => {
    halt();
    const tiles = row.current!;
    const from = tiles.scrollLeft;
    const began = performance.now();
    heading.current = left;
    tiles.style.scrollSnapType = 'none';
    const step = (now: number) => {
      const part = Math.min(1, Math.max(0, now - began) / duration);
      tiles.scrollLeft = from + (left - from) * (duration === SLOW_MS ? (1 - Math.cos(Math.PI * part)) / 2 : 1 - (1 - part) ** 3);
      if (part < 1) frame.current = requestAnimationFrame(step);
      else halt();
    };
    frame.current = requestAnimationFrame(step);
  };
  const move = (by: 1 | -1, duration?: number) => {
    recentre();
    const tile = roundWidth(row.current!, count) / count;
    slideTo((Math.round((heading.current ?? row.current!.scrollLeft) / tile) + by) * tile, duration);
  };

  useLayoutEffect(() => {
    if (loops && row.current) row.current.scrollLeft = roundWidth(row.current, count) * ((ROUNDS - 1) / 2);
  }, [loops, count]);

  const moveOn = useEffectEvent(() => {
    const { top, bottom } = box.current!.getBoundingClientRect();
    const isSeen = !document.hidden && top < innerHeight && bottom > 0;
    const isInUse = row.current!.matches(':hover') || box.current!.querySelector(':focus-visible') || touching.current || Date.now() - lastTouch.current < 6000;
    if (isSeen && !isInUse) move(1, SLOW_MS);
  });
  useEffect(() => {
    if (!loops || !playing) return;
    const timer = setInterval(moveOn, EVERY_MS);
    return () => clearInterval(timer);
  }, [loops, playing]);
  useEffect(() => () => { clearTimeout(resting.current); clearTimeout(settling.current); cancelAnimationFrame(frame.current); }, []);

  // The cards hang from their top edge: the faster the row is pulled, the further they swing behind it. When the pull
  // stops they swing back past straight and settle.
  const settle = () => {
    pull.current.speed = 0;
    row.current?.classList.add('tilt-settle');
    row.current?.style.setProperty('--tilt', '0deg');
  };
  const startPull = (x: number) => { pull.current = { speed: 0, x, at: performance.now() }; };
  const pulled = (x: number) => {
    const now = performance.now();
    const took = now - pull.current.at;
    if (took <= 0 || calm() || !row.current) return;
    const speed = pull.current.speed * 0.6 + ((x - pull.current.x) / took) * 0.4;
    pull.current = { speed, x, at: now };
    const swing = Math.max(-MAX_SWING, Math.min(MAX_SWING, speed * SWING_PER_SPEED));
    row.current.classList.remove('tilt-settle');
    row.current.style.setProperty('--tilt', `${swing.toFixed(2)}deg`);
    clearTimeout(settling.current);
    settling.current = setTimeout(settle, 90);
  };

  const rest = () => {
    if (!touching.current && !drag.current && heading.current === null) recentre();
  };
  const onScroll = () => {
    // A finger slides the row by scrolling it, so the swing follows the scrolling (the opposite way to the numbers).
    if (touching.current && row.current) pulled(-row.current.scrollLeft);
    clearTimeout(resting.current);
    resting.current = setTimeout(rest, 140);
  };

  // Fingers already slide the row. These do the same for a mouse.
  const onPointerDown = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    halt();
    recentre();
    drag.current = { x: event.clientX, from: row.current!.scrollLeft, moved: false };
    startPull(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    if (!drag.current) return;
    // The button was let go outside the window.
    if (event.buttons === 0) { onPointerEnd(); return; }
    const distance = event.clientX - drag.current.x;
    if (!drag.current.moved && Math.abs(distance) < 6) return;
    if (!drag.current.moved) row.current!.setPointerCapture(event.pointerId);
    drag.current.moved = true;
    row.current!.scrollLeft = drag.current.from - distance;
    pulled(event.clientX);
  };
  const onPointerEnd = () => {
    if (!drag.current) return;
    const { from, moved } = drag.current;
    settle();
    if (!moved) { drag.current = null; return; }
    const tile = loops ? roundWidth(row.current!, count) / count : 0;
    const distance = row.current!.scrollLeft - from;
    // A short pull is enough to go to the next section.
    if (tile) slideTo((distance > 0 ? Math.ceil((row.current!.scrollLeft / tile) - 0.15) : Math.floor((row.current!.scrollLeft / tile) + 0.15)) * tile);
    // The click that follows letting go must not open a section.
    setTimeout(() => { drag.current = null; onScroll(); });
  };
  const onClickCapture = (event: MouseEvent) => {
    if (!drag.current?.moved) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const rounds = loops ? ROUNDS : 1;
  return (
    <section className="band" aria-labelledby="sections" ref={box}>
      <div className="heading-row">
        <h2 id="sections">Shop by section</h2>
        {loops && <div className="slider-buttons">
          <button type="button" aria-label={playing ? 'Stop the sections moving' : 'Let the sections move'} onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}</button>
          <button type="button" aria-label="Previous section" onClick={() => move(-1)}><ChevronLeft /></button>
          <button type="button" aria-label="Next section" onClick={() => move(1)}><ChevronRight /></button>
        </div>}
      </div>
      <ul
        className="tiles" ref={row} onScroll={onScroll}
        onWheel={halt} onTouchStart={() => { touching.current = true; halt(); startPull(-row.current!.scrollLeft); }}
        onTouchEnd={() => { touching.current = false; lastTouch.current = Date.now(); onScroll(); }}
        onTouchCancel={() => { touching.current = false; lastTouch.current = Date.now(); onScroll(); }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture} onDragStart={(event) => event.preventDefault()}
      >
        {Array.from({ length: rounds }, (_, round) => sections.map(({ name, slug, items }) => {
          // Screen readers and the Tab key meet each section once.
          const isCopy = round !== (rounds - 1) / 2;
          return (
            <li key={`${round} ${slug}`} aria-hidden={isCopy || undefined}>
              <Link to={`/shop/${slug}`} tabIndex={isCopy ? -1 : undefined}>
                <Photo src={items[0].image} focus={items[0].focus} alt="" sizes="(max-width: 700px) 62vw, 30vw" />
                <strong>{name}</strong>
                <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
              </Link>
            </li>
          );
        }))}
      </ul>
    </section>
  );
}

export default SectionSlider;
