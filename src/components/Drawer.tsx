import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useElastic } from '../lib/motion';

type DrawerProps = { title: string; side: 'left' | 'right' | 'top'; onClose: () => void; children: ReactNode; footer?: ReactNode };

/** A panel that slides in over the page. Render it to open it. Escape, the backdrop and any link inside close it. */
function Drawer({ title, side, onClose, children, footer }: DrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useElastic(body, 'y');
  useEffect(() => {
    dialog.current?.showModal();
    // Otherwise the browser picks the close button, which is rarely what people want first.
    (dialog.current?.querySelector<HTMLElement>('input[type="search"]') ?? dialog.current)?.focus();
  }, []);
  return (
    <dialog
      ref={dialog} tabIndex={-1} className={`drawer drawer-${side}`} aria-label={title} onClose={onClose}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target === dialog.current || target.closest('a')) onClose();
      }}
    >
      <div className="drawer-inner">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </header>
        <div className="drawer-body" ref={body}>{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}

export default Drawer;
