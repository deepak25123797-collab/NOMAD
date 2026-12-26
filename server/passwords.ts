import { randomBytes } from 'node:crypto';
import { Algorithm, hash, verify } from '@node-rs/argon2';
import bcrypt from 'bcryptjs';

/**
 * Passwords are stored as Argon2id hashes, the first choice of the OWASP password storage guidance, with its
 * recommended settings (19 MiB of memory, 2 passes, 1 lane). Accounts made before this used bcrypt: those still
 * sign in, and their hash is replaced with an Argon2id one the next time the correct password is given.
 */
const ARGON2 = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, ARGON2);

const isBcrypt = (stored: string) => /^\$2[aby]\$/.test(stored);

/** True when the password matches. `upgrade` is a new Argon2id hash to store when the old one was bcrypt. */
export async function checkPassword(password: string, stored: string): Promise<{ ok: boolean; upgrade?: string }> {
  if (isBcrypt(stored)) {
    const ok = await bcrypt.compare(password, stored);
    return ok ? { ok, upgrade: await hashPassword(password) } : { ok };
  }
  try {
    return { ok: await verify(stored, password) };
  } catch {
    return { ok: false };
  }
}

/** Checked when the username does not exist, so a wrong username takes as long as a wrong password. */
export const dummyHash = await hashPassword(randomBytes(32).toString('hex'));

/**
 * Words people reach for first. The rules (a capital, a small letter, a number) are easy to meet with these, as in
 * "Password123" or "Nepal2025", and guessing programs try them first, so they are refused whatever is added around them.
 */
const COMMON_WORDS = new Set([
  'password', 'passw0rd', 'pass', 'passwd', 'qwerty', 'qwertyuiop', 'asdf', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm', 'qazwsx',
  'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'welcome', 'admin', 'administrator', 'root', 'user', 'login', 'test',
  'guest', 'letmein', 'iloveyou', 'love', 'lovely', 'monkey', 'dragon', 'master', 'shadow', 'sunshine', 'princess', 'football',
  'baseball', 'cricket', 'soccer', 'hello', 'freedom', 'whatever', 'secret', 'superman', 'batman', 'trustno', 'computer',
  'internet', 'changeme', 'default', 'mypassword', 'nepal', 'kathmandu', 'pokhara', 'lalitpur', 'bhaktapur', 'namaste',
  'india', 'nomad', 'nomadnepal', 'shop', 'store', 'summer', 'winter', 'spring', 'autumn', 'january', 'december', 'samsung',
  'iphone', 'apple', 'google', 'facebook', 'instagram', 'tiktok', 'qwer', 'aaaa', 'aaaaaa', 'aaaaaaaa',
]);

/** The password with digits and symbols peeled off both ends, in small letters: "Password123!" becomes "password". */
const core = (value: string) => value.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');

/**
 * Why a password that meets the rules is still too easy to guess, or null when it is fine: a common word with
 * numbers added, or the person's own name, username or email.
 */
export function guessableReason(password: string, person: { name?: string; username?: string; email?: string }): string | null {
  const word = core(password);
  if (!word || COMMON_WORDS.has(word) || /^(.)\1+$/.test(word)) return 'That password is too easy to guess. Use a word of your own, or a few words together.';
  const own = [person.username, person.email?.split('@')[0], person.name?.replace(/\s+/g, ''), ...(person.name?.split(/\s+/) ?? [])]
    .map((value) => core(value ?? '').replace(/[^a-z]/g, ''))
    .filter((value) => value.length >= 3);
  if (own.includes(word.replace(/[^a-z]/g, ''))) return 'Do not use your name, username or email as the password.';
  return null;
}
