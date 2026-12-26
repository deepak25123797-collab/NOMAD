import { useEffect } from 'react';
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
