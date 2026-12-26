import { Check } from 'lucide-react';

/** The same rules the server checks when an account is made or a password is changed. */
const PASSWORD_RULES = [
  ['At least 8 characters', (value: string) => value.length >= 8],
  ['A capital letter', (value: string) => /[A-Z]/.test(value)],
  ['A small letter', (value: string) => /[a-z]/.test(value)],
  ['A number', (value: string) => /[0-9]/.test(value)],
] as const;

/** Ticks each rule off while the password is typed, instead of after the form is sent. */
export function PasswordRules({ id, value }: { id: string; value: string }) {
  return (
    <ul className="password-rules" id={id}>
      {PASSWORD_RULES.map(([label, test]) => {
        const met = test(value);
        return (
          <li key={label} className={met ? 'met' : undefined}>
            {/* A new key restarts the little pop each time a rule is met. */}
            <span className="rule-mark" key={String(met)} aria-hidden="true">{met && <Check />}</span>
            {label}<span className="sr-only">{met ? ', done' : ', not yet'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Says whether the second password matches the first, once something has been typed in it. */
export function PasswordMatch({ id, password, again }: { id: string; password: string; again: string }) {
  if (!again) return null;
  const same = password === again;
  return (
    <small id={id} className={same ? 'password-match met' : 'password-match'}>
      {same ? <><Check aria-hidden="true" /> The passwords match</> : 'Not the same yet'}
    </small>
  );
}
