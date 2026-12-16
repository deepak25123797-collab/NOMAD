import { useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const pointerDownAt = useRef<number | null>(null);
  const skipPointerClick = useRef(false);
  const passwordVisible = visible || pressed;

  return (
    <span className="password-input-wrap">
      <input {...props} type={passwordVisible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-visibility-toggle"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointerDownAt.current = Date.now();
          skipPointerClick.current = true;
          setPressed(true);
        }}
        onPointerUp={() => {
          const pressDuration = pointerDownAt.current === null ? Infinity : Date.now() - pointerDownAt.current;
          pointerDownAt.current = null;
          setPressed(false);
          if (pressDuration < 300) setVisible((current) => !current);
        }}
        onClick={() => {
          if (skipPointerClick.current) {
            skipPointerClick.current = false;
            return;
          }
          setVisible((current) => !current);
        }}
        onPointerCancel={() => {
          pointerDownAt.current = null;
          skipPointerClick.current = false;
          setPressed(false);
        }}
        onLostPointerCapture={() => setPressed(false)}
        onBlur={() => setPressed(false)}
        aria-label={passwordVisible ? 'Hide password' : 'Show password'}
        aria-pressed={passwordVisible}
      >
        {passwordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>
    </span>
  );
}

export default PasswordInput;
