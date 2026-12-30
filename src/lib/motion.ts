import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** People who turn animations off in their system settings get the end state at once. */
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// How far a list can be pulled past its end, and how quickly it stops giving.
const MAX_PULL = 56;
const SPRING_MS = 460;
const WHEEL_REST_MS = 140;

/** Pulling harder moves the list less and less, like stretching a rubber band. */
const rubber = (over: number) => Math.sign(over) * MAX_PULL * (1 - 1 / (1 + Math.abs(over) / (MAX_PULL * 2.5)));

/**
 * At the end of a scrolling list, a little more scrolling pulls the list against some resistance, and letting go
 * springs it back. Works for a mouse wheel, a touchpad and a finger. The CSS for `.elastic` moves its children.
 */
export function useElastic(ref: RefObject<HTMLElement | null>, axis: 'x' | 'y', enabled = true) {
  useEffect(() => {
    const box = ref.current;
    if (!box || !enabled || calm()) return;
    box.classList.add('elastic');
    let over = 0;
    let resting: ReturnType<typeof setTimeout> | undefined;
    let springing: ReturnType<typeof setTimeout> | undefined;
    let finger: { x: number; y: number; along: boolean | null } | null = null;

    const atStart = () => (axis === 'y' ? box.scrollTop : Math.abs(box.scrollLeft)) <= 0;
    const atEnd = () => axis === 'y'
      ? box.scrollTop + box.clientHeight >= box.scrollHeight - 1
      : Math.abs(box.scrollLeft) + box.clientWidth >= box.scrollWidth - 1;
    const show = () => {
      const pull = -rubber(over);
      box.style.setProperty('--pull-x', axis === 'x' ? `${pull.toFixed(1)}px` : '0px');
      box.style.setProperty('--pull-y', axis === 'y' ? `${pull.toFixed(1)}px` : '0px');
    };
    const springBack = () => {
      if (!over) return;
      over = 0;
      box.classList.add('elastic-spring');
      show();
      clearTimeout(springing);
      springing = setTimeout(() => box.classList.remove('elastic-spring'), SPRING_MS);
    };
    /** `by` is how far the content would scroll: positive goes towards the end. */
    const push = (by: number) => {
      // Only a list that scrolls this way has ends to pull against (the photo strip is a grid on wide screens).
      const style = getComputedStyle(box);
      if (!/auto|scroll/.test(axis === 'y' ? style.overflowY : style.overflowX)) return;
      if (over) {
        // Coming back the other way first undoes the pull.
        const next = over + by;
        over = Math.sign(next) === Math.sign(over) ? next : 0;
      } else if ((by < 0 && atStart()) || (by > 0 && atEnd())) {
        over = by;
      } else {
        return;
      }
      box.classList.remove('elastic-spring');
      show();
    };

    const onWheel = (event: WheelEvent) => {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.clientHeight : 1;
      const along = axis === 'y' ? event.deltaY : event.deltaX;
      const across = axis === 'y' ? event.deltaX : event.deltaY;
      if (Math.abs(along) <= Math.abs(across)) return;
      push(along * unit);
      clearTimeout(resting);
      resting = setTimeout(springBack, WHEEL_REST_MS);
    };
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      finger = { x: event.touches[0].clientX, y: event.touches[0].clientY, along: null };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!finger || event.touches.length !== 1) return;
      const { clientX, clientY } = event.touches[0];
      const dx = finger.x - clientX;
      const dy = finger.y - clientY;
      // Decide once whether this gesture runs along the list or across it.
      if (finger.along === null) {
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
        finger.along = axis === 'y' ? Math.abs(dy) >= Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
      }
      finger.x = clientX;
      finger.y = clientY;
      if (finger.along) push(axis === 'y' ? dy : dx);
    };
    const onTouchEnd = () => { finger = null; springBack(); };

    box.addEventListener('wheel', onWheel, { passive: true });
    box.addEventListener('touchstart', onTouchStart, { passive: true });
    box.addEventListener('touchmove', onTouchMove, { passive: true });
    box.addEventListener('touchend', onTouchEnd);
    box.addEventListener('touchcancel', onTouchEnd);
    return () => {
      clearTimeout(resting);
      clearTimeout(springing);
      box.removeEventListener('wheel', onWheel);
      box.removeEventListener('touchstart', onTouchStart);
      box.removeEventListener('touchmove', onTouchMove);
      box.removeEventListener('touchend', onTouchEnd);
      box.removeEventListener('touchcancel', onTouchEnd);
      box.classList.remove('elastic', 'elastic-spring');
      box.style.removeProperty('--pull-x');
      box.style.removeProperty('--pull-y');
    };
  }, [ref, axis, enabled]);
}

// Where the last mouse press or tap landed, so a menu or question can grow out of that exact spot.
let press: { x: number; y: number; at: number } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (event) => { press = { x: event.clientX, y: event.clientY, at: performance.now() }; }, { capture: true, passive: true });
}

/** The point of the press that opened something, if it was just now. A key press leaves it null, so it grows from the middle. */
export const pressPoint = () => (press && performance.now() - press.at < 800 ? { x: press.x, y: press.y } : null);

/**
 * Lets `element` grow out of the last press, by pointing its transform origin there. The CSS animation does the
 * growing. Use it right after the element appears.
 */
export function growFromPress(element: HTMLElement | null) {
  const point = pressPoint();
  if (!element || !point) return;
  // The layout position, not getBoundingClientRect: the growing animation has already made the box small.
  element.style.transformOrigin = `${(point.x - element.offsetLeft).toFixed(0)}px ${(point.y - element.offsetTop).toFixed(0)}px`;
}

// Where each named highlight last stood, so it can glide on from there even when its page was rebuilt.
const lastStand = new Map<string, { left: number; right: number }>();

/**
 * One highlight that glides to whichever item in `ref` matches `selector`. Its front edge sets off first and the back
 * edge catches up, so it stretches as it goes and settles to the item's size. The CSS for `.glide` draws it.
 * `name` remembers where it stood across page changes. With `squash`, it also flattens a little on the way, like a soft knob.
 */
export function useGlide(ref: RefObject<HTMLElement | null>, selector: string, watch: unknown, name: string, squash = false) {
  const placeRef = useRef<(animate: boolean) => void>(() => undefined);

  // Set up before the effect below, which uses it in the same commit.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.classList.add('glide');
    if (squash) box.classList.add('glide-squash');
    let moving: ReturnType<typeof setTimeout> | undefined;
    const set = (left: number, right: number, top: number, height: number) => {
      box.style.setProperty('--glide-l', `${left}px`);
      box.style.setProperty('--glide-r', `${right}px`);
      box.style.setProperty('--glide-t', `${top}px`);
      box.style.setProperty('--glide-h', `${height}px`);
    };
    const jump = () => {
      box.classList.add('glide-still');
      void box.offsetWidth;
      box.classList.remove('glide-still');
    };
    placeRef.current = (animate) => {
      const item = box.querySelector<HTMLElement>(selector);
      if (!item || !item.offsetWidth) { box.classList.remove('glide-on'); return; }
      const left = item.offsetLeft;
      const right = box.clientWidth - left - item.offsetWidth;
      const before = lastStand.get(name);
      if (before && before.left === left && before.right === right && box.classList.contains('glide-on')) return;
      const glides = animate && before !== undefined && !calm();
      if (glides && !box.classList.contains('glide-on')) {
        // A rebuilt page starts the highlight where the old one stood.
        set(before.left, before.right, item.offsetTop, item.offsetHeight);
        box.classList.add('glide-on');
        jump();
      }
      // Going right, the right edge leads; going left, the left edge does.
      const toRight = before !== undefined && left > before.left;
      box.style.setProperty('--glide-dl', toRight ? '.07s' : '0s');
      box.style.setProperty('--glide-dr', toRight ? '0s' : '.07s');
      set(left, right, item.offsetTop, item.offsetHeight);
      if (!glides) jump();
      else {
        box.classList.remove('glide-moving');
        void box.offsetWidth;
        box.classList.add('glide-moving');
        clearTimeout(moving);
        moving = setTimeout(() => box.classList.remove('glide-moving'), 420);
      }
      box.classList.add('glide-on');
      lastStand.set(name, { left, right });
    };
    // Resizing, or fonts arriving late, move the tabs: the highlight follows at once instead of gliding.
    const sizes = new ResizeObserver(() => placeRef.current(false));
    sizes.observe(box);
    for (const child of box.children) sizes.observe(child);
    void document.fonts?.ready.then(() => placeRef.current(false));
    return () => { sizes.disconnect(); clearTimeout(moving); };
  }, [ref, selector, name, squash]);

  // A new current item: glide to it. Before the first paint, so the new tab never shows its colours without the highlight.
  useLayoutEffect(() => { placeRef.current(true); }, [watch]);
}

/**
 * The name that pairs a product card's photo with the first photo of its product page (View Transitions).
 * Only the tapped card gets it, at the moment of the tap, because two photos with one name on a page stop the
 * transition. A name must not start with a digit, hence the prefix.
 */
export const photoTransitionName = (slug: string) => `photo-${slug.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;

/** Gives the tapped card's photo its transition name, just before the router opens the product page. */
export function growFromCard(event: { currentTarget: Element }, slug: string) {
  const photo = event.currentTarget.closest('.card')?.querySelector<HTMLElement>('.card-photo img:not(.card-hover)');
  if (photo) photo.style.viewTransitionName = photoTransitionName(slug);
}
