import type { FormEvent } from 'react';
import PasswordInput from '../components/PasswordInput';

type LoginPageProps = {
  mode: 'login' | 'register';
  error: string;
  submitting: boolean;
  onModeChange: (mode: 'login' | 'register') => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

function LoginPage({ mode, error, submitting, onModeChange, onSubmit }: LoginPageProps) {
  const isRegistering = mode === 'register';

  return (
    <main className="login-page">
      <section className="login-story" aria-label="NOMAD Nepal">
        <div className="login-brand">NOMAD<span>Nepal</span></div>
        <div>
          <p>MADE TO MOVE</p>
          <h1>Find your<br />own way.</h1>
          <span>Thoughtful everyday pieces, designed in Nepal.</span>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <p className="login-eyebrow">{isRegistering ? 'JOIN NOMAD' : 'WELCOME BACK'}</p>
          <h2>{isRegistering ? 'Create your account' : 'Sign in to continue'}</h2>
          <p className="login-description">Sign in or create an account to explore the collection.</p>
          <form className="login-form" onSubmit={onSubmit}>
            {isRegistering && <label>Full name<input name="fullName" autoComplete="name" required minLength={2} placeholder="Your full name" /></label>}
            <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="(?:[A-Za-z0-9_]|-)+" placeholder={isRegistering ? 'Choose a username' : 'Your username'} /></label>
            {isRegistering && <label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>}
            {isRegistering && <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required pattern="^(\+977(?:-| )?)?9[78][0-9]{8}$" placeholder="+977 98XXXXXXXX" /></label>}
            <label>Password<PasswordInput name="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} required minLength={8} placeholder={isRegistering ? 'At least 8 characters' : 'Your password'} /></label>
            {isRegistering && <label>Confirm password<PasswordInput name="confirmPassword" autoComplete="new-password" required minLength={8} placeholder="Enter your password again" /></label>}
            {error && <p className="login-error" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={submitting}>{submitting ? 'PLEASE WAIT…' : isRegistering ? 'CREATE ACCOUNT' : 'SIGN IN'}<span aria-hidden="true">→</span></button>
          </form>
          <p className="login-switch">
            {isRegistering ? 'Already have an account?' : 'New to NOMAD?'}
            <button type="button" onClick={() => onModeChange(isRegistering ? 'login' : 'register')}>{isRegistering ? 'Sign in' : 'Create an account'}</button>
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
