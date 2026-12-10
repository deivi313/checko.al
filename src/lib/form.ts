import type { ZodType } from 'zod';

export type FormState = {
  ok?: boolean;
  error?: string; // translation code, e.g. "invalid_credentials"
  fieldErrors?: Record<string, string>; // field -> translation code
  values?: Record<string, string>; // echoed non-secret values so inputs keep what the user typed
  data?: Record<string, string | number>;
};

export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === 'string' && !k.startsWith('$ACTION')) out[k] = v;
  return out;
}

export function parseForm<T>(schema: ZodType<T>, fd: FormData | Record<string, unknown>):
  | { ok: true; data: T; values: Record<string, string> }
  | { ok: false; fieldErrors: Record<string, string>; values: Record<string, string> } {
  const raw = fd instanceof FormData ? formToObject(fd) : fd;
  // Echo non-secret values only; passwords and verification codes are never echoed.
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && !/pass|code/i.test(k)) values[k] = v;
  const res = schema.safeParse(raw);
  if (res.success) return { ok: true, data: res.data, values };
  const fieldErrors: Record<string, string> = {};
  for (const issue of res.error.issues) {
    const key = String(issue.path[0] ?? '_form');
    if (!fieldErrors[key]) fieldErrors[key] = issue.message; // messages are translation codes (see schemas.ts)
  }
  return { ok: false, fieldErrors, values };
}
