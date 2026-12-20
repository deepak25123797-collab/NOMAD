import { useState } from 'react';
import { errorMessage } from '../lib/api';
import { useAccount } from '../store';

function SignOutButton({ label = 'Sign out', className = 'text-button' }: { label?: string; className?: string }) {
  const signOut = useAccount((state) => state.signOut);
  const [problem, setProblem] = useState('');
  return (
    <>
      {problem && <span className="error" role="alert">{problem} </span>}
      <button type="button" className={className} onClick={() => void signOut().catch((error: unknown) => setProblem(errorMessage(error)))}>{label}</button>
    </>
  );
}

export default SignOutButton;
