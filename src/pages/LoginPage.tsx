import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AccountCheck from '../components/AccountCheck';
import PasswordInput from '../components/PasswordInput';
import { PasswordMatch, PasswordRules } from '../components/PasswordRules';
import Photo from '../components/Photo';
import { Logo } from '../components/Plate';
import { api, errorMessage } from '../lib/api';
import { inStudio } from './admin/studio';
import { whatsappLink } from '../sanity/settings';
import { useAccount, useCatalog } from '../store';
import type { Account } from '../store';

/** Admins start in admin and customers in the shop, unless they were opening a particular page. */
function firstPage(user: Account, from?: string) {
  // Studio's Orders tab only shows admin pages. A customer account lands there too, so it sees "Use another account"
  // instead of the whole shop opening inside Studio.
  if (inStudio) return from?.startsWith('/admin') ? from : '/admin';
  const isAdmin = user.role === 'ADMIN';
  if (!from || from === '/' || (!isAdmin && from.startsWith('/admin'))) return isAdmin ? '/admin' : '/';
  return from;
}

/** There is no shop menu here, so anyone who is stuck needs another way to reach the shop. */
function Help() {
  const { whatsappNumber, contactPhone, contactEmail } = useCatalog((state) => state.settings);
  if (whatsappNumber) return <p className="muted">Cannot sign in? <a href={whatsappLink(whatsappNumber, 'Hello NOMAD, I cannot sign in. ')} target="_blank" rel="noreferrer">Message us on WhatsApp</a></p>;
  if (contactPhone) return <p className="muted">Cannot sign in? Call <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>{contactPhone}</a></p>;
  if (contactEmail) return <p className="muted">Cannot sign in? Email <a href={`mailto:${contactEmail}`}>{contactEmail}</a></p>;
  return null;
}

/** The owner sees the request in admin and sends a new password to the number on the account. */
function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const ask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const username = String(new FormData(event.currentTarget).get('username') ?? '').trim();
    setBusy(true);
    setProblem('');
    try {
      await api<void>('POST', '/auth/forgot', { username });
      setSent(true);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <title>Forgot your password? | NOMAD Nepal</title>
      <h1>{sent ? 'We have your request' : 'Forgot your password?'}</h1>
      {sent
        ? <p role="status">If that account exists, we will send a new password to the mobile number saved on it. A person does this, so it can take a little while.</p>
        : <>
          <p>Tell us who you are. We send a new password to the mobile number saved on your account.</p>
          <form className="stack" onSubmit={(event) => void ask(event)}>
            <label className="field"><span>Username or email</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={254} /></label>
            {problem && <p className="error" role="alert">{problem}</p>}
            <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'One moment…' : 'Ask for a new password'}</button>
          </form>
        </>}
      <p><button type="button" className="text-button" onClick={onBack}>Back to sign in</button></p>
    </>
  );
}

/** The first page everyone sees, customers and admins alike. */
function LoginPage() {
  const { user, checked, signedOut, setUser } = useAccount();
  const settings = useCatalog((catalog) => catalog.settings);
  const state = useLocation().state as { from?: string } | null;
  const [registering, setRegistering] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [problem, setProblem] = useState('');
  // Counts wrong tries, so the message is drawn again and shakes again even when its words are the same.
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');

  if (!checked) return <AccountCheck />;
  if (user) return <Navigate to={firstPage(user, state?.from)} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const password = String(form.get('password') ?? '');
    if (registering && password !== String(form.get('confirmPassword'))) {
      setProblem('The two passwords are different.');
      setTries((count) => count + 1);
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const result = await api<{ user: Account }>('POST', registering ? '/auth/register' : '/auth/login', registering
        ? { name: value('name'), username: value('username'), email: value('email'), phone: value('phone'), password,
          acceptedTerms: form.get('acceptedTerms') === 'on', confirmedAge: form.get('confirmedAge') === 'on' }
        : { username: value('username'), password });
      setUser(result.user);
    } catch (error) {
      setProblem(errorMessage(error));
      setTries((count) => count + 1);
      setBusy(false);
    }
  };

  return (
    <div className="sign-in">
      <div className="sign-in-photo" aria-hidden="true">{settings.homeHeroImage && <Photo src={settings.homeHeroImage} alt="" sizes="50vw" eager />}</div>
      <main>
        <Logo />
        {forgot ? <ForgotPassword onBack={() => { setForgot(false); setProblem(''); }} /> : <>
        <title>{`${registering ? 'Create an account' : 'Sign in'} | NOMAD Nepal`}</title>
        <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
        <p>{registering ? 'It takes a minute. We remember your address and keep your orders together.' : state?.from?.startsWith('/admin') ? 'Sign in with the shop owner\'s account to see orders and customers.' : 'Sign in to open the shop.'}</p>
        {signedOut && !registering && <p className="success" role="status">You are signed out.</p>}
        <form className="stack" onSubmit={(event) => void submit(event)} key={String(registering)}>
          {registering && <label className="field"><span>Full name</span><input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>}
          {registering
            ? <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={30} pattern=" *(?:[A-Za-z0-9_]|-)+ *" title="Letters, numbers, - and _ only" /></label>
            : <label className="field"><span>Username or email</span><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={254} /></label>}
          {registering && <>
            <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label className="field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" required pattern="(\+977(?:-| )?)?9[78][0-9]{8}" title="10 digits, starting with 97 or 98" placeholder="98XXXXXXXX" /></label>
          </>}
          <label className="field"><span>Password</span><PasswordInput name="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 8 : 1} maxLength={72} onChange={(event) => setPassword(event.target.value)} aria-describedby={registering ? 'password-rules' : undefined} />
            {registering && <PasswordRules id="password-rules" value={password} />}</label>
          {registering && <label className="field"><span>Password again</span><PasswordInput name="confirmPassword" autoComplete="new-password" required maxLength={72} onChange={(event) => setAgain(event.target.value)} aria-describedby="password-match" />
            <PasswordMatch id="password-match" password={password} again={again} /></label>}
          {/* Neither box is ticked for people. The links open in a new tab, so the form keeps what was typed. */}
          {registering && <>
            <label className="check check-top"><input type="checkbox" name="acceptedTerms" required />
              <span>I agree to the <Link to="/terms" target="_blank" rel="noopener">terms of service</Link> and have read the <Link to="/privacy" target="_blank" rel="noopener">privacy policy</Link>.</span></label>
            <label className="check check-top"><input type="checkbox" name="confirmedAge" required />
              <span>I am 18 or older, or my parent or guardian agrees to me making an account.</span></label>
          </>}
          {problem && <p className="error" role="alert" key={tries}>{problem}</p>}
          <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'One moment…' : registering ? 'Create account' : 'Sign in'}</button>
          {!registering && <button type="button" className="text-button" onClick={() => setForgot(true)}>Forgot your password?</button>}
        </form>
        <p>{registering ? 'Already have an account?' : 'New here?'} <button type="button" className="text-button" onClick={() => { setRegistering(!registering); setProblem(''); setPassword(''); setAgain(''); }}>{registering ? 'Sign in' : 'Create an account'}</button></p>
        </>}
        <Help />
        <p className="muted"><Link to="/privacy">Privacy policy</Link> · <Link to="/terms">Terms of service</Link> · <Link to="/returns">Returns and refunds</Link></p>
      </main>
    </div>
  );
}

export default LoginPage;
