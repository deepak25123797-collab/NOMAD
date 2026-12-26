import { useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAccount } from '../store';
import ConfirmDialog from './ConfirmDialog';

/** Asks first, so nobody is signed out by a slip of the finger. */
function SignOutButton({ label = 'Sign out', className = 'text-button' }: { label?: ReactNode; className?: string }) {
  const signOut = useAccount((state) => state.signOut);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setAsking(true)}>{label}</button>
      {asking && createPortal(<ConfirmDialog
        title="Sign out?" body="You need your password to sign in again. Your bag and saved items stay in your account."
        action="Sign out" keep="Stay signed in" hold={false} onConfirm={signOut} onClose={() => setAsking(false)}
      />, document.body)}
    </>
  );
}

export default SignOutButton;
