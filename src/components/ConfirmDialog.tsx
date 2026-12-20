import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../lib/api';

type ConfirmDialogProps = {
  title: string;
  body: string;
  action: string;
  keep?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

/** Asks before something that cannot be undone. Render it to open it. */
function ConfirmDialog({ title, body, action, keep = 'Go back', onConfirm, onClose }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { dialog.current?.showModal(); }, []);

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
        <button type="button" className="button button-dark" onClick={() => void confirm()} disabled={busy}>{busy ? 'One moment…' : action}</button>
      </div>
    </dialog>
  );
}

export default ConfirmDialog;
