import { useEffect } from 'react';
import { useAccount } from '../store';
import Skeleton from './Skeleton';

/** Shown until we know who is signed in. Free hosting can take a minute to wake up, so it keeps trying. */
function AccountCheck() {
  const { unreachable, load } = useAccount();
  useEffect(() => {
    if (!unreachable) return;
    const timer = setInterval(() => void load(), 4000);
    return () => clearInterval(timer);
  }, [unreachable, load]);

  if (!unreachable) return <Skeleton label="Checking your account" />;
  return (
    <div className="page-message" role="alert">
      <h1>We cannot reach the shop</h1>
      <p>Check your internet. This page keeps trying and opens by itself.</p>
      <button type="button" className="button button-dark" onClick={() => void load()}>Try now</button>
    </div>
  );
}

export default AccountCheck;
