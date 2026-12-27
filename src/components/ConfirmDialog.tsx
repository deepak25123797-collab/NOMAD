import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { errorMessage } from '../lib/api';
import { growFromPress } from '../lib/motion';

type ConfirmDialogProps = {
  title: string;
  body: string;
  action: string;
  keep?: string;
  /** Things that cannot be undone ask for a press and hold. Gentler questions take a plain click. */
  hold?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

const HOLD_MS = 900;
// A click this soon after a press or a key belongs to that press, not to a separate tap.
const SAME_PRESS_MS = 1500;

type HoldButtonProps = { label: string; busy: boolean; onDone: () => void; onTooShort: (tooShort: boolean) => void };

/**
 * The button fills from left to right while it is held, and acts only when it is full. Letting go early empties it.
 * Holding Enter or Space works the same. Screen readers that send a bare click act at once, because they cannot hold.
 */
function HoldButton({ label, busy, onDone, onTooShort }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressedAt = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    if (busy || holding) return;
    pressedAt.current = Date.now();
    onTooShort(false);
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); onDone(); }, HOLD_MS);
  };
  const stop = () => {
    if (!holding) return;
    clearTimeout(timer.current);
    setHolding(false);
    onTooShort(true);
  };

  return (
      <button
        type="button"
        className={`button button-dark hold-button${holding ? ' holding' : ''}`}
        style={{ '--hold-ms': `${HOLD_MS}ms` } as CSSProperties}
        disabled={busy}
        aria-describedby="hold-hint"
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) start();
          if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
        }}
        onKeyUp={(event: KeyboardEvent<HTMLButtonElement>) => { if (event.key === 'Enter' || event.key === ' ') stop(); }}
        onBlur={stop}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          if (event.detail === 0 && Date.now() - pressedAt.current > SAME_PRESS_MS && !busy) onDone();
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span className="hold-fill" aria-hidden="true" />
        <span className="hold-label">{busy ? 'One moment…' : label}</span>
      </button>
  );
}

/** Asks before something that cannot be undone. Render it to open it. */
function ConfirmDialog({ title, body, action, keep = 'Go back', hold = true, onConfirm, onClose }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tooShort, setTooShort] = useState(false);

  // It grows out of the button that asked the question.
  useEffect(() => { dialog.current?.showModal(); growFromPress(dialog.current); }, []);

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (problem) {
      setError(errorMessage(problem));
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} className="confirm" onClose={onClose} aria-labelledby="confirm-title">
      <h2 id="confirm-title">{title}</h2>
      <p>{body}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="confirm-actions">
        <button type="button" className="button button-quiet" onClick={onClose} disabled={busy}>{keep}</button>
        {hold
          ? <HoldButton label={action} busy={busy} onDone={() => void confirm()} onTooShort={setTooShort} />
          : <button type="button" className="button button-dark" onClick={() => void confirm()} disabled={busy}>{busy ? 'One moment…' : action}</button>}
      </div>
      {hold && <p id="hold-hint" className={tooShort ? 'hold-hint hold-hint-shown' : 'hold-hint'} aria-live="polite">
        {tooShort ? 'Keep holding until the button fills.' : 'Press and hold the button to confirm.'}
      </p>}
    </dialog>
  );
}

export default ConfirmDialog;
