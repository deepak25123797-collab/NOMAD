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
