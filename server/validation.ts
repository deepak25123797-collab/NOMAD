import { z } from 'zod';

export const phoneSchema = z.string().trim().regex(/^(?:\+977[- ]?)?9[78]\d{8}$/, 'Enter a valid Nepali mobile number.');

export function firstIssue(error: z.ZodError, fallback: string) {
  return error.issues[0]?.message ?? fallback;
}
